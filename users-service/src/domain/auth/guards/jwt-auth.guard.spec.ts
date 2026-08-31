import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const context = {
  getHandler: vi.fn(),
  getClass: vi.fn(),
} as unknown as ExecutionContext;

const parentGuardPrototype = Object.getPrototypeOf(
  JwtAuthGuard.prototype,
) as { canActivate: (context: ExecutionContext) => unknown };

describe('JwtAuthGuard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(context.getHandler).mockReset();
    vi.mocked(context.getClass).mockReset();
  });

  it('allows a route marked as public without delegating to Passport', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(true),
    } as unknown as Reflector;
    const parentCanActivate = vi.spyOn(parentGuardPrototype, 'canActivate');
    const guard = new JwtAuthGuard(reflector);

    expect(guard.canActivate(context)).toBe(true);
    expect(parentCanActivate).not.toHaveBeenCalled();
  });

  it('delegates non-public routes to Passport JWT authentication', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const parentCanActivate = vi
      .spyOn(parentGuardPrototype, 'canActivate')
      .mockReturnValue(true);
    const guard = new JwtAuthGuard(reflector);

    expect(guard.canActivate(context)).toBe(true);
    expect(parentCanActivate).toHaveBeenCalledWith(context);
  });
});
