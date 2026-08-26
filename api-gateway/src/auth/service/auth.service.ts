import type { HttpService } from '@nestjs/axios';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { serviceConfig } from '@/config/gateway.config';
import type { JwtService } from '@nestjs/jwt';
import { firstValueFrom } from 'rxjs';
import { ca } from 'zod/locales';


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

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly httpService: HttpService,

  ){}

  async validateJwtToken(token: string): Promise<any> {
    try {
      return this.jwtService.verify(token);
    } catch (error) {
      throw new UnauthorizedException('Invalid token');
    }
  }
  async validateSessionToken(token: string): Promise<UserSession> {
    try {
      const {data} = await firstValueFrom(
        this.httpService.get<UserSession>(
        `${serviceConfig.users.url}/sessions/validate/${token}`, {
          timeout: serviceConfig.users.timeout,
        }
      ));
      return data;
    } catch (error) {
      throw new UnauthorizedException('Invalid session token');
    }
  }
  async login(payload: {email: string; password: string}){
    try{
      const {data} = await firstValueFrom(
        this.httpService.post<{token: string}>(
          `${serviceConfig.users.url}/login`,
          payload,
          {
            timeout: serviceConfig.users.timeout,
          }
        )
      );
      return data;
    }catch(error){
      throw new UnauthorizedException('Invalid credentials');
    }
  }
  async register(payload: {firstName: string; lastName: string; email: string; password: string}){
    try {
      
    const {data} = await firstValueFrom(
        this.httpService.post<{token: string}>(
          `${serviceConfig.users.url}/auth/register`,
          payload,
          {
            timeout: serviceConfig.users.timeout,
          }
        )
      );
      return data;
    }catch(error){
      throw new UnauthorizedException('Registration failed');
    }
  }
}
