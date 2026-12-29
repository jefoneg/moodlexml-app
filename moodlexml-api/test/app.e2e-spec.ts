import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { BetterAuthFactory } from '../src/auth/better-auth.factory';
import { quizFixture } from '../src/gemini/quiz.fixture';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({ bodyParser: false });
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  it('keeps the root behind the existing global authentication guard', () => {
    return request(app.getHttpServer()).get('/api/v1').expect(401);
  });

  it.each([
    '/api/v1/prompt/generate',
    '/api/v2/prompt/generate',
    '/api/v2/prompt/export',
  ])(
    'rejects unauthenticated requests to %s before processing content',
    (path) => {
      return request(app.getHttpServer()).post(path).send({}).expect(401);
    },
  );

  afterEach(async () => {
    await app.close();
  });

  it('uses the configured Better Auth JSON parser for edited quizzes above 100 KB', async () => {
    const session = jest
      .spyOn(app.get(BetterAuthFactory).api(), 'getSession')
      .mockResolvedValue({ user: { id: 'test-user' }, session: {} } as never);
    try {
      const quiz = quizFixture();
      quiz.questions = Array.from({ length: 12 }, () => ({
        ...quizFixture().questions[0],
        text: 'Edited & current '.repeat(700),
      }));
      await request(app.getHttpServer())
        .post('/api/v2/prompt/export')
        .send(quiz)
        .expect(200)
        .expect('Content-Type', /application\/xml/);
    } finally {
      session.mockRestore();
    }
  });
});
