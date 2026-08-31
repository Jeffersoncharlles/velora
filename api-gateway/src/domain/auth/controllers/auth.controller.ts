import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '@/guards/auth.guard';
import { ProxyService } from '../../proxy/services/proxy.service';
import { Public } from '../decorators/public.decorator';
import { LoginDto } from '../dtos/login.dto';
import { RegisterDto } from '../dtos/register.dto';
import { AuthService } from '../services/auth.service';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly proxyService: ProxyService,
  ) {}

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login', description: 'Authenticate user and return JWT and session token' })
  @ApiResponse({
    status: 200,
    description: 'Login successful',
    schema: {
      type: 'object',
      properties: {
        user: { type: 'object', description: 'User information' },
        accessToken: { type: 'string', description: 'JWT token for authentication' },
        sessionToken: { type: 'string', description: 'Session token for session validation' },
        expiresIn: { type: 'number', description: 'Token expiration time in seconds' },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @Throttle({ short: { limit: 5, ttl: 60000 } }) // Limit to 5 requests per minute for login
  async login(@Body() loginDto: LoginDto, @Res({ passthrough: true }) response: Response) {
    const proxied = await this.authService.login(loginDto);
    response.status(proxied.status);
    return proxied.data;
  }

  @Post('register')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'User registration', description: 'Register a new user and return JWT and session token' })
  @ApiResponse({ status: 201, description: 'Registration successful' })
  @ApiResponse({ status: 400, description: 'Invalid registration data' })
  @ApiResponse({ status: 409, description: 'User already exists' })
  @Throttle({ short: { limit: 5, ttl: 60000 } }) // Limit to 5 requests per minute for registration
  async register(@Body() payload: RegisterDto, @Res({ passthrough: true }) response: Response) {
    const proxied = await this.authService.register(payload);
    response.status(proxied.status);
    return proxied.data;
  }

  @Get('validate-token')
  @UseGuards(JwtAuthGuard)
  async validateToken(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const proxied = await this.proxyService.proxyRequest(
      'users',
      'GET',
      request.originalUrl,
      undefined,
      this.authorizationHeader(request),
    );
    response.status(proxied.status);
    return proxied.data;
  }

  private authorizationHeader(request: Request): Record<string, string> {
    const authorization = request.headers.authorization;
    return typeof authorization === 'string' ? { authorization } : {};
  }
}
