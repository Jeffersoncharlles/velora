import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from './entities/user-role.enum.js';
import { UserStatus } from './entities/user-status.enum.js';
import { User } from './entities/user.entity.js';

export type PublicUser = Omit<User, 'password'>;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async findById(id: string): Promise<PublicUser> {
    const user = await this.userRepository.findOneBy({ id });

    if (!user) {
      throw new NotFoundException('user not found');
    }

    return this.toPublicUser(user);
  }

  findProfile(id: string): Promise<PublicUser> {
    return this.findById(id);
  }

  async findActiveSellers(): Promise<PublicUser[]> {
    const users = await this.userRepository.findBy({
      role: UserRole.Seller,
      status: UserStatus.Active,
    });

    return users.map((user) => this.toPublicUser(user));
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
