import { Controller, Get, Param, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PublicUserResponseDto } from '../auth/dto/auth-response.dto.js';
import { UsersService } from './users.service.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile')
  @ApiOkResponse({ type: PublicUserResponseDto })
  profile(@Req() request: AuthenticatedRequest) {
    return this.usersService.findProfile(request.user.id);
  }

  @Get('sellers')
  @ApiOkResponse({ type: PublicUserResponseDto, isArray: true })
  sellers() {
    return this.usersService.findActiveSellers();
  }

  @Get(':id')
  @ApiOkResponse({ type: PublicUserResponseDto })
  @ApiNotFoundResponse()
  findById(@Param('id') id: string) {
    return this.usersService.findById(id);
  }
}
