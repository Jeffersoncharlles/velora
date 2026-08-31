import { Controller, Get, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import { UsersService } from './users.service.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile')
  profile(@Req() request: AuthenticatedRequest) {
    return this.usersService.findProfile(request.user.id);
  }

  @Get('sellers')
  sellers() {
    return this.usersService.findActiveSellers();
  }

  @Get(':id')
  findById(@Param('id') id: string) {
    return this.usersService.findById(id);
  }
}
