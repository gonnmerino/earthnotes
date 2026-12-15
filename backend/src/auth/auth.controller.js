import {
  Bind,
  Body,
  Controller,
  Dependencies,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginSchema, RegisterSchema } from './auth.schemas';
import { refreshCookieOptions } from '../utils/cookieOptions';

@Controller('auth')
@Dependencies(AuthService)
export class AuthController {
  constructor(authService) {
    this.authService = authService;
  }

  @Post('register')
  @Bind(Body({ schema: RegisterSchema }))
  register(body) {
    return this.authService.register(body);
  }

  @Post('login')
  @HttpCode(200)
  @Bind(Body({ schema: LoginSchema }), Res({ passthrough: true }))
  async login(body, res) {
    const { refreshToken, ...data } = await this.authService.login(body);
    res.cookie('refreshToken', refreshToken, refreshCookieOptions);
    return data;
  }

  @Post('refresh')
  @HttpCode(200)
  @Bind(Req(), Res({ passthrough: true }))
  async refresh(req, res) {
    const token = req.cookies.refreshToken;

    const { accessToken, refreshToken, user } = await this.authService.refresh(token);

    res.cookie('refreshToken', refreshToken, refreshCookieOptions);
    return { accessToken, user };
  }

  @Post('logout')
  @HttpCode(200)
  @Bind(Req(), Res({ passthrough: true }))
  async logout(req, res) {
    const token = req.cookies.refreshToken;
    await this.authService.logout(token);
    const { maxAge, ...clearOptions } = refreshCookieOptions;
    res.clearCookie('refreshToken', clearOptions);
    return { ok: true };
  }
}
