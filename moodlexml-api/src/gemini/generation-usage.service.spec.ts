import { ConfigService } from '@nestjs/config';
import { GenerationUsageService } from './generation-usage.service';
import { PrismaService } from '../prisma/prisma.service';

describe('generation admission policy', () => {
  const now = new Date('2026-12-30T23:59:30Z');
  let tx: {
    $queryRaw: jest.Mock;
    generationUsage: {
      count: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
    };
  };
  let db: { $transaction: jest.Mock; generationUsage: { update: jest.Mock } };
  let service: GenerationUsageService;
  beforeEach(() => {
    tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'user' }])
        .mockResolvedValue([{ now }]),
      generationUsage: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'attempt' }),
      },
    };
    db = {
      $transaction: jest.fn(async (callback) => callback(tx)),
      generationUsage: { update: jest.fn() },
    };
    service = new GenerationUsageService(
      db as unknown as PrismaService,
      new ConfigService({
        GENERATION_DAILY_LIMIT: 2,
        GENERATION_RATE_LIMIT: 1,
        GENERATION_RATE_WINDOW_SECONDS: 60,
      }),
    );
  });

  it('locks the authenticated user before counting, using database time and a minimal reservation', async () => {
    await expect(service.reserve('user', 'model')).resolves.toBe('attempt');
    expect(tx.$queryRaw.mock.calls[0][0].join('')).toContain('FOR UPDATE');
    expect(tx.generationUsage.count).toHaveBeenCalledWith({
      where: {
        userId: 'user',
        createdAt: { gte: new Date('2026-12-30T00:00:00Z') },
      },
    });
    expect(tx.generationUsage.create).toHaveBeenCalledWith({
      data: {
        userId: 'user',
        model: 'model',
        createdAt: now,
        outcome: 'STARTED',
      },
    });
  });

  it('rejects daily exhaustion until midnight UTC without storing or calling AI', async () => {
    tx.generationUsage.count.mockResolvedValue(2);
    await expect(service.reserve('user', 'model')).rejects.toMatchObject({
      status: 429,
      response: { code: 'GENERATION_QUOTA_REACHED', retryAfterSeconds: 30 },
    });
    expect(tx.generationUsage.create).not.toHaveBeenCalled();
  });

  it('rejects repeated requests with a clear rolling-window retry time', async () => {
    tx.generationUsage.findMany.mockResolvedValue([
      { createdAt: new Date(now.getTime() - 10000) },
    ]);
    await expect(service.reserve('user', 'model')).rejects.toMatchObject({
      status: 429,
      response: { code: 'GENERATION_RATE_LIMITED', retryAfterSeconds: 50 },
    });
    expect(tx.generationUsage.create).not.toHaveBeenCalled();
  });

  it('rejects a missing user and fails closed on database errors', async () => {
    tx.$queryRaw.mockReset().mockResolvedValue([]);
    await expect(service.reserve('missing', 'model')).rejects.toMatchObject({
      status: 401,
    });
    db.$transaction.mockRejectedValue(new Error('database unavailable'));
    await expect(service.reserve('user', 'model')).rejects.toThrow(
      'database unavailable',
    );
    expect(tx.generationUsage.create).not.toHaveBeenCalled();
  });

  it('marks failures without deleting/refunding counted attempts', async () => {
    await service.complete('attempt', 'FAILED', 'PROVIDER_FAILURE');
    expect(db.generationUsage.update).toHaveBeenCalledWith({
      where: { id: 'attempt' },
      data: {
        outcome: 'FAILED',
        errorCode: 'PROVIDER_FAILURE',
        completedAt: expect.any(Date),
      },
    });
  });

  it.each(['0', '-1', 'NaN', '1.5', '999999'])(
    'rejects unsafe quota configuration %s',
    (limit) => {
      expect(
        () =>
          new GenerationUsageService(
            db as unknown as PrismaService,
            new ConfigService({ GENERATION_DAILY_LIMIT: limit }),
          ),
      ).toThrow('GENERATION_DAILY_LIMIT');
    },
  );
});
