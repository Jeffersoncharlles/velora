import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import  { AuthService } from '../services/auth.service';

import { Throttle } from '@nestjs/throttler';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService){}


  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @Throttle({short:{ limit: 5, ttl: 60000 }}) // Limit to 5 requests per minute for login
  async login(@Body() payload: { email: string; password: string }) {
   
    return this.authService.login(payload);
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'User registration' })
  @ApiResponse({ status: 201, description: 'Registration successful' })
  @ApiResponse({ status: 400, description: 'Invalid registration data' })
  @Throttle({short:{ limit: 5, ttl: 60000 }}) // Limit to 5 requests per minute for registration
  async register(@Body() payload: { email: string; password: string , firstName: string; lastName: string }) {
    return this.authService.register(payload);
  }
  
}
