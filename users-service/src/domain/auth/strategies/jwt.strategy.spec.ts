import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { JwtStrategy } from './jwt.strategy.js';

describe('JwtStrategy', () => {
  it('maps the JWT payload to the authenticated request identity', () => {
    const configService = {
      get: vi.fn().mockReturnValue('test-jwt-secret'),
    } as unknown as ConfigService;
    const strategy = new JwtStrategy(configService);

    expect(
      strategy.validate({
        sub: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
        email: 'buyer@example.com',
        role: 'buyer',
      }),
    ).toEqual({
      id: '7bb8f67c-9c85-4bc9-a124-f16ab8b8fe64',
      email: 'buyer@example.com',
      role: 'buyer',
    });
  });
});
