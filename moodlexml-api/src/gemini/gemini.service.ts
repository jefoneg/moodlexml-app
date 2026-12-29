import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { ThinkingLevel } from '@google/genai';
import { parseModelQuiz } from './quiz';
import { PromptDto } from './dto/prompt.dto';
import { PromptHelper } from '../helpers/prompt.helper';
import {
  GenerationUsageService,
  positiveConfig,
} from './generation-usage.service';
import type { Quiz } from './quiz-contract';
import { QUIZ_JSON_SCHEMA } from './quiz-contract';
import { requireQuiz } from './quiz';

/** Cleans only canonical true/false choice text; grading remains validated. */
export function normalizeBooleanChoices(value: unknown): unknown {
  if (
    !value ||
    'object' !== typeof value ||
    !Array.isArray((value as { questions?: unknown }).questions)
  )
    return value;
  const quiz = structuredClone(value) as {
    questions: Array<Record<string, unknown>>;
  };
  for (const question of quiz.questions) {
    if ('true/false' !== question.type || !Array.isArray(question.answers))
      continue;
    const answers = question.answers.filter(
      (answer): answer is Record<string, unknown> =>
        Boolean(
          answer &&
          'object' === typeof answer &&
          'string' === typeof (answer as Record<string, unknown>).text,
        ),
    );
    if (2 !== answers.length) continue;
    const canonical = answers.map((answer) =>
      String(answer.text).trim().toLowerCase(),
    );
    if (
      !canonical.every((text) => 'true' === text || 'false' === text) ||
      2 !== new Set(canonical).size
    )
      continue;
    const trueIndex = canonical.indexOf('true');
    // Reorder text only; preserve the model's correct fraction with its answer.
    question.answers = [answers[trueIndex], answers[1 - trueIndex]].map(
      (answer, index) => ({ ...answer, text: 0 === index ? 'true' : 'false' }),
    );
  }
  return quiz;
}

@Injectable()
export class GeminiService {
  private readonly client: GoogleGenAI;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly logger = new Logger(GeminiService.name);

  constructor(
    config: ConfigService,
    private readonly usage: GenerationUsageService,
  ) {
    this.client = new GoogleGenAI({
      apiKey: config.getOrThrow<string>('GEMINI_API_KEY'),
    });
    this.model = config.get<string>('GEMINI_MODEL', 'gemini-3.6-flash');
    this.timeoutMs = positiveConfig(
      config,
      'GENERATION_TIMEOUT_MS',
      60000,
      120000,
    );
  }

  /**
   * Reserves usage, requests structured JSON and validates it before returning.
   * @param {PromptDto} prompt The bounded instructor questions and answer key.
   * @param {string} userId The authenticated user ID obtained from Better Auth.
   * @returns {Promise<Quiz>} A validated quiz for review and export.
   * @throws {BadGatewayException} For malformed, blocked or incomplete model output.
   * @throws {ServiceUnavailableException} When the provider cannot complete the request.
   */
  public async generate(prompt: PromptDto, userId: string): Promise<Quiz> {
    if (
      !prompt ||
      'string' !== typeof prompt.questions ||
      !prompt.questions.trim() ||
      prompt.questions.length > 30000 ||
      'string' !== typeof prompt.answerKeys ||
      prompt.answerKeys.length > 30000
    ) {
      throw new BadRequestException(
        'Provide non-blank questions and an answer key string, each at most 30,000 characters.',
      );
    }
    const id = await this.usage.reserve(userId, this.model);
    let quiz: Quiz;
    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: PromptHelper.generateMoodleXMLPrompt(
          prompt.questions,
          prompt.answerKeys,
        ),
        config: {
          responseMimeType: 'application/json',
          responseJsonSchema: QUIZ_JSON_SCHEMA,
          // Flash supports minimal thinking for lower latency on conversion tasks.
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          abortSignal: AbortSignal.timeout(this.timeoutMs),
          httpOptions: {
            timeout: this.timeoutMs,
            retryOptions: { attempts: 1 },
          },
        },
      });
      if (
        response.candidates?.some(
          (candidate) =>
            candidate.finishReason && 'STOP' !== candidate.finishReason,
        )
      ) {
        throw new BadGatewayException({
          code: 'INVALID_MODEL_OUTPUT',
          message:
            'The AI could not finish these questions. Check the input or try fewer questions.',
        });
      }
      if (!response.text)
        throw new BadGatewayException({
          code: 'INVALID_MODEL_OUTPUT',
          message: 'The AI returned an empty response.',
        });
      let modelValue: unknown;
      try {
        modelValue = JSON.parse(response.text);
      } catch {
        modelValue = response.text;
      }
      quiz = parseModelQuiz(JSON.stringify(normalizeBooleanChoices(modelValue)));
    } catch (error) {
      const invalid = error instanceof BadGatewayException;
      await this.recordOutcome(
        id,
        'FAILED',
        invalid ? 'INVALID_MODEL_OUTPUT' : 'PROVIDER_FAILURE',
      );
      if (invalid) {
        const response = error.getResponse();
        if (response && 'object' === typeof response && 'issues' in response) {
          throw new BadGatewayException({
            code: 'INVALID_MODEL_OUTPUT',
            message:
              'The AI returned questions that did not meet Moodle requirements. Check the source and answer key; if the issue continues, simplify the input and try again.',
            issues: (response as { issues: unknown[] }).issues,
          });
        }
        throw error;
      }
      throw new ServiceUnavailableException({
        code: 'GENERATION_PROVIDER_FAILED',
        message:
          'The AI provider could not complete this attempt. It counts toward your quota. Wait before retrying or contact the pilot administrator.',
      });
    }
    await this.recordOutcome(id, 'SUCCEEDED', null);
    return quiz;
  }

  /** Keeps the counted reservation intact if operational outcome recording fails. */
  private async recordOutcome(
    id: string,
    outcome: 'SUCCEEDED' | 'FAILED',
    code: string | null,
  ): Promise<void> {
    try {
      await this.usage.complete(id, outcome, code);
    } catch {
      this.logger.error(
        `Could not finalize generation usage ${id}; reservation still counts.`,
      );
    }
  }
}
