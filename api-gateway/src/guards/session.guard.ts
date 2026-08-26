import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthService } from '../domain/auth/services/auth.service';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly authService: AuthService){}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean > {
    const request = context.switchToHttp().getRequest();

    const sessionId = request.headers['x-session-token'];

    if (!sessionId) {
      throw new UnauthorizedException('Session token required');
    }

   try {
     const isValidSession = await this.authService.validateSessionToken(sessionId);
      if (!isValidSession.valid || !isValidSession.user) {
        throw new UnauthorizedException('Invalid session token');
      }

    request.user = isValidSession.user; //se tiver a propriedade user, adiciona ao request para ser usado nos controllers

    return true;
    
   } catch (error) {
     throw new UnauthorizedException('Error session token');
   }
  }
}
