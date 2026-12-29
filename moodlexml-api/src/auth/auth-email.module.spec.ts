import { Logger } from '@nestjs/common';
import { Mailer, SmtpTransport } from '@nestjs/mail';
import { AuthEmailService, authMailOptions } from './auth-email.module';

describe('authentication email delivery', () => {
  const originalEnv = process.env;
  beforeEach(() => {
    process.env = { NODE_ENV: 'test' };
  });
  afterAll(() => {
    process.env = originalEnv;
  });

  it('requires explicit production SMTP configuration', () => {
    expect(() => authMailOptions({ NODE_ENV: 'production' })).toThrow(
      'SMTP_HOST',
    );
    expect(() => authMailOptions({ SMTP_HOST: 'smtp.example.com' })).toThrow(
      'MAIL_FROM',
    );
    expect(() =>
      authMailOptions({
        SMTP_HOST: 'smtp.example.com',
        MAIL_FROM: 'test@example.com',
        SMTP_USER: 'user',
      }),
    ).toThrow('SMTP_PASSWORD');
  });

  it('uses the first-party SMTP transport with configurable credentials', () => {
    const options = authMailOptions({
      NODE_ENV: 'production',
      SMTP_HOST: 'smtp.example.com',
      MAIL_FROM: 'test@example.com',
      SMTP_PORT: '465',
    });
    expect(options.transport).toBeInstanceOf(SmtpTransport);
    expect(options.from).toBe('test@example.com');
    expect(options.retry).toBe(false);
  });

  it('does not send or expose links in development without SMTP', async () => {
    const send = jest.fn();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    await new AuthEmailService({ send } as unknown as Mailer).send(
      'private@example.com',
      'https://secret-token',
      'reset',
    );
    expect(send).not.toHaveBeenCalled();
    expect(warn.mock.calls.flat().join(' ')).not.toMatch(
      /secret-token|private@example/,
    );
    warn.mockRestore();
  });

  it('sends plain text verification and password reset messages with a timeout', async () => {
    process.env.SMTP_HOST = 'smtp.example.com';
    const send = jest.fn().mockResolvedValue({});
    const service = new AuthEmailService({ send } as unknown as Mailer);
    await service.send('test@example.com', 'https://verify', 'verification');
    await service.send('test@example.com', 'https://reset', 'reset');
    expect(send.mock.calls[0][0]).toMatchObject({
      to: 'test@example.com',
      text: expect.stringContaining('https://verify'),
      signal: expect.any(AbortSignal),
    });
    expect(send.mock.calls[1][0].subject).toBe('Reset your MoodleXML password');
  });

  it('sanitizes provider failures and never silently succeeds in production without SMTP', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const service = new AuthEmailService({
      send: jest.fn().mockRejectedValue(new Error('secret SMTP credential')),
    } as unknown as Mailer);
    process.env.SMTP_HOST = 'smtp.example.com';
    await expect(
      service.send('test@example.com', 'secret-link', 'reset'),
    ).rejects.toThrow('Authentication email delivery failed.');
    expect(log.mock.calls.flat().join(' ')).not.toContain('secret');
    delete process.env.SMTP_HOST;
    process.env.NODE_ENV = 'production';
    await expect(
      service.send('test@example.com', 'secret-link', 'reset'),
    ).rejects.toThrow('not configured');
    log.mockRestore();
  });
});
