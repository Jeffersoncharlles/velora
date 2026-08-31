import { HttpService } from '@nestjs/axios';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { firstValueFrom } from 'rxjs';
import { serviceConfig } from '@/config/gateway.config';
import { type ProxyResponse, ProxyService } from '../../proxy/services/proxy.service';
import type { LoginDto } from '../dtos/login.dto';
import type { RegisterDto } from '../dtos/register.dto';

export interface UserSession {
  valid: boolean;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    role: string;
    statues: string;
    email: string;
  } | null;
}
export interface AuthResponse {
  access_token: string;
  user: UserSession['user'];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly httpService: HttpService,
    private readonly proxyService: ProxyService,
  ) {}

  validateJwtToken(token: string): unknown {
    try {
      return this.jwtService.verify(token);
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }
  async validateSessionToken(token: string): Promise<UserSession> {
    try {
      const { data } = await firstValueFrom(
        this.httpService.get<UserSession>(`${serviceConfig.users.url}/sessions/validate/${token}`, {
          timeout: serviceConfig.users.timeout,
        }),
      );
      return data;
    } catch {
      throw new UnauthorizedException('Invalid session token');
    }
  }
  async login(payload: LoginDto): Promise<ProxyResponse> {
    return this.proxyService.proxyRequest('users', 'POST', '/auth/login', payload);
  }
  async register(payload: RegisterDto): Promise<ProxyResponse> {
    return this.proxyService.proxyRequest('users', 'POST', '/auth/register', payload);
  }
}
