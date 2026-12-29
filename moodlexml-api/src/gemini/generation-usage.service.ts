import {
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

/** Reads a bounded positive integer without trusting client-supplied limits. */
export function positiveConfig(
  config: ConfigService,
  name: string,
  fallback: number,
  max: number,
): number {
  const value = Number(config.get<string | number>(name, fallback));
  if (!Number.isSafeInteger(value) || value < 1 || value > max)
    throw new Error(`${name} must be an integer between 1 and ${max}.`);
  return value;
}

@Injectable()
export class GenerationUsageService {
  private readonly dailyLimit: number;
  private readonly rateLimit: number;
  private readonly windowSeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.dailyLimit = positiveConfig(
      config,
      'GENERATION_DAILY_LIMIT',
      20,
      10000,
    );
    this.rateLimit = positiveConfig(config, 'GENERATION_RATE_LIMIT', 3, 1000);
    this.windowSeconds = positiveConfig(
      config,
      'GENERATION_RATE_WINDOW_SECONDS',
      60,
      86400,
    );
  }

  /**
   * Reserves a counted attempt across all instances sharing PostgreSQL.
   * @param {string} userId The authenticated session's user ID.
   * @param {string} model The model identifier, without assessment content.
   * @returns {Promise<string>} A usage record ID; reservations count even after a failure/crash.
   * @throws {HttpException} With status 429 when a limit is reached.
   */
  public async reserve(userId: string, model: string): Promise<string> {
    return this.prisma.$transaction(
      async (tx) => {
        const users = await tx.$queryRaw<
          { id: string }[]
        >`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
        if (!users.length) throw new UnauthorizedException();
        const [{ now }] = await tx.$queryRaw<
          { now: Date }[]
        >`SELECT clock_timestamp() AS "now"`;
        const day = new Date(now);
        day.setUTCHours(0, 0, 0, 0);
        const daily = await tx.generationUsage.count({
          where: { userId, createdAt: { gte: day } },
        });
        if (daily >= this.dailyLimit) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((day.getTime() + 86400000 - now.getTime()) / 1000),
          );
          throw new HttpException(
            {
              code: 'GENERATION_QUOTA_REACHED',
              message:
                'Your daily generation quota is reached. Try again after midnight UTC.',
              retryAfterSeconds,
            },
            429,
          );
        }
        const recent = await tx.generationUsage.findMany({
          where: {
            userId,
            createdAt: {
              gt: new Date(now.getTime() - this.windowSeconds * 1000),
            },
          },
          orderBy: { createdAt: 'desc' },
          take: this.rateLimit,
          select: { createdAt: true },
        });
        if (recent.length >= this.rateLimit) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil(
              (recent[recent.length - 1].createdAt.getTime() +
                this.windowSeconds * 1000 -
                now.getTime()) /
                1000,
            ),
          );
          throw new HttpException(
            {
              code: 'GENERATION_RATE_LIMITED',
              message: `Please wait ${retryAfterSeconds} seconds before generating again.`,
              retryAfterSeconds,
            },
            429,
          );
        }
        const usage = await tx.generationUsage.create({
          data: { userId, model, createdAt: now, outcome: 'STARTED' },
        });
        return usage.id;
      },
      { isolationLevel: 'ReadCommitted', maxWait: 10000, timeout: 10000 },
    );
  }

  /** Records a terminal outcome without provider messages or assessment text. */
  public async complete(
    id: string,
    outcome: 'SUCCEEDED' | 'FAILED',
    errorCode: string | null,
  ): Promise<void> {
    await this.prisma.generationUsage.update({
      where: { id },
      data: { outcome, errorCode, completedAt: new Date() },
    });
  }
}
