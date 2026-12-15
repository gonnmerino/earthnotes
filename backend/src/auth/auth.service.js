import {
  ConflictException,
  Dependencies,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { DataSource, IsNull } from 'typeorm';
import { createHash, randomBytes, randomUUID } from 'crypto';
import bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { RefreshTokenEntity } from './refresh-token.entity';
import { getRepositoryToken } from '@nestjs/typeorm';

const REUSE_GRACE_MS = 30_000;

@Injectable()
@Dependencies(
  UsersService,
  DataSource,
  JwtService,
  getRepositoryToken(RefreshTokenEntity),
)
export class AuthService {
  constructor(usersService, dataSource, jwtService, refreshTokenRepository) {
    this.usersService = usersService;
    this.dataSource = dataSource;
    this.jwtService = jwtService;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  async register({ name, email, password }) {
    const id = randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    try {
      await this.dataSource.transaction(async (manager) => {
        await this.usersService.createUser(
          { id, name, email, passwordHash },
          manager,
        );
        await this.usersService.linkAccount(
          { userId: id, provider: 'password', providerAccountId: email },
          manager,
        );
      });
    } catch (err) {
      if (err.code === '23505') {
        throw new ConflictException({ error: 'El email ya está registrado' });
      }
      throw err;
    }

    return { id, name, email };
  }

  async login({ email, password }) {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException({ error: 'Credenciales invalidas' });
    }
    const passwordCompared = await bcrypt.compare(password, user.password_hash);
    if (!passwordCompared) {
      throw new UnauthorizedException({ error: 'Credenciales invalidas' });
    }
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
