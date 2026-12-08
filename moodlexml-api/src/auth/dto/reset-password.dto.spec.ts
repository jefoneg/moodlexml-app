import { validate } from 'class-validator';
import { ResetPasswordDto } from './reset-password.dto';

describe('ResetPasswordDto', () => {
  const createDto = (values: Record<string, unknown>) =>
    Object.assign(new ResetPasswordDto(), values);

  it('accepts a valid token and password', async () => {
    const errors = await validate(
      createDto({ token: 'reset-token', newPassword: 'password123' }),
    );
    expect(errors).toHaveLength(0);
  });

  it('rejects missing fields', async () => {
    const errors = await validate(createDto({}));

    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining(['token', 'newPassword']),
    );
  });

  it('rejects non-string fields and a short password', async () => {
    const errors = await validate(
      createDto({ token: false, newPassword: 'short' }),
    );

    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining(['token', 'newPassword']),
    );
  });

  it('rejects passwords longer than the configured maximum', async () => {
    const errors = await validate(
      createDto({ token: 'reset-token', newPassword: 'p'.repeat(129) }),
    );

    expect(errors.map(({ property }) => property)).toContain('newPassword');
  });
});
