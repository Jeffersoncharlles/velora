import { HttpService } from '@nestjs/axios';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { serviceConfig } from '@/config/gateway.config';
import  { JwtService } from '@nestjs/jwt';
import { firstValueFrom } from 'rxjs';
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
export interface AuthResponse{
  access_token: string;
  user: UserSession['user'];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly httpService: HttpService,

  ){}

  validateJwtToken(token: string): Promise<any> {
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
  async login(payload: LoginDto): Promise<AuthResponse> {
    try{
      const {data} = await firstValueFrom(
        this.httpService.post(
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
  async register(payload: RegisterDto): Promise<AuthResponse> {
    try {
      
    const {data} = await firstValueFrom(
        this.httpService.post(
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
