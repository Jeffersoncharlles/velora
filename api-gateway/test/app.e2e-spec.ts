import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module';

const jwtSecret = 'gateway-e2e-jwt-secret';
const jwtService = new JwtService({ secret: jwtSecret });

describe('Users service routes through the API gateway', () => {
  let app: INestApplication;
  let usersService: Server;
  const receivedAuthorization: string[] = [];

  const sendJson = (response: Parameters<Parameters<typeof createServer>[0]>[1], status: number, body: unknown) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body));
  };

  const authorization = (request: IncomingMessage) => request.headers.authorization;

  beforeAll(async () => {
    process.env.JWT_SECRET = jwtSecret;
    process.env.USERS_SERVICE_URL = 'http://127.0.0.1:3000';

    const token = await jwtService.signAsync({
      sub: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
      email: 'gateway@example.com',
      role: 'seller',
    });
    usersService = createServer((incoming, response) => {
      const path = new URL(incoming.url ?? '/', 'http://127.0.0.1').pathname;
      const auth = authorization(incoming);
      if (auth) {
        receivedAuthorization.push(auth);
      }

      if (incoming.method === 'POST' && path === '/auth/register') {
        sendJson(response, 201, { id: 'new-user', email: 'gateway@example.com' });
        return;
      }
      if (incoming.method === 'POST' && path === '/auth/login') {
        sendJson(response, 200, {
          token,
          user: { id: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64', email: 'gateway@example.com' },
        });
        return;
      }
      if (incoming.method === 'GET' && path === '/auth/validate-token') {
        sendJson(response, 200, {
          userId: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
          email: 'gateway@example.com',
          role: 'seller',
        });
        return;
      }
      if (incoming.method === 'GET' && path === '/users/profile') {
        sendJson(response, 200, { id: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64', email: 'gateway@example.com' });
        return;
      }
      if (incoming.method === 'GET' && path === '/users/sellers') {
        sendJson(response, 200, [{ id: 'seller-user', email: 'seller@example.com' }]);
        return;
      }
      if (incoming.method === 'GET' && path === '/users/missing') {
        sendJson(response, 404, { message: 'user not found' });
        return;
      }
      if (incoming.method === 'GET' && path === '/users/known-user') {
        sendJson(response, 200, { id: 'known-user', email: 'known@example.com' });
        return;
      }
      sendJson(response, 404, { message: 'not found' });
    });
    await new Promise<void>((resolve) => usersService.listen(3000, '127.0.0.1', resolve));

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.listen(3005, '127.0.0.1');
  });

  afterAll(async () => {
    await app.close();
    await new Promise<void>((resolve, reject) => usersService.close((error) => (error ? reject(error) : resolve())));
  });

  it('forwards public registration and login routes', async () => {
    await request('http://127.0.0.1:3005')
      .post('/auth/register')
      .send({
        email: 'gateway@example.com',
        password: 'secret123',
        firstName: 'Gateway',
        lastName: 'User',
        role: 'seller',
      })
      .expect(201)
      .expect({ id: 'new-user', email: 'gateway@example.com' });

    await request('http://127.0.0.1:3005')
      .post('/auth/login')
      .send({ email: 'gateway@example.com', password: 'secret123' })
      .expect(200)
      .expect((response) => expect(response.body.token).toEqual(expect.any(String)));
  });

  it('forwards protected routes with the original Authorization header', async () => {
    const token = await jwtService.signAsync({
      sub: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
      email: 'gateway@example.com',
      role: 'seller',
    });
    const bearer = `Bearer ${token}`;

    await request('http://127.0.0.1:3005').get('/users/profile').set('Authorization', bearer).expect(200);
    await request('http://127.0.0.1:3005').get('/users/sellers').set('Authorization', bearer).expect(200);
    await request('http://127.0.0.1:3005').get('/users/known-user').set('Authorization', bearer).expect(200);
    await request('http://127.0.0.1:3005').get('/auth/validate-token').set('Authorization', bearer).expect(200);
    await request('http://127.0.0.1:3005').get('/users/missing').set('Authorization', bearer).expect(404);

    expect(receivedAuthorization).toContain(bearer);
  });

  it('rejects protected routes without a JWT', async () => {
    await request('http://127.0.0.1:3005').get('/users/profile').expect(401);
    await request('http://127.0.0.1:3005').get('/auth/validate-token').expect(401);
  });
});
