import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { User } from '../src/domain/users/entities/user.entity.js';
import { UserStatus } from '../src/domain/users/entities/user-status.enum.js';

const uniqueEmail = (label: string) =>
  `${label}-${crypto.randomUUID()}@example.com`;

describe('User query endpoints', () => {
  let app: INestApplication;
  let userRepository: Repository<User>;
  const createdEmails: string[] = [];
  const previousJwtSecret = process.env.JWT_SECRET;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    userRepository = app.get<Repository<User>>(getRepositoryToken(User));
  });

  afterAll(async () => {
    for (const email of createdEmails) {
      await userRepository.delete({ email });
    }

    await app.close();

    if (previousJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousJwtSecret;
    }
  });

  const registerUser = async (label: string, role: 'buyer' | 'seller') => {
    const email = uniqueEmail(label);
    createdEmails.push(email);
    const password = 'secret123';
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password,
        firstName: label,
        lastName: 'User',
        role,
      })
      .expect(201);

    return { email, password, user: response.body as User };
  };

  const login = async (email: string, password: string) => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    return response.body.token as string;
  };

  it('returns the current authenticated profile without password', async () => {
    const registered = await registerUser('profile', 'buyer');
    await userRepository.update(
      { id: registered.user.id },
      { firstName: 'Updated profile' },
    );
    const token = await login(registered.email, registered.password);

    const response = await request(app.getHttpServer())
      .get('/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toMatchObject({
      id: registered.user.id,
      email: registered.email,
      firstName: 'Updated profile',
      role: 'buyer',
      status: 'active',
    });
    expect(response.body).not.toHaveProperty('password');
  });

  it('returns only active sellers without passwords', async () => {
    const authenticatedUser = await registerUser('seller-auth', 'buyer');
    const activeSeller = await registerUser('seller-active', 'seller');
    const inactiveSeller = await registerUser('seller-inactive', 'seller');
    await userRepository.update(
      { id: inactiveSeller.user.id },
      { status: UserStatus.Inactive },
    );
    const token = await login(
      authenticatedUser.email,
      authenticatedUser.password,
    );

    const response = await request(app.getHttpServer())
      .get('/users/sellers')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: activeSeller.user.id }),
      ]),
    );
    expect(response.body).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: inactiveSeller.user.id }),
      ]),
    );
    for (const user of response.body) {
      expect(user).toMatchObject({ role: 'seller', status: 'active' });
      expect(user).not.toHaveProperty('password');
    }
  });

  it('returns a user by UUID without password and returns 404 when missing', async () => {
    const authenticatedUser = await registerUser('lookup-auth', 'buyer');
    const targetUser = await registerUser('lookup-target', 'seller');
    const token = await login(
      authenticatedUser.email,
      authenticatedUser.password,
    );

    const response = await request(app.getHttpServer())
      .get(`/users/${targetUser.user.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toMatchObject({
      id: targetUser.user.id,
      email: targetUser.email,
      role: 'seller',
    });
    expect(response.body).not.toHaveProperty('password');

    await request(app.getHttpServer())
      .get('/users/7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('requires a JWT for every user query route', async () => {
    await request(app.getHttpServer()).get('/users/profile').expect(401);
    await request(app.getHttpServer()).get('/users/sellers').expect(401);
    await request(app.getHttpServer())
      .get('/users/7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64')
      .expect(401);
  });
});
