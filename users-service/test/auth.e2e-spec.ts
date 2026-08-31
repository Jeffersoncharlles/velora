import { ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { SwaggerModule } from '@nestjs/swagger';
import { getRepositoryToken } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { User } from '../src/domain/users/entities/user.entity.js';
import { UserStatus } from '../src/domain/users/entities/user-status.enum.js';
import { ProtectedTestController } from './support/protected-test.controller.js';
import { swaggerConfig } from '../src/config/swagger.config.js';

const uniqueEmail = (label: string) =>
  `${label}-${crypto.randomUUID()}@example.com`;

describe('Authentication endpoints', () => {
  let app: INestApplication;
  let userRepository: Repository<User>;
  let jwtService: JwtService;
  const createdEmails: string[] = [];
  const previousJwtSecret = process.env.JWT_SECRET;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProtectedTestController],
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
    jwtService = app.get(JwtService);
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

  it('logs in an active user and returns a JWT with the required payload', async () => {
    const email = uniqueEmail('login');
    createdEmails.push(email);
    const password = 'secret123';

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password,
        firstName: 'Login',
        lastName: 'User',
        role: 'seller',
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    expect(response.body).toMatchObject({
      user: {
        email,
        firstName: 'Login',
        lastName: 'User',
        role: 'seller',
        status: 'active',
      },
      token: expect.any(String),
    });
    expect(response.body.user).not.toHaveProperty('password');

    const tokenPayload = await jwtService.verifyAsync<{
      sub: string;
      email: string;
      role: string;
      iat: number;
      exp: number;
    }>(response.body.token);

    expect(tokenPayload).toMatchObject({
      sub: response.body.user.id,
      email,
      role: 'seller',
    });
    expect(tokenPayload.exp - tokenPayload.iat).toBe(24 * 60 * 60);
    expect(tokenPayload).not.toHaveProperty('password');
    expect(tokenPayload).not.toHaveProperty('status');
  });

  it('returns generic invalid credentials for missing users and wrong passwords', async () => {
    const missingUserResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: uniqueEmail('missing'), password: 'secret123' })
      .expect(401);

    expect(missingUserResponse.body.message).toBe('Credenciais inválidas');
    expect(missingUserResponse.body).not.toHaveProperty('user');
    expect(missingUserResponse.body).not.toHaveProperty('token');

    const email = uniqueEmail('wrong-password');
    createdEmails.push(email);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password: 'secret123',
        firstName: 'Wrong',
        lastName: 'Password',
        role: 'buyer',
      })
      .expect(201);

    const wrongPasswordResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'another-password' })
      .expect(401);

    expect(wrongPasswordResponse.body.message).toBe('Credenciais inválidas');
    expect(wrongPasswordResponse.body).not.toHaveProperty('user');
    expect(wrongPasswordResponse.body).not.toHaveProperty('token');
  });

  it('returns an inactive-account error only after valid credentials', async () => {
    const email = uniqueEmail('inactive');
    createdEmails.push(email);
    const password = 'secret123';

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password,
        firstName: 'Inactive',
        lastName: 'User',
        role: 'buyer',
      })
      .expect(201);
    await userRepository.update({ email }, { status: UserStatus.Inactive });

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(401);

    expect(response.body.message).toBe('Conta inativa');
    expect(response.body).not.toHaveProperty('user');
    expect(response.body).not.toHaveProperty('token');
  });

  it('validates login input and rejects unexpected properties', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'invalid-email',
        password: 'short',
        role: 'buyer',
      })
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining([
        'property role should not exist',
        'email must be a valid email address',
        'password must be at least 6 characters long',
      ]),
    );
  });

  it('requires a valid JWT for protected routes and exposes its identity', async () => {
    const email = uniqueEmail('protected');
    createdEmails.push(email);
    const password = 'secret123';

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password,
        firstName: 'Protected',
        lastName: 'User',
        role: 'buyer',
      })
      .expect(201);

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    await request(app.getHttpServer()).get('/_test/protected').expect(401);

    const response = await request(app.getHttpServer())
      .get('/_test/protected')
      .set('Authorization', `Bearer ${loginResponse.body.token}`)
      .expect(200);

    expect(response.body).toEqual({
      id: loginResponse.body.user.id,
      email,
      role: 'buyer',
    });
  });

  it('rejects expired, malformed, and incorrectly signed JWTs', async () => {
    const payload = {
      sub: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
      email: 'buyer@example.com',
      role: 'buyer',
    };
    const expiredToken = await jwtService.signAsync(payload, {
      expiresIn: '-1s',
    });
    const incorrectlySignedToken = await jwtService.signAsync(payload, {
      secret: 'another-jwt-secret',
    });

    await request(app.getHttpServer())
      .get('/_test/protected')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
    await request(app.getHttpServer())
      .get('/_test/protected')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
    await request(app.getHttpServer())
      .get('/_test/protected')
      .set('Authorization', `Bearer ${incorrectlySignedToken}`)
      .expect(401);
  });

  it('validates a JWT and returns only its authenticated identity', async () => {
    const email = uniqueEmail('validate-token');
    createdEmails.push(email);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password: 'secret123',
        firstName: 'Token',
        lastName: 'Validation',
        role: 'seller',
      })
      .expect(201);
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'secret123' })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/auth/validate-token')
      .set('Authorization', `Bearer ${loginResponse.body.token}`)
      .expect(200);

    expect(response.body).toEqual({
      userId: loginResponse.body.user.id,
      email,
      role: 'seller',
    });
  });

  it('rejects token validation without a valid JWT', async () => {
    await request(app.getHttpServer()).get('/auth/validate-token').expect(401);
    await request(app.getHttpServer())
      .get('/auth/validate-token')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('exposes the public health contract without JWT', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);

    expect(response.body).toEqual({ status: 'ok', service: 'users-service' });
  });

  it('generates OpenAPI documentation without password response fields', () => {
    const document = SwaggerModule.createDocument(app, swaggerConfig);

    expect(document.info).toMatchObject({ title: 'Users Service', version: '1.0' });
    expect(document.components?.securitySchemes).toHaveProperty('bearer');
    expect(document.paths).toHaveProperty('/auth/validate-token');
    expect(document.paths).toHaveProperty('/health');
    expect(JSON.stringify(document.paths['/auth/login']?.post?.responses)).not.toContain('password');
    expect(JSON.stringify(document.paths['/users/profile']?.get?.responses)).not.toContain('password');
  });
});
