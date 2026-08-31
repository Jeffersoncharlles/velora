import { Controller, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '@/guards/auth.guard';
import { ProxyService } from '../proxy/services/proxy.service';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly proxyService: ProxyService) {}

  @Get('profile')
  profile(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.forward(request, response);
  }

  @Get('sellers')
  sellers(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.forward(request, response);
  }

  @Get(':id')
  findById(@Param('id') _id: string, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.forward(request, response);
  }

  private async forward(request: Request, response: Response) {
    const authorization = request.headers.authorization;
    const proxied = await this.proxyService.proxyRequest(
      'users',
      'GET',
      request.originalUrl,
      undefined,
      typeof authorization === 'string' ? { authorization } : {},
    );
    response.status(proxied.status);
    return proxied.data;
  }
}
