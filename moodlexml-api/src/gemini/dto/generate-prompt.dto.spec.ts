import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GeneratePromptDto } from './generate-prompt.dto';
import { PromptDto } from './prompt.dto';

describe('GeneratePromptDto', () => {
  it('validates and transforms the nested prompt DTO', async () => {
    const request = plainToInstance(GeneratePromptDto, {
      prompt: { questions: 'What is 2 + 2?', answerKeys: '' },
    });

    await expect(validate(request)).resolves.toHaveLength(0);
    expect(request.prompt).toBeInstanceOf(PromptDto);
  });

  it('rejects unknown request properties', async () => {
    const request = plainToInstance(GeneratePromptDto, {
      prompt: { questions: 'Question', answerKeys: '' },
      unexpected: true,
    });

    const errors = await validate(request, { whitelist: true, forbidNonWhitelisted: true });

    expect(errors.map(({ property }) => property)).toContain('unexpected');
  });
});
