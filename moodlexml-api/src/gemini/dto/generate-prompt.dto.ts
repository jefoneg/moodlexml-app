import { Type } from 'class-transformer';
import { IsDefined, ValidateNested } from 'class-validator';
import { PromptDto } from './prompt.dto';

export class GeneratePromptDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => PromptDto)
  prompt: PromptDto;
}
