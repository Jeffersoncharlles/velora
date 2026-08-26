import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import  { AuthService } from '../services/auth.service';

import { Throttle } from '@nestjs/throttler';
import  { LoginDto } from '../dtos/login.dto';
import  { RegisterDto } from '../dtos/register.dto';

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
  async login(@Body() LoginDto: LoginDto) {
   
    return this.authService.login(LoginDto);
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'User registration' })
  @ApiResponse({ status: 201, description: 'Registration successful' })
  @ApiResponse({ status: 400, description: 'Invalid registration data' })
  @Throttle({short:{ limit: 5, ttl: 60000 }}) // Limit to 5 requests per minute for registration
  async register(@Body() payload: RegisterDto) {
    return this.authService.register(payload);
  }
  
}
