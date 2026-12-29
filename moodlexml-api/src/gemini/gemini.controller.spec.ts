import { UnauthorizedException } from '@nestjs/common';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import type { Response } from 'express';
import { GeminiController } from './gemini.controller';
import { GeminiService } from './gemini.service';
import { quizFixture } from './quiz.fixture';

const session = { user: { id: 'session-user' } } as UserSession;
const request = { prompt: { questions: 'Question', answerKeys: '' } };

describe('GeminiController', () => {
  let controller: GeminiController;
  let generate: jest.Mock;
  beforeEach(() => {
    generate = jest.fn().mockResolvedValue(quizFixture());
    controller = new GeminiController({ generate } as unknown as GeminiService);
  });

  it('preserves the legacy v1 XML/preview response text', async () => {
    const result = JSON.parse(await controller.generate(request, session));
    expect(result.xml).toContain('<quiz>');
    expect(result.preview[0]).toMatchObject({
      number: 1,
      type: 'multiple-choice',
      question: 'What is 2 + 2?',
      correctAnswer: '4',
    });
    expect(generate).toHaveBeenCalledWith(request.prompt, 'session-user');
  });

  it('returns the structured contract through v2', async () => {
    await expect(
      controller.generateStructured(request, session),
    ).resolves.toEqual(quizFixture());
  });

  it('requires an authenticated session for generate and export', async () => {
    await expect(
      controller.generate(request, null as unknown as UserSession),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(() =>
      controller.export(
        quizFixture(),
        null as unknown as UserSession,
        {} as Response,
      ),
    ).toThrow(UnauthorizedException);
    expect(generate).not.toHaveBeenCalled();
  });

  it('exports the edited quiz with download headers and without AI usage', () => {
    const quiz = quizFixture();
    quiz.questions[0].text = 'Edited question';
    const response = {
      set: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
    controller.export(quiz, session, response as unknown as Response);
    expect(response.set).toHaveBeenCalledWith(
      expect.objectContaining({
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-store',
      }),
    );
    expect(response.send).toHaveBeenCalledWith(
      expect.stringContaining('Edited question'),
    );
    expect(generate).not.toHaveBeenCalled();
  });
});
