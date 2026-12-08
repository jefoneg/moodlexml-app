import { Body, Controller, Post } from '@nestjs/common';
import { GeminiService } from './gemini.service';
import { PromptDto } from './dto/prompt.dto';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';

@Controller({ version: '1', path: 'prompt' })
export class GeminiController {
  constructor(private readonly geminiService: GeminiService) {}

  /**
   * Generates Moodle XML and quiz preview data from the supplied prompt.
   *
   * @param    {PromptDto}    prompt  The questions and answer keys to process.
   * @returns  {Promise<any>}         The Gemini-generated response text.
   */
  @AllowAnonymous()
  @Post('generate')
  public generate(@Body('prompt') prompt: PromptDto): Promise<any> {
    return this.geminiService.generate(prompt);
  }
}
