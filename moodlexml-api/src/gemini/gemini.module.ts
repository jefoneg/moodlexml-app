import { Module } from '@nestjs/common';
import { GeminiController } from './gemini.controller';
import { GeminiService } from './gemini.service';
import { GenerationUsageService } from './generation-usage.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [GeminiController],
  providers: [GeminiService, GenerationUsageService],
})
export class GeminiModule {}
