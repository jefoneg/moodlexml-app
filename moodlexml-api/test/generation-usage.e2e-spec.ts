import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { GenerationUsageService } from '../src/gemini/generation-usage.service';
import type { PrismaService } from '../src/prisma/prisma.service';

// Never falls back to DATABASE_URL: only an explicitly supplied disposable test
// database may be used. All DDL/data is confined to a uniquely named test schema.
const databaseUrl = process.env.TEST_DATABASE_URL;
const databaseDescribe = databaseUrl ? describe : describe.skip;

databaseDescribe('generation quotas on real PostgreSQL', () => {
  const schema = `moodlexml_test_${randomUUID().replaceAll('-', '')}`;
  let admin: Pool;
  let first: PrismaClient;
  let second: PrismaClient;
  const service = (client: PrismaClient, limits: Record<string, number>) =>
    new GenerationUsageService(
      client as PrismaService,
      new ConfigService(limits),
    );

  beforeAll(async () => {
    if (!/^moodlexml_test_[a-f0-9]+$/.test(schema))
      throw new Error('Invalid isolated test schema');
    admin = new Pool({
      connectionString: databaseUrl,
      connectionTimeoutMillis: 5000,
    });
    await admin.query(`CREATE SCHEMA "${schema}"`);
    const connection = await admin.connect();
    try {
      await connection.query(`SET search_path TO "${schema}"`);
      for (const migration of [
        '20261113021722_init',
        '20261119015623_add_better_auth',
        '20261230000000_generation_usage',
      ]) {
        await connection.query(
          await readFile(
            `prisma/migrations/${migration}/migration.sql`,
            'utf8',
          ),
        );
      }
    } finally {
      connection.release();
    }
    const client = () =>
      new PrismaClient({
        adapter: new PrismaPg(
          {
            connectionString: databaseUrl,
            options: `-c search_path=${schema}`,
            max: 15,
          },
          { schema },
        ),
      });
    first = client();
    second = client();
  }, 30000);

  beforeEach(async () => {
    await first.generationUsage.deleteMany();
    await first.user.deleteMany();
    await first.user.createMany({
      data: [
        { id: 'pilot-one', name: 'Pilot One', email: 'one@example.test' },
        { id: 'pilot-two', name: 'Pilot Two', email: 'two@example.test' },
      ],
    });
  });

  afterAll(async () => {
    await first?.$disconnect();
    await second?.$disconnect();
    if (admin) {
      await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await admin.end();
    }
  });

  it('admits only two concurrent requests across independent API clients when quota is two', async () => {
    const limits = { GENERATION_DAILY_LIMIT: 2, GENERATION_RATE_LIMIT: 100 };
    const services = [service(first, limits), service(second, limits)];
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, (_, i) =>
        services[i % 2].reserve('pilot-one', 'test-model'),
      ),
    );
    expect(results.filter((r) => 'fulfilled' === r.status)).toHaveLength(2);
    for (const result of results)
      if ('rejected' === result.status)
        expect(result.reason).toMatchObject({
          status: 429,
          response: { code: 'GENERATION_QUOTA_REACHED' },
        });
    expect(await first.generationUsage.count()).toBe(2);
    await expect(
      services[0].reserve('pilot-two', 'test-model'),
    ).resolves.toEqual(expect.any(String));
  });

  it('enforces rolling rate limits concurrently across instances and allows requests after the window', async () => {
    const limits = {
      GENERATION_DAILY_LIMIT: 20,
      GENERATION_RATE_LIMIT: 1,
      GENERATION_RATE_WINDOW_SECONDS: 60,
    };
    const results = await Promise.allSettled([
      service(first, limits).reserve('pilot-one', 'test-model'),
      service(second, limits).reserve('pilot-one', 'test-model'),
    ]);
    expect(results.filter((r) => 'fulfilled' === r.status)).toHaveLength(1);
    expect(results.filter((r) => 'rejected' === r.status)).toHaveLength(1);
    const rejected = results.find(
      (r) => 'rejected' === r.status,
    ) as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({
      status: 429,
      response: { code: 'GENERATION_RATE_LIMITED' },
    });
    await first.generationUsage.updateMany({
      data: { createdAt: new Date(Date.now() - 61000) },
    });
    await expect(
      service(second, limits).reserve('pilot-one', 'test-model'),
    ).resolves.toEqual(expect.any(String));
  });

  it('counts failures and abandoned reservations, but excludes the previous UTC day', async () => {
    const limits = { GENERATION_DAILY_LIMIT: 2, GENERATION_RATE_LIMIT: 100 };
    const usage = service(first, limits);
    const id = await usage.reserve('pilot-one', 'test-model');
    await usage.complete(id, 'FAILED', 'PROVIDER_FAILURE');
    await usage.reserve('pilot-one', 'test-model'); // Simulate a process crash after admission.
    await expect(
      service(second, limits).reserve('pilot-one', 'test-model'),
    ).rejects.toMatchObject({ status: 429 });
    const yesterday = new Date();
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    await first.generationUsage.updateMany({ data: { createdAt: yesterday } });
    await expect(usage.reserve('pilot-one', 'test-model')).resolves.toEqual(
      expect.any(String),
    );
  });
});
