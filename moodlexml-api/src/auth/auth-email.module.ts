import { Injectable, Logger, Module } from '@nestjs/common';
import {
  InMemoryMailTransport,
  Mailer,
  MailModule,
  SmtpTransport,
} from '@nestjs/mail';
import type { MailModuleOptions } from '@nestjs/mail';

/**
 * Configures existing SMTP infrastructure without selecting a paid provider.
 * @param {NodeJS.ProcessEnv} env Server environment; production must explicitly configure delivery.
 * @returns {MailModuleOptions} Nest mail options with TLS and bounded delivery time.
 * @throws {Error} For missing production configuration or unsafe SMTP settings.
 */
export function authMailOptions(
  env: NodeJS.ProcessEnv = process.env,
): MailModuleOptions {
  if (!env.SMTP_HOST || !env.MAIL_FROM) {
    if ('production' === env.NODE_ENV || env.SMTP_HOST || env.MAIL_FROM)
      throw new Error(
        'Configure SMTP_HOST and MAIL_FROM for authentication email.',
      );
    return {
      transport: new InMemoryMailTransport(),
      from: 'MoodleXML <no-reply@localhost>',
      retry: false,
    };
  }
  const port = Number(env.SMTP_PORT ?? 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('SMTP_PORT must be a valid port.');
  if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD))
    throw new Error('Set both SMTP_USER and SMTP_PASSWORD.');
  return {
    from: env.MAIL_FROM,
    retry: false,
    transport: new SmtpTransport({
      host: env.SMTP_HOST,
      port,
      secure: 465 === port,
      startTls: 'production' === env.NODE_ENV ? 'required' : 'opportunistic',
      auth: env.SMTP_USER
        ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD! }
        : undefined,
      timeouts: {
        connect: '10s',
        greeting: '10s',
        command: '10s',
        data: '15s',
      },
    }),
  };
}

@Injectable()
export class AuthEmailService {
  private readonly logger = new Logger(AuthEmailService.name);
  constructor(private readonly mailer: Mailer) {}

  /**
   * Delivers an authentication link without logging addresses or secret tokens.
   * @param {string} email Account email address.
   * @param {string} url The short-lived Better Auth link.
   * @param {'verification' | 'reset'} kind The existing account flow requesting delivery.
   * @returns {Promise<void>} Resolves when the SMTP server accepts the message, or dev delivery is disabled.
   */
  public async send(
    email: string,
    url: string,
    kind: 'verification' | 'reset',
  ): Promise<void> {
    if (!process.env.SMTP_HOST) {
      if ('production' === process.env.NODE_ENV)
        throw new Error('Authentication email is not configured.');
      this.logger.warn(
        'Authentication email delivery is disabled. Configure a local SMTP catcher to test links.',
      );
      return;
    }
    try {
      await this.mailer.send({
        to: email,
        subject:
          'reset' === kind
            ? 'Reset your MoodleXML password'
            : 'Verify your MoodleXML email',
        text: `${'reset' === kind ? 'Reset your password' : 'Verify your email'} using this link:\n${url}\n\nIf you did not request this, you can ignore this email.`,
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      this.logger.error(
        'Authentication email delivery failed. Check SMTP configuration and provider status.',
      );
      throw new Error('Authentication email delivery failed.');
    }
  }
}

@Module({
  imports: [MailModule.forRootAsync({ useFactory: () => authMailOptions() })],
  providers: [AuthEmailService],
  exports: [AuthEmailService],
})
export class AuthEmailModule {}
