import {
  BadGatewayException,
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThinkingLevel } from '@google/genai';
import { GeminiService } from './gemini.service';
import { normalizeBooleanChoices } from './gemini.service';
import { GenerationUsageService } from './generation-usage.service';
import { quizFixture } from './quiz.fixture';

const mockGenerateContent = jest.fn();
jest.mock('@google/genai', () => ({
  ThinkingLevel: { MINIMAL: 'MINIMAL' },
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent: mockGenerateContent },
  })),
}));

describe('GeminiService', () => {
  let service: GeminiService;
  let usage: { reserve: jest.Mock; complete: jest.Mock };
  const prompt = { questions: 'What is 2 + 2?', answerKeys: '' };
  beforeEach(() => {
    mockGenerateContent.mockReset();
    usage = {
      reserve: jest.fn().mockResolvedValue('usage-id'),
      complete: jest.fn().mockResolvedValue(undefined),
    };
    const config = new ConfigService({
      GEMINI_API_KEY: 'test-key',
      GEMINI_MODEL: 'test-model',
    });
    service = new GeminiService(
      config,
      usage as unknown as GenerationUsageService,
    );
  });

  it('reserves usage and requests structured JSON with a schema and bounded provider attempts', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify(quizFixture()),
      candidates: [{ finishReason: 'STOP' }],
    });
    await expect(service.generate(prompt, 'user-id')).resolves.toEqual(
      quizFixture(),
    );
    expect(usage.reserve).toHaveBeenCalledWith('user-id', 'test-model');
    const request = mockGenerateContent.mock.calls[0][0];
    expect(request.contents).toContain('If keys are missing');
    expect(request.contents).toContain(JSON.stringify(prompt.questions));
    expect(request.config).toMatchObject({
      responseMimeType: 'application/json',
      responseJsonSchema: { type: 'object' },
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      httpOptions: { retryOptions: { attempts: 1 } },
    });
    expect(usage.complete).toHaveBeenCalledWith('usage-id', 'SUCCEEDED', null);
  });

  it('normalizes an unambiguous true/false pair while keeping fractions attached to their answer', async () => {
    const quiz = quizFixture();
    quiz.questions[0].type = 'true/false';
    quiz.questions[0].answers = [
      { text: ' FALSE ', fraction: 0, feedback: 'Incorrect' },
      { text: 'TRUE', fraction: 100, feedback: 'Correct' },
    ];
    mockGenerateContent.mockResolvedValue({ text: JSON.stringify(quiz) });
    const result = await service.generate(prompt, 'user-id');
    expect(result.questions[0].answers).toEqual([
      { text: 'true', fraction: 100, feedback: 'Correct' },
      { text: 'false', fraction: 0, feedback: 'Incorrect' },
    ]);
  });

  it('does not guess or rewrite ambiguous boolean labels', () => {
    const quiz = quizFixture();
    quiz.questions[0].type = 'true/false';
    quiz.questions[0].answers = [
      { text: 'Yes', fraction: 100, feedback: '' },
      { text: 'No', fraction: 0, feedback: '' },
    ];
    expect(normalizeBooleanChoices(quiz)).toEqual(quiz);
  });

  it.each([
    {},
    { questions: ' ', answerKeys: '' },
    { questions: 'a'.repeat(30001), answerKeys: '' },
  ])(
    'does not reserve or call the provider for invalid input',
    async (invalid) => {
      await expect(
        service.generate(invalid as typeof prompt, 'user-id'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(usage.reserve).not.toHaveBeenCalled();
      expect(mockGenerateContent).not.toHaveBeenCalled();
    },
  );

  it('does not call the provider or record another attempt when quota admission fails', async () => {
    usage.reserve.mockRejectedValue(new Error('quota reached'));
    await expect(service.generate(prompt, 'user-id')).rejects.toThrow(
      'quota reached',
    );
    expect(mockGenerateContent).not.toHaveBeenCalled();
    expect(usage.complete).not.toHaveBeenCalled();
  });

  it.each([
    { text: '' },
    { text: '{invalid' },
    {
      text: JSON.stringify(quizFixture()),
      candidates: [{ finishReason: 'MAX_TOKENS' }],
    },
  ])(
    'counts incomplete or invalid provider output as failed',
    async (response) => {
      mockGenerateContent.mockResolvedValue(response);
      await expect(service.generate(prompt, 'user-id')).rejects.toBeInstanceOf(
        BadGatewayException,
      );
      expect(usage.complete).toHaveBeenCalledWith(
        'usage-id',
        'FAILED',
        'INVALID_MODEL_OUTPUT',
      );
    },
  );

  it('counts provider failures and sanitizes sensitive provider errors', async () => {
    mockGenerateContent.mockRejectedValue(
      new Error('provider-key-and-assessment-content'),
    );
    await expect(service.generate(prompt, 'user-id')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(usage.complete).toHaveBeenCalledWith(
      'usage-id',
      'FAILED',
      'PROVIDER_FAILURE',
    );
    await expect(service.generate(prompt, 'user-id')).rejects.not.toThrow(
      'provider-key-and-assessment-content',
    );
  });

  it('retains the counted reservation and returns valid work if final outcome storage fails', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    usage.complete.mockRejectedValue(new Error('database unavailable'));
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify(quizFixture()),
    });
    await expect(service.generate(prompt, 'user-id')).resolves.toEqual(
      quizFixture(),
    );
    expect(usage.reserve).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(
      'Could not finalize generation usage usage-id; reservation still counts.',
    );
    log.mockRestore();
  });
});
