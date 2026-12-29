import { Module } from '@nestjs/common';
import { AuthModule as BetterAuthModule } from '@thallesp/nestjs-better-auth';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';

import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { BetterAuthFactory } from './better-auth.factory';
import { AuthEmailModule, AuthEmailService } from './auth-email.module';

@Module({
  imports: [
    PrismaModule,

    BetterAuthModule.forRootAsync({
      imports: [PrismaModule, AuthEmailModule],
      inject: [PrismaService, AuthEmailService],
      useFactory: (prisma: PrismaService, email: AuthEmailService) => ({
        bodyParser: { json: { limit: '1mb' } },
        auth: betterAuth({
          baseURL: process.env.BETTER_AUTH_URL,
          basePath: '/api/auth',
          secret: process.env.BETTER_AUTH_SECRET,

          database: prismaAdapter(prisma, {
            provider: 'postgresql',
          }),

          session: {
            deferSessionRefresh: true,
          },

          emailAndPassword: {
            enabled: true,
            minPasswordLength: 8,
            maxPasswordLength: 128,
            autoSignIn: true,
            resetPasswordTokenExpiresIn: 3600,
            sendResetPassword: async ({ user, url }) => {
              await email.send(user.email, url, 'reset');
            },
            // requireEmailVerification: true
          },

          emailVerification: {
            sendOnSignUp: true,
            sendVerificationEmail: async ({ user, url }) => {
              await email.send(user.email, url, 'verification');
            },
          },

          socialProviders: {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID!,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
              requireEmailVerification: true,
            },
          },

          user: {
            validateUserInfo: ({ user, source }) => {
              if ('google' !== source.oauth?.providerId) {
                return;
              }

              if (!user.email?.toLowerCase().endsWith('@gmail.com')) {
                return {
                  error: 'email_not_allowed',
                  errorDescription:
                    'Only Gmail accounts are allowed to register.',
                };
              }
            },
          },

          trustedOrigins: [
            process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
          ],
        }),
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, BetterAuthFactory],
})
export class AuthModule {}
