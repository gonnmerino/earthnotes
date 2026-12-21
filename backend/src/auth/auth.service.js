import {
  BadRequestException,
  ConflictException,
  Dependencies,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { DataSource, IsNull, LessThan } from 'typeorm';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RefreshTokenEntity } from './refresh-token.entity';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PendingRegistrationEntity } from './pending-registration.entity';
import { MailService } from './mail.service';

const REUSE_GRACE_MS = 30_000;
const CODE_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;

@Injectable()
@Dependencies(
  UsersService,
  DataSource,
  JwtService,
  getRepositoryToken(RefreshTokenEntity),
  getRepositoryToken(PendingRegistrationEntity),
  MailService,
)
export class AuthService {
  constructor(
    usersService,
    dataSource,
    jwtService,
    refreshTokenRepository,
    pendingRepository,
    mailService,
  ) {
    this.usersService = usersService;
    this.dataSource = dataSource;
    this.jwtService = jwtService;
    this.refreshTokenRepository = refreshTokenRepository;
    this.pendingRepository = pendingRepository;
    this.mailService = mailService;
  }

  // Paso 1: guarda el registro como pendiente y envía un código al email.
  // El usuario no existe hasta que se confirma el código.
  async register({ name, email, password }) {
    if (await this.usersService.findByEmail(email)) {
      throw new ConflictException({ error: 'El email ya está registrado' });
    }

    await this.pendingRepository.delete({ expires_at: LessThan(new Date()) });
    const existing = await this.pendingRepository.findOne({ where: { email } });
    this.assertResendAllowed(existing);

    const code = this.generateCode();
    const now = new Date();
    await this.pendingRepository.save({
      email,
      name,
      password_hash: await bcrypt.hash(password, 10),
      code_hash: this.hashCode(email, code),
      attempts: 0,
      last_sent_at: now,
      expires_at: new Date(now.getTime() + CODE_TTL_MS),
    });

    await this.sendCodeOrRollback(email, code);
    return { pending: true, email };
  }

  // Paso 2: si el código es correcto, crea el usuario e inicia sesión.
  async verifyEmail({ email, code }) {
    // El intento se cuenta de forma atómica antes de comparar: así peticiones
    // simultáneas no pueden superar el máximo de intentos.
    const claimed = await this.pendingRepository
      .createQueryBuilder()
      .update()
      .set({ attempts: () => 'attempts + 1' })
      .where('email = :email AND expires_at > now() AND attempts < :max', {
        email,
        max: MAX_CODE_ATTEMPTS,
      })
      .returning('*')
      .execute();
    const row = claimed.raw[0];
    if (!row) {
      throw new BadRequestException({
        error: 'El código venció o se agotaron los intentos. Pedí uno nuevo.',
      });
    }

    if (!this.codesMatch(row.code_hash, this.hashCode(email, code))) {
      if (row.attempts >= MAX_CODE_ATTEMPTS) {
        await this.pendingRepository.delete({ email });
        throw new BadRequestException({
          error: 'Demasiados intentos. Pedí un código nuevo.',
        });
      }
      throw new BadRequestException({ error: 'Código incorrecto' });
    }

    const id = randomUUID();
    try {
      await this.dataSource.transaction(async (manager) => {
        await this.usersService.createUser(
          { id, name: row.name, email, passwordHash: row.password_hash },
          manager,
        );
        await this.usersService.linkAccount(
          { userId: id, provider: 'password', providerAccountId: email },
          manager,
        );
        await manager.delete(PendingRegistrationEntity, { email });
      });
    } catch (err) {
      if (err.code === '23505') {
        await this.pendingRepository.delete({ email });
        throw new ConflictException({ error: 'El email ya está registrado' });
      }
      throw err;
    }

    return this.issueSession(await this.usersService.findById(id));
  }

  async resendCode({ email }) {
    const row = await this.pendingRepository.findOne({ where: { email } });
    if (!row) {
      throw new BadRequestException({
        error: 'No hay un registro pendiente para ese email',
      });
    }
    this.assertResendAllowed(row);

    const code = this.generateCode();
    const now = new Date();
    await this.pendingRepository.update(
      { email },
      {
        code_hash: this.hashCode(email, code),
        attempts: 0,
        last_sent_at: now,
        expires_at: new Date(now.getTime() + CODE_TTL_MS),
      },
    );

    await this.sendCodeOrRollback(email, code, false);
    return { ok: true };
  }

  assertResendAllowed(row) {
    if (row && Date.now() - row.last_sent_at.getTime() < RESEND_COOLDOWN_MS) {
      throw new HttpException(
        { error: 'Esperá un minuto antes de pedir otro código' },
        429,
      );
    }
  }

  async sendCodeOrRollback(email, code, deleteOnFailure = true) {
    try {
      await this.mailService.sendVerificationCode(email, code);
    } catch (err) {
      // Si el email no salió, no dejar un registro que el usuario no puede completar
      if (deleteOnFailure) await this.pendingRepository.delete({ email });
      throw err;
    }
  }

  generateCode() {
    return String(randomInt(0, 1_000_000)).padStart(6, '0');
  }

  hashCode(email, code) {
    return createHash('sha256').update(`${email}:${code}`).digest('hex');
  }

  codesMatch(a, b) {
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  }

  async login({ email, password }) {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException({ error: 'Credenciales invalidas' });
    }
    // Los usuarios que solo entran con OAuth no tienen contraseña
    if (!user.password_hash) {
      throw new UnauthorizedException({ error: 'Credenciales invalidas' });
    }
    const passwordCompared = await bcrypt.compare(password, user.password_hash);
    if (!passwordCompared) {
      throw new UnauthorizedException({ error: 'Credenciales invalidas' });
    }
    return this.issueSession(user);
  }

  async issueSession(user) {
    if (user.banned_at) {
      throw new UnauthorizedException({ error: 'Tu cuenta está suspendida' });
    }
    const accessToken = await this.jwtService.signAsync({ sub: user.id });

    const { token, tokenHash } = this.generateRefreshToken();

    await this.refreshTokenRepository.insert({
      id: randomUUID(),
      token_hash: tokenHash,
      user: { id: user.id },
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    return {
      accessToken,
      refreshToken: token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar_id: user.avatar_id },
    };
  }

  // profile: { id, name, email, emailVerified } ya normalizado por el proveedor
  async loginWithOAuth(provider, profile) {
    let user = await this.usersService.findByAccount(provider, profile.id);

    if (!user) {
      // Solo se confía en el email si el proveedor garantiza que está verificado
      const email = profile.emailVerified && profile.email
        ? profile.email.trim().toLowerCase()
        : null;
      const existing = email ? await this.usersService.findByEmail(email) : null;

      if (existing) {
        await this.usersService.linkAccount({
          userId: existing.id,
          provider,
          providerAccountId: profile.id,
        });
        user = existing;
      } else {
        const id = randomUUID();
        const name = (profile.name || '').trim().slice(0, 16) || 'Usuario';
        await this.dataSource.transaction(async (manager) => {
          await this.usersService.createUser({ id, name, email }, manager);
          await this.usersService.linkAccount(
            { userId: id, provider, providerAccountId: profile.id },
            manager,
          );
        });
        user = await this.usersService.findById(id);
      }
    }

    return this.issueSession(user);
  }

  generateRefreshToken() {
    const token = randomBytes(64).toString('base64url');
    const tokenHash = this.calcHash(token);
    return { token, tokenHash };
  }
  calcHash(token) {
    return createHash('sha256').update(token).digest('hex');
  }

  async refresh(refreshToken) {
    if (!refreshToken)
      throw new UnauthorizedException({ error: 'No hay token' });
    const refreshHashed = this.calcHash(refreshToken);
    const row = await this.refreshTokenRepository.findOne({
      where: { token_hash: refreshHashed },
      relations: { user: true },
    });
    if (!row) throw new UnauthorizedException({ error: 'No hay token' });
    if (row.user.banned_at) {
      throw new UnauthorizedException({ error: 'Tu cuenta está suspendida' });
    }

    const reused = row.revoked_at != null;
    if (reused && Date.now() - row.revoked_at.getTime() > REUSE_GRACE_MS) {
      await this.refreshTokenRepository.update(
        { user: { id: row.user.id }, revoked_at: IsNull() },
        { revoked_at: new Date() },
      );
      throw new UnauthorizedException({ error: 'No hay token' });
    }
    if (row.expires_at < new Date()) {
      throw new UnauthorizedException({ error: 'No hay token' });
    }

    if (!reused) {
      await this.refreshTokenRepository.update(
        { id: row.id },
        { revoked_at: new Date() },
      );
    }

    const { token, tokenHash } = this.generateRefreshToken();
    await this.refreshTokenRepository.insert({
      id: randomUUID(),
      token_hash: tokenHash,
      user: { id: row.user.id },
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const accessToken = await this.jwtService.signAsync({ sub: row.user.id });

    return { accessToken, refreshToken: token, user: {id: row.user.id, name: row.user.name, email: row.user.email, role: row.user.role, avatar_id: row.user.avatar_id} };
  }

  async logout(refreshToken) {
    if (!refreshToken) return;
    const tokenHash = this.calcHash(refreshToken);
    await this.refreshTokenRepository.update(
      { token_hash: tokenHash },
      { revoked_at: new Date() },
    );
  }
}
