import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { AllowAnonymous, Public } from '@thallesp/nestjs-better-auth';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { SignInDto } from './dto/signin.dto';
import { SignUpDto } from './dto/signup.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Controller({ version: '1', path: 'account' })
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Creates an account with email and password, then forwards Better Auth's
   * response, including any session cookies.
   *
   * @param    {SignUpDto}         dto  The payload containing the user's email, password, and name.
   * @param    {Response}          res  The HTTP response used to forward Better Auth's result.
   * @returns  {Promise<Response>}      The forwarded Better Auth response.
   */
  @AllowAnonymous()
  @Post('signup')
  async signUp(
    @Body() dto: SignUpDto,
    @Res() res: Response,
  ): Promise<Response> {
    const r = await this.authService.signup(dto);
    return this.authService.forward(res, r);
  }

  /**
   * Signs in with email and password, then forwards Better Auth's response,
   * including any session cookies.
   *
   * @param    {SignInDto}         dto  The payload containing the user's email and password.
   * @param    {Response}          res  The HTTP response used to forward Better Auth's result.
   * @returns  {Promise<Response>}      The forwarded Better Auth response.
   */
  @AllowAnonymous()
  @Post('signin')
  async signIn(
    @Body() dto: SignInDto,
    @Res() res: Response,
  ): Promise<Response> {
    const r = await this.authService.signin(dto);
    return this.authService.forward(res, r);
  }

  /**
   * Signs out the current session using the request's authentication cookies.
   *
   * @param    {Request}            req  The request containing the current session headers.
   * @param    {Response}           res  The HTTP response used to forward Better Auth's result.
   * @returns  {Promise<Response>}       The forwarded Better Auth response.
   */
  @Post('signout')
  async signOut(@Req() req: Request, @Res() res: Response): Promise<Response> {
    const r = await this.authService.signOut(req);
    return this.authService.forward(res, r);
  }

  /**
   * Retrieves the current session using the request's authentication cookies.
   *
   * @param    {Request}            req  The request containing the current session headers.
   * @param    {Response}           res  The HTTP response used to forward Better Auth's result.
   * @returns  {Promise<Response>}       The forwarded Better Auth response.
   */
  @AllowAnonymous()
  @Get('session')
  async session(@Req() req: Request, @Res() res: Response): Promise<Response> {
    const r = await this.authService.getSession(req);
    return this.authService.forward(res, r);
  }

  /**
   * Requests a password-reset link for an email account.
   *
   * @param    {RequestPasswordResetDto} dto  The email and optional frontend redirect URL.
   * @param    {Response}                res  The HTTP response used to forward Better Auth's result.
   * @returns  {Promise<Response>}            The forwarded Better Auth response.
   */
  @AllowAnonymous()
  @Post('forgot-password/request')
  async requestPasswordReset(
    @Body() dto: RequestPasswordResetDto,
    @Res() res: Response,
  ): Promise<Response> {
    const r = await this.authService.requestPasswordReset(dto);
    return this.authService.forward(res, r);
  }

  /**
   * Resets a password using a token received by the user.
   *
   * @param    {ResetPasswordDto} dto  The reset token and new password.
   * @param    {Response}         res  The HTTP response used to forward Better Auth's result.
   * @returns  {Promise<Response>}     The forwarded Better Auth response.
   */
  @AllowAnonymous()
  @Post('forgot-password/reset')
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Res() res: Response,
  ): Promise<Response> {
    const r = await this.authService.resetPassword(dto);
    return this.authService.forward(res, r);
  }
}
