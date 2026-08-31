import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { UserStatus } from '../users/entities/user-status.enum.js';
import { RegisterUserDto } from './dto/register-user.dto.js';

const BCRYPT_SALT_ROUNDS = 10;

export type RegisteredUser = Omit<User, 'password'>;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async register(registerUserDto: RegisterUserDto): Promise<RegisteredUser> {
    const existingUser = await this.userRepository.findOneBy({
      email: registerUserDto.email,
    });

    if (existingUser) {
      throw new ConflictException('email already registered');
    }

    const password = await bcrypt.hash(
      registerUserDto.password,
      BCRYPT_SALT_ROUNDS,
    );
    const user = this.userRepository.create({
      email: registerUserDto.email,
      password,
      firstName: registerUserDto.firstName,
      lastName: registerUserDto.lastName,
      role: registerUserDto.role,
      status: UserStatus.Active,
    });

    try {
      const savedUser = await this.userRepository.save(user);
      return this.toRegisteredUser(savedUser);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        throw new ConflictException('email already registered');
      }

      throw error;
    }
  }

  private toRegisteredUser(user: User): RegisteredUser {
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

  private isUniqueViolation(error: unknown): boolean {
    if (
      typeof error !== 'object' ||
      error === null ||
      !('driverError' in error) ||
      typeof error.driverError !== 'object' ||
      error.driverError === null ||
      !('code' in error.driverError)
    ) {
      return false;
    }

    return error.driverError.code === '23505';
  }
}
