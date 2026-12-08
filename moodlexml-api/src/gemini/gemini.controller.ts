import { Body, Controller, Post } from '@nestjs/common';
import { GeminiService } from './gemini.service';
import { GeneratePromptDto } from './dto/generate-prompt.dto';

@Controller({ version: '1', path: 'prompt' })
export class GeminiController {
  constructor(private readonly geminiService: GeminiService) {}

  /**
   * Generates Moodle XML and quiz preview data from the supplied prompt.
   *
   * @param    {PromptDto}    prompt  The questions and answer keys to process.
   * @returns  {Promise<any>}         The Gemini-generated response text.
   */
  @Post('generate')
  public generate(@Body() request: GeneratePromptDto): Promise<any> {
    return this.geminiService.generate(request.prompt);
  }
}
