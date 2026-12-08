import { Injectable } from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { BetterAuthFactory } from './better-auth.factory';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SignInDto } from './dto/signin.dto';
import { SignUpDto } from './dto/signup.dto';

@Injectable()
export class AuthService {
  constructor(private readonly betterAuthFactory: BetterAuthFactory) {}

  /**
   * Creates an account through Better Auth using email and password.
   *
   * @param    {SignUpDto}                    dto  The payload containing the user's email, password, and name.
   * @returns  {Promise<globalThis.Response>}      The Better Auth response.
   */
  public signup(dto: SignUpDto): Promise<globalThis.Response> {
    return this.betterAuthFactory.api().signUpEmail({
      body: { email: dto.email, name: dto.name, password: dto.password },
      asResponse: true,
      returnHeaders: true,
    });
  }

  /**
   * Signs in through Better Auth using email and password.
   *
   * @param    {SignInDto}                    dto  The payload containing the user's email and password.
   * @returns  {Promise<globalThis.Response>}      The Better Auth response.
   */
  public signin(dto: SignInDto): Promise<globalThis.Response> {
    return this.betterAuthFactory.api().signInEmail({
      body: { email: dto.email, password: dto.password },
      asResponse: true,
    });
  }

  /**
   * Signs out the current session through Better Auth.
   *
   * @param    {Request}                      request  The request containing the session headers.
   * @returns  {Promise<globalThis.Response>}          The Better Auth response.
   */
  public signOut(request: Request): Promise<globalThis.Response> {
    return this.betterAuthFactory.api().signOut({
      headers: fromNodeHeaders(request.headers),
      asResponse: true,
    });
  }

  /**
   * Retrieves the current session through Better Auth.
   *
   * @param    {Request}                      request  The request containing the session headers.
   * @returns  {Promise<globalThis.Response>}          The Better Auth response.
   */
  public getSession(request: Request): Promise<globalThis.Response> {
    return this.betterAuthFactory.api().getSession({
      headers: fromNodeHeaders(request.headers),
      asResponse: true,
    });
  }

  /**
   * Requests a password-reset email through Better Auth.
   *
   * @param    {RequestPasswordResetDto}      dto  The email and optional frontend redirect URL.
   * @returns  {Promise<globalThis.Response>}      The Better Auth response.
   */
  public requestPasswordReset(
    dto: RequestPasswordResetDto,
  ): Promise<globalThis.Response> {
    return this.betterAuthFactory.api().requestPasswordReset({
      body: {
        email: dto.email,
        redirectTo: dto.redirectTo,
      },
      asResponse: true,
    });
  }

  /**
   * Resets a password using a valid Better Auth reset token.
   *
   * @param    {ResetPasswordDto}         dto  The reset token and new password.
   * @returns  {Promise<globalThis.Response>}  The Better Auth response.
   */
  public resetPassword(dto: ResetPasswordDto): Promise<globalThis.Response> {
    return this.betterAuthFactory.api().resetPassword({
      body: {
        newPassword: dto.newPassword,
        token: dto.token,
      },
      asResponse: true,
    });
  }

  /**
   * Forwards a Better Auth response, including its cookies, to the client.
   *
   * @param    {Response}            res       The Express response to send to the client.
   * @param    {globalThis.Response} globalRes The response returned by Better Auth.
   * @returns  {Promise<Response>}             The Express response after forwarding.
   */
  public async forward(
    res: Response,
    globalRes: globalThis.Response,
  ): Promise<Response> {
    const cookies = globalRes.headers.getSetCookie();

    if (cookies.length) res.setHeader('set-cookie', cookies);

    const text = await globalRes.text();

    return res
      .status(globalRes.status)
      .type('application/json')
      .send(text || '{}');
  }
}
