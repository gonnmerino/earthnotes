import {
  Bind,
  Body,
  Controller,
  Dependencies,
  Get,
  HttpCode,
  Logger,
  Param,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { generateCodeVerifier, generateState } from 'arctic';
import { AuthService } from './auth.service';
import {
  LoginSchema,
  RegisterSchema,
  ResendCodeSchema,
  VerifyEmailSchema,
} from './auth.schemas';
import { refreshCookieOptions } from '../utils/cookieOptions';
import { getProvider, listEnabledProviders } from './oauth.providers';

// Cookies temporales del flujo OAuth. Siempre 'lax': el regreso desde el proveedor es una navegación de nivel superior.
const oauthCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  get secure() {
    return process.env.COOKIE_SECURE === 'true';
  },
  path: '/api/v1/auth',
};
const OAUTH_COOKIE_MAX_AGE = 10 * 60 * 1000;
const logger = new Logger('OAuth');

// Límites por IP. Los de cada ruta reemplazan al general del módulo (30 por minuto).
const MINUTE = 60 * 1000;
const LIMITS = {
  login: { default: { limit: 10, ttl: MINUTE } },
  register: { default: { limit: 5, ttl: 15 * MINUTE } },
  verifyEmail: { default: { limit: 10, ttl: 15 * MINUTE } },
  resendCode: { default: { limit: 5, ttl: 15 * MINUTE } },
};

@Controller('auth')
@UseGuards(ThrottlerGuard)
@Dependencies(AuthService)
export class AuthController {
  constructor(authService) {
    this.authService = authService;
  }

  @Get('providers')
  providers() {
    return listEnabledProviders();
  }

  @Get(':provider')
  @Bind(Param('provider'), Res())
  oauthStart(providerId, res) {
    const provider = getProvider(providerId);
    if (!provider) {
      return res.redirect(`${process.env.FRONTEND_URL}/?auth_error=provider`);
    }

    const state = generateState();
    const codeVerifier = provider.pkce ? generateCodeVerifier() : null;
    const url = provider.pkce
      ? provider.client.createAuthorizationURL(state, codeVerifier, provider.scopes)
      : provider.client.createAuthorizationURL(state, provider.scopes);

    const options = { ...oauthCookieOptions, maxAge: OAUTH_COOKIE_MAX_AGE };
    res.cookie('oauth_state', state, options);
    if (codeVerifier) res.cookie('oauth_verifier', codeVerifier, options);
    return res.redirect(url.toString());
  }

  @Get(':provider/callback')
  @Bind(Param('provider'), Query(), Req(), Res())
  async oauthCallback(providerId, query, req, res) {
    const frontend = process.env.FRONTEND_URL;
    const fail = (code) => res.redirect(`${frontend}/?auth_error=${code}`);
    const { oauth_state: state, oauth_verifier: codeVerifier } = req.cookies;
    res.clearCookie('oauth_state', oauthCookieOptions);
    res.clearCookie('oauth_verifier', oauthCookieOptions);

    const provider = getProvider(providerId);
    if (!provider) return fail('provider');
    if (query.error) return fail('denied');
    if (!query.code || !state || query.state !== state) return fail('state');
    if (provider.pkce && !codeVerifier) return fail('state');

    try {
      const tokens = provider.pkce
        ? await provider.client.validateAuthorizationCode(query.code, codeVerifier)
        : await provider.client.validateAuthorizationCode(query.code);
      const profile = await provider.profile(tokens);
      const { refreshToken } = await this.authService.loginWithOAuth(providerId, profile);
      res.cookie('refreshToken', refreshToken, refreshCookieOptions);
      return res.redirect(frontend);
    } catch (err) {
      if (err instanceof UnauthorizedException) return fail('banned');
      logger.error(`${providerId}: ${err.message}`);
      return fail('failed');
    }
  }

  @Post('register')
  @Throttle(LIMITS.register)
  @Bind(Body({ schema: RegisterSchema }))
  register(body) {
    return this.authService.register(body);
  }

  @Post('verify-email')
  @Throttle(LIMITS.verifyEmail)
  @HttpCode(200)
  @Bind(Body({ schema: VerifyEmailSchema }), Res({ passthrough: true }))
  async verifyEmail(body, res) {
    const { refreshToken, ...data } = await this.authService.verifyEmail(body);
    res.cookie('refreshToken', refreshToken, refreshCookieOptions);
    return data;
  }

  @Post('resend-code')
  @Throttle(LIMITS.resendCode)
  @HttpCode(200)
  @Bind(Body({ schema: ResendCodeSchema }))
  resendCode(body) {
    return this.authService.resendCode(body);
  }

  @Post('login')
  @Throttle(LIMITS.login)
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
