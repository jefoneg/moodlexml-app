import { validate } from 'class-validator';
import { RequestPasswordResetDto } from './request-password-reset.dto';

describe('RequestPasswordResetDto', () => {
  const createDto = (values: Record<string, unknown>) =>
    Object.assign(new RequestPasswordResetDto(), values);

  it('accepts a valid email without a redirect URL', async () => {
    const errors = await validate(createDto({ email: 'person@example.com' }));
    expect(errors).toHaveLength(0);
  });

  it('accepts a valid redirect URL', async () => {
    const errors = await validate(
      createDto({
        email: 'person@example.com',
        redirectTo: 'http://localhost:3000/reset-password',
      }),
    );
    expect(errors).toHaveLength(0);
  });

  it('rejects a missing or invalid email', async () => {
    const missingErrors = await validate(createDto({}));
    const invalidErrors = await validate(createDto({ email: 'invalid' }));

    expect(missingErrors.map(({ property }) => property)).toContain('email');
    expect(invalidErrors.map(({ property }) => property)).toContain('email');
  });

  it('rejects a non-string redirect URL', async () => {
    const errors = await validate(
      createDto({ email: 'person@example.com', redirectTo: 123 }),
    );

    expect(errors.map(({ property }) => property)).toContain('redirectTo');
  });
});
