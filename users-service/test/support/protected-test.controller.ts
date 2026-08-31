import { Controller, Get, Req } from '@nestjs/common';

@Controller('_test')
export class ProtectedTestController {
  @Get('protected')
  getAuthenticatedUser(@Req() request: { user: unknown }) {
    return request.user;
  }
}
