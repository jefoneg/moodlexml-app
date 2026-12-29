import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AuthGuard } from '@thallesp/nestjs-better-auth';
import request from 'supertest';
import { GeminiController } from '../src/gemini/gemini.controller';
import { GeminiService } from '../src/gemini/gemini.service';
import { quizFixture } from '../src/gemini/quiz.fixture';

describe('versioned generation/review/export HTTP contract', () => {
  let app: NestExpressApplication;
  const generate = jest.fn();
  const getSession = jest.fn();
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [GeminiController],
      providers: [{ provide: GeminiService, useValue: { generate } }],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    app.useBodyParser('json', { limit: '1mb' });
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    // Exercise the real guard and session decorator with controlled session lookup.
    app.useGlobalGuards(
      new AuthGuard(new Reflector(), {
        auth: { api: { getSession } },
      } as unknown as ConstructorParameters<typeof AuthGuard>[1]),
    );
    await app.init();
  });
  beforeEach(() => {
    generate.mockReset().mockResolvedValue(quizFixture());
    getSession
      .mockReset()
      .mockResolvedValue({ user: { id: 'trusted-session-user' }, session: {} });
  });
  afterAll(async () => {
    await app.close();
  });

  it('returns structured v2 data with the user ID from the session', async () => {
    const prompt = { questions: 'What is 2 + 2?', answerKeys: '' };
    const response = await request(app.getHttpServer())
      .post('/api/v2/prompt/generate')
      .send({ prompt })
      .expect(201);
    expect(response.body).toEqual(quizFixture());
    expect(response.headers['cache-control']).toBe('no-store');
    expect(generate).toHaveBeenCalledWith(prompt, 'trusted-session-user');
  });

  it('keeps the v1 text JSON/XML/preview contract', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/prompt/generate')
      .send({ prompt: { questions: 'Question', answerKeys: '' } })
      .expect(201);
    const legacy = JSON.parse(response.text);
    expect(legacy.xml).toContain('<quiz>');
    expect(legacy.preview).toHaveLength(1);
  });

  it('rejects blank inputs and client quota/user overrides before generation', async () => {
    await request(app.getHttpServer())
      .post('/api/v2/prompt/generate')
      .send({ prompt: { questions: ' ', answerKeys: '' } })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v2/prompt/generate')
      .send({
        prompt: { questions: 'Question', answerKeys: '' },
        userId: 'other',
        quota: 1000,
      })
      .expect(400);
    expect(generate).not.toHaveBeenCalled();
  });

  it('exports current edits larger than the old default 100 KB JSON limit', async () => {
    const quiz = quizFixture();
    quiz.questions = Array.from({ length: 12 }, () => ({
      ...quizFixture().questions[0],
      text: 'Edited & current '.repeat(700),
    }));
    const response = await request(app.getHttpServer())
      .post('/api/v2/prompt/export')
      .send(quiz)
      .expect(200)
      .expect('Content-Type', /application\/xml/);
    expect(response.text).toContain('Edited &amp; current');
    expect(response.headers['content-disposition']).toContain('attachment');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(generate).not.toHaveBeenCalled();
  });

  it('rejects invalid grading at the export boundary with field paths', async () => {
    const quiz = quizFixture();
    quiz.questions[0].answers[0].fraction = 0;
    const response = await request(app.getHttpServer())
      .post('/api/v2/prompt/export')
      .send(quiz)
      .expect(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_QUIZ',
      issues: expect.arrayContaining([
        expect.objectContaining({ path: 'questions.0.answers' }),
      ]),
    });
    expect(generate).not.toHaveBeenCalled();
  });

  it.each(['generate', 'export'])(
    'requires authentication for v2 %s',
    async (endpoint) => {
      getSession.mockResolvedValue(null);
      await request(app.getHttpServer())
        .post(`/api/v2/prompt/${endpoint}`)
        .send({})
        .expect(401);
      expect(generate).not.toHaveBeenCalled();
    },
  );
});
