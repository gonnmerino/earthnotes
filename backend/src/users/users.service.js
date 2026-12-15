import { Dependencies, Injectable } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { UsersEntity } from './users.entity';
import { AccountsEntity } from '../accounts/accounts.entity';
import { randomUUID } from 'crypto';

@Injectable()
@Dependencies(getRepositoryToken(UsersEntity), DataSource)
export class UsersService {

  constructor(usersRepository, dataSource) {
    this.usersRepository = usersRepository;
    this.dataSource = dataSource;
  }

  async findByEmail(email) {
    return this.usersRepository.findOne({
      where: {email},
      select: ['id', 'name', 'email', 'role', 'avatar_id', 'banned_at', 'password_hash'],
    })
  }
  
  async findById(id) {
    return this.usersRepository.findOne({
      where: { id },
      select: ['id', 'name', 'email', 'role', 'avatar_id'],
    });
  }

  async listAll() {
    return this.usersRepository.find({
      select: ['id', 'name', 'email', 'role', 'avatar_id'],
      order: { name: 'ASC' },
    });
  }

  async createUser({id, name, email, passwordHash}, manager = this.dataSource.manager) {
    return manager.insert(UsersEntity, {id, name, email, password_hash: passwordHash})
  }

  async linkAccount({userId, provider, providerAccountId}, manager = this.dataSource.manager) {
    return manager.insert(AccountsEntity, {
      id: randomUUID(),
      provider,
      provider_account_id: providerAccountId,
      user: {id: userId},
    });
  }
}
