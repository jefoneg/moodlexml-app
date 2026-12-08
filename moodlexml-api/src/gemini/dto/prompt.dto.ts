import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class PromptDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(30000)
  questions: string;

  @IsString()
  @MaxLength(30000)
  answerKeys: string;
}
