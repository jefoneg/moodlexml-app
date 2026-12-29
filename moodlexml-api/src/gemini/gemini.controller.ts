import {
  Body,
  Controller,
  Header,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
  Version,
} from '@nestjs/common';
import { Session } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import type { Response } from 'express';
import { GeminiService } from './gemini.service';
import { GeneratePromptDto } from './dto/generate-prompt.dto';
import { exportQuiz, legacyPreview } from './quiz';
import type { Quiz } from './quiz-contract';

@Controller({ version: '1', path: 'prompt' })
export class GeminiController {
  constructor(private readonly geminiService: GeminiService) {}

  /**
   * Preserves the original v1 response text contract with locally built XML.
   * @param {GeneratePromptDto} request Instructor source text.
   * @param {UserSession} session Authenticated Better Auth session.
   * @returns {Promise<string>} JSON text containing XML and the legacy preview.
   */
  @Post('generate')
  @Header('Cache-Control', 'no-store')
  public async generate(
    @Body() request: GeneratePromptDto,
    @Session() session: UserSession,
  ): Promise<string> {
    const quiz = await this.geminiService.generate(
      request.prompt,
      this.userId(session),
    );
    return JSON.stringify({
      xml: exportQuiz(quiz),
      preview: legacyPreview(quiz),
    });
  }

  /**
   * Returns validated question data for editing through the v2 API.
   * @param {GeneratePromptDto} request Instructor source questions and answer key.
   * @param {UserSession} session The authenticated Better Auth session.
   * @returns {Promise<Quiz>} The validated quiz contract.
   */
  @Version('2')
  @Post('generate')
  @Header('Cache-Control', 'no-store')
  public generateStructured(
    @Body() request: GeneratePromptDto,
    @Session() session: UserSession,
  ): Promise<Quiz> {
    return this.geminiService.generate(request.prompt, this.userId(session));
  }

  /**
   * Validates the latest instructor edits and exports XML without contacting AI.
   * @param {unknown} quiz The entire edited schemaVersion=1 quiz object.
   * @param {UserSession} session Authenticated Better Auth session.
   * @param {Response} response The HTTP response carrying the download.
   * @returns {Response} The generated XML response.
   */
  @Version('2')
  @Post('export')
  @HttpCode(200)
  public export(
    @Body() quiz: unknown,
    @Session() session: UserSession,
    @Res() response: Response,
  ): Response {
    this.userId(session);
    const xml = exportQuiz(quiz);
    return response
      .set({
        'Content-Type': 'application/xml; charset=utf-8',
        'Content-Disposition': 'attachment; filename="moodlexml-quiz.xml"',
        'Cache-Control': 'no-store',
      })
      .send(xml);
  }

  /** Rejects missing sessions even if this controller is invoked outside its global guard. */
  private userId(session: UserSession): string {
    if (!session?.user?.id) throw new UnauthorizedException();
    return session.user.id;
  }
}
