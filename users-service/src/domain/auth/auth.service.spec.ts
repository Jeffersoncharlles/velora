import { ConflictException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { UserRole } from '../users/entities/user-role.enum.js';
import { UserStatus } from '../users/entities/user-status.enum.js';
import { AuthService } from './auth.service.js';
import { RegisterUserDto } from './dto/register-user.dto.js';

const registerUserDto: RegisterUserDto = {
  email: 'buyer@example.com',
  password: 'secret123',
  firstName: 'Buyer',
  lastName: 'Example',
  role: UserRole.Buyer,
};

const createRepository = () => ({
  findOneBy: vi.fn(),
  create: vi.fn(),
  save: vi.fn(),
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

    const service = new AuthService(repository as unknown as Repository<User>);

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
    const service = new AuthService(repository as unknown as Repository<User>);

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
    const service = new AuthService(repository as unknown as Repository<User>);

    await expect(service.register(registerUserDto)).rejects.toThrow(
      ConflictException,
    );
  });
});
