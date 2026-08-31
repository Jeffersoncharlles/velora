import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { UserStatus } from '../users/entities/user-status.enum.js';
import { LoginUserDto } from './dto/login-user.dto.js';
import { RegisterUserDto } from './dto/register-user.dto.js';

const BCRYPT_SALT_ROUNDS = 10;

export type RegisteredUser = Omit<User, 'password'>;

export interface LoginResult {
  user: RegisteredUser;
  token: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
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

  async login(loginUserDto: LoginUserDto): Promise<LoginResult> {
    const user = await this.userRepository.findOneBy({
      email: loginUserDto.email,
    });

    if (!user) {
      throw new UnauthorizedException('Credenciais inválidas');
    }

    const isPasswordValid = await bcrypt.compare(
      loginUserDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciais inválidas');
    }

    if (user.status !== UserStatus.Active) {
      throw new UnauthorizedException('Conta inativa');
    }

    const token = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: this.toRegisteredUser(user),
      token,
    };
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
