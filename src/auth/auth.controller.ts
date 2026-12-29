import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import {
  ForgotPasswordDTO,
  LoginDTO,
  RegisterDTO,
  ResetPasswordDTO,
  VerifyEmailDTO,
} from './dto';
import { AUTH_SERVICE_TOKEN, AuthServiceContract } from './contracts';
import { IsAuthenticatedGuard } from '../guards';

const MINUTE = 60_000;

@ApiTags('Authentication')
@Controller({
  path: 'auth',
  version: '1',
})
export class AuthController {
  constructor(
    @Inject(AUTH_SERVICE_TOKEN)
    private readonly authService: AuthServiceContract,
  ) {}

  @Get('/me')
  @UseGuards(IsAuthenticatedGuard)
  @ApiBearerAuth()
  me(@Req() req: { user: unknown }) {
    return req.user;
  }

  @Post('/login')
  @Throttle({ default: { limit: 10, ttl: MINUTE } })
  @ApiBody({
    description: 'login',
    type: LoginDTO,
  })
  async login(@Body() body: LoginDTO, @Res() res: Response): Promise<Response> {
    try {
      const { authToken, user } = await this.authService.login(body);

      return res.status(HttpStatus.OK).json({
        authToken,
        user,
      });
    } catch (error) {
      throw new HttpException(
        error.message,
        error?.status || HttpStatus.BAD_REQUEST,
      );
    }
  }

  @Post('/register')
  @Throttle({ default: { limit: 10, ttl: 10 * MINUTE } })
  @ApiBody({
    description: 'register',
    type: RegisterDTO,
  })
  async register(
    @Body() body: RegisterDTO,
    @Res() res: Response,
  ): Promise<Response> {
    try {
      const { authToken, user } = await this.authService.register(body);

      return res.status(HttpStatus.CREATED).json({
        authToken,
        user,
      });
    } catch (error) {
      throw new HttpException(
        error.message,
        error?.status || HttpStatus.BAD_REQUEST,
      );
    }
  }

  @Post('/forgot-password')
  @Throttle({ default: { limit: 5, ttl: 10 * MINUTE } })
  @ApiBody({
    description: 'Demande de réinitialisation de mot de passe',
    type: ForgotPasswordDTO,
  })
  async forgotPassword(
    @Body() body: ForgotPasswordDTO,
    @Res() res: Response,
  ): Promise<Response> {
    try {
      const result = await this.authService.forgotPassword(body.email);
      return res.status(HttpStatus.OK).json(result);
    } catch (error) {
      throw new HttpException(
        error.message,
        error?.status || HttpStatus.BAD_REQUEST,
      );
    }
  }

  @Post('/reset-password')
  @Throttle({ default: { limit: 10, ttl: 10 * MINUTE } })
  @ApiBody({ type: ResetPasswordDTO })
  async resetPassword(
    @Body() body: ResetPasswordDTO,
    @Res() res: Response,
  ): Promise<Response> {
    try {
      const result = await this.authService.resetPassword(
        body.token,
        body.newPassword,
      );
      return res.status(HttpStatus.OK).json(result);
    } catch (error) {
      throw new HttpException(
        error.message,
        error?.status || HttpStatus.BAD_REQUEST,
      );
    }
  }

  @Post('/verify-email')
  @ApiBody({ type: VerifyEmailDTO })
  async verifyEmail(
    @Body() body: VerifyEmailDTO,
    @Res() res: Response,
  ): Promise<Response> {
    try {
      const result = await this.authService.verifyEmail(body.token);
      return res.status(HttpStatus.OK).json(result);
    } catch (error) {
      throw new HttpException(
        error.message,
        error?.status || HttpStatus.BAD_REQUEST,
      );
    }
  }

  @Post('/resend-verification-email')
  @Throttle({ default: { limit: 5, ttl: 10 * MINUTE } })
  @UseGuards(IsAuthenticatedGuard)
  @ApiBearerAuth()
  async resendVerificationEmail(
    @Req() req: { user: { id: number } },
    @Res() res: Response,
  ): Promise<Response> {
    try {
      const result = await this.authService.resendVerificationEmail(
        req.user.id,
      );
      return res.status(HttpStatus.OK).json(result);
    } catch (error) {
      throw new HttpException(
        error.message,
        error?.status || HttpStatus.BAD_REQUEST,
      );
    }
  }
}
