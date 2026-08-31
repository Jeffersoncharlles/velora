import { ConflictException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import type { JwtService } from '@nestjs/jwt';
import type { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { UserRole } from '../users/entities/user-role.enum.js';
import { UserStatus } from '../users/entities/user-status.enum.js';
import { AuthService } from './auth.service.js';
import { LoginUserDto } from './dto/login-user.dto.js';
import { RegisterUserDto } from './dto/register-user.dto.js';

const registerUserDto: RegisterUserDto = {
  email: 'buyer@example.com',
  password: 'secret123',
  firstName: 'Buyer',
  lastName: 'Example',
  role: UserRole.Buyer,
};

const loginUserDto: LoginUserDto = {
  email: registerUserDto.email,
  password: registerUserDto.password,
};

const createRepository = () => ({
  findOneBy: vi.fn(),
  create: vi.fn(),
  save: vi.fn(),
});

const createJwtService = () => ({
  signAsync: vi.fn(),
});

describe('AuthService', () => {
  it('creates an active user with a bcrypt hash and omits password from the response', async () => {
    const repository = createRepository();
    const createdAt = new Date('2026-08-31T00:00:00.000Z');
    const user: User = {
      id: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
      email: registerUserDto.email,
      password: '',
      firstName: registerUserDto.firstName,
      lastName: registerUserDto.lastName,
      role: registerUserDto.role,
      status: UserStatus.Active,
      createdAt,
      updatedAt: createdAt,
    };

    repository.findOneBy.mockResolvedValue(null);
    repository.create.mockImplementation((values) => ({ ...user, ...values }));
    repository.save.mockImplementation(async (values) => values);
    const jwtService = createJwtService();

    const service = new AuthService(
      repository as unknown as Repository<User>,
      jwtService as unknown as JwtService,
    );

    const result = await service.register(registerUserDto);
    const values = repository.create.mock.calls[0][0] as User;

    expect(
      await bcrypt.compare(registerUserDto.password, values.password),
    ).toBe(true);
    expect(values.password).not.toBe(registerUserDto.password);
    expect(values.status).toBe(UserStatus.Active);
    expect(result).not.toHaveProperty('password');
    expect(result).toMatchObject({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: UserStatus.Active,
    });
  });

  it('rejects a registration when the email already exists', async () => {
    const repository = createRepository();
    repository.findOneBy.mockResolvedValue({ id: 'existing-user' });
    const service = new AuthService(
      repository as unknown as Repository<User>,
      createJwtService() as unknown as JwtService,
    );

    await expect(service.register(registerUserDto)).rejects.toThrow(
      ConflictException,
    );
    expect(repository.create).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('converts a concurrent unique-email violation into a conflict', async () => {
    const repository = createRepository();
    repository.findOneBy.mockResolvedValue(null);
    repository.create.mockReturnValue({});
    repository.save.mockRejectedValue({ driverError: { code: '23505' } });
    const service = new AuthService(
      repository as unknown as Repository<User>,
      createJwtService() as unknown as JwtService,
    );

    await expect(service.register(registerUserDto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('authenticates an active user and signs the required JWT payload', async () => {
    const repository = createRepository();
    const jwtService = createJwtService();
    const createdAt = new Date('2026-08-31T00:00:00.000Z');
    const user: User = {
      id: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
      email: loginUserDto.email,
      password: await bcrypt.hash(loginUserDto.password, 10),
      firstName: 'Buyer',
      lastName: 'Example',
      role: UserRole.Buyer,
      status: UserStatus.Active,
      createdAt,
      updatedAt: createdAt,
    };

    repository.findOneBy.mockResolvedValue(user);
    jwtService.signAsync.mockResolvedValue('signed-token');
    const service = new AuthService(
      repository as unknown as Repository<User>,
      jwtService as unknown as JwtService,
    );

    const result = await service.login(loginUserDto);

    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    expect(result).toMatchObject({
      token: 'signed-token',
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: UserStatus.Active,
      },
    });
    expect(result.user).not.toHaveProperty('password');
  });

  it('returns generic invalid-credentials errors for missing users and wrong passwords', async () => {
    const missingUserRepository = createRepository();
    missingUserRepository.findOneBy.mockResolvedValue(null);
    const missingUserService = new AuthService(
      missingUserRepository as unknown as Repository<User>,
      createJwtService() as unknown as JwtService,
    );

    const missingUserError = await missingUserService
      .login(loginUserDto)
      .catch((error: unknown) => error);

    expect(missingUserError).toBeInstanceOf(UnauthorizedException);
    expect(
      (missingUserError as UnauthorizedException).getResponse(),
    ).toMatchObject({
      message: 'Credenciais inválidas',
    });

    const wrongPasswordRepository = createRepository();
    wrongPasswordRepository.findOneBy.mockResolvedValue({
      password: await bcrypt.hash('another-password', 10),
    });
    const wrongPasswordService = new AuthService(
      wrongPasswordRepository as unknown as Repository<User>,
      createJwtService() as unknown as JwtService,
    );

    const wrongPasswordError = await wrongPasswordService
      .login(loginUserDto)
      .catch((error: unknown) => error);

    expect(wrongPasswordError).toBeInstanceOf(UnauthorizedException);
    expect(
      (wrongPasswordError as UnauthorizedException).getResponse(),
    ).toMatchObject({
      message: 'Credenciais inválidas',
    });
  });

  it('rejects an inactive user after validating the password', async () => {
    const repository = createRepository();
    repository.findOneBy.mockResolvedValue({
      password: await bcrypt.hash(loginUserDto.password, 10),
      status: UserStatus.Inactive,
    });
    const service = new AuthService(
      repository as unknown as Repository<User>,
      createJwtService() as unknown as JwtService,
    );

    const error = await service
      .login(loginUserDto)
      .catch((error: unknown) => error);

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).getResponse()).toMatchObject({
      message: 'Conta inativa',
    });
  });
});
