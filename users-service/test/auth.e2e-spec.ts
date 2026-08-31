import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { User } from '../src/domain/users/entities/user.entity.js';

const uniqueEmail = (label: string) =>
  `${label}-${crypto.randomUUID()}@example.com`;

describe('POST /auth/register', () => {
  let app: INestApplication;
  let userRepository: Repository<User>;
  const createdEmails: string[] = [];

  beforeAll(async () => {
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
  });

  it('creates an active user without returning password', async () => {
    const email = uniqueEmail('register');
    createdEmails.push(email);

    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password: 'secret123',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'buyer',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      email,
      firstName: 'Jane',
      lastName: 'Doe',
      role: 'buyer',
      status: 'active',
    });
    expect(response.body).not.toHaveProperty('password');

    const user = await userRepository.findOneBy({ email });
    expect(user).not.toBeNull();
    expect(user?.password).not.toBe('secret123');
    expect(await bcrypt.compare('secret123', user?.password ?? '')).toBe(true);
  });

  it('returns validation errors for invalid input and unexpected properties', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'invalid-email',
        password: 'short',
        firstName: '',
        lastName: 'Doe',
        role: 'admin',
        status: 'inactive',
      })
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining([
        'property status should not exist',
        'email must be a valid email address',
        'password must be at least 6 characters long',
        'firstName must not be empty',
        'role must be either seller or buyer',
      ]),
    );
  });

  it('returns conflict for an existing email', async () => {
    const email = uniqueEmail('duplicate');
    createdEmails.push(email);
    const payload = {
      email,
      password: 'secret123',
      firstName: 'John',
      lastName: 'Doe',
      role: 'seller',
    };

    await request(app.getHttpServer())
      .post('/auth/register')
      .send(payload)
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send(payload)
      .expect(409);

    expect(response.body.message).toBe('email already registered');
  });

  it('persists only one user when duplicate registrations race', async () => {
    const email = uniqueEmail('concurrent');
    createdEmails.push(email);
    const payload = {
      email,
      password: 'secret123',
      firstName: 'Concurrent',
      lastName: 'User',
      role: 'buyer',
    };

    const responses = await Promise.all([
      request(app.getHttpServer()).post('/auth/register').send(payload),
      request(app.getHttpServer()).post('/auth/register').send(payload),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);
    expect(await userRepository.count({ where: { email } })).toBe(1);
  });
});
