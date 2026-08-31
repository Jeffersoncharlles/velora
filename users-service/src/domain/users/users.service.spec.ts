import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import { UserRole } from './entities/user-role.enum.js';
import { UserStatus } from './entities/user-status.enum.js';
import { User } from './entities/user.entity.js';
import { UsersService } from './users.service.js';

const createRepository = () => ({
  findOneBy: vi.fn(),
  findBy: vi.fn(),
});

const createUser = (overrides: Partial<User> = {}): User => {
  const createdAt = new Date('2026-08-31T00:00:00.000Z');

  return {
    id: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
    email: 'seller@example.com',
    password: 'hashed-password',
    firstName: 'Seller',
    lastName: 'Example',
    role: UserRole.Seller,
    status: UserStatus.Active,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
};

describe('UsersService', () => {
  it('finds a user by id without exposing the password', async () => {
    const repository = createRepository();
    const user = createUser();
    repository.findOneBy.mockResolvedValue(user);
    const service = new UsersService(repository as unknown as Repository<User>);

    const result = await service.findById(user.id);

    expect(repository.findOneBy).toHaveBeenCalledWith({ id: user.id });
    expect(result).toMatchObject({
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
    });
    expect(result).not.toHaveProperty('password');
  });

  it('returns the current database profile for the authenticated id', async () => {
    const repository = createRepository();
    const user = createUser({ firstName: 'Updated seller' });
    repository.findOneBy.mockResolvedValue(user);
    const service = new UsersService(repository as unknown as Repository<User>);

    const result = await service.findProfile(user.id);

    expect(repository.findOneBy).toHaveBeenCalledWith({ id: user.id });
    expect(result.firstName).toBe('Updated seller');
    expect(result).not.toHaveProperty('password');
  });

  it('throws not found when the requested user does not exist', async () => {
    const repository = createRepository();
    repository.findOneBy.mockResolvedValue(null);
    const service = new UsersService(repository as unknown as Repository<User>);

    await expect(service.findById('missing-user-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('returns only active sellers without exposing passwords', async () => {
    const repository = createRepository();
    const seller = createUser();
    repository.findBy.mockResolvedValue([seller]);
    const service = new UsersService(repository as unknown as Repository<User>);

    const result = await service.findActiveSellers();

    expect(repository.findBy).toHaveBeenCalledWith({
      role: UserRole.Seller,
      status: UserStatus.Active,
    });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: seller.id, role: UserRole.Seller });
    expect(result[0]).not.toHaveProperty('password');
  });

  it('returns an empty list when there are no active sellers', async () => {
    const repository = createRepository();
    repository.findBy.mockResolvedValue([]);
    const service = new UsersService(repository as unknown as Repository<User>);

    await expect(service.findActiveSellers()).resolves.toEqual([]);
  });
});
