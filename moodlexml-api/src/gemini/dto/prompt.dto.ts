import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class PromptDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: 'questions must contain non-whitespace text' })
  @MaxLength(30000)
  questions: string;

  @IsString()
  @MaxLength(30000)
  answerKeys: string;
}
