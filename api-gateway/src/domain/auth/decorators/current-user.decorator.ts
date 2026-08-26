import { createParamDecorator, ExecutionContext } from '@nestjs/common';


export const CurrentUser = createParamDecorator(
  (_data:unknown, context:ExecutionContext)=>{
    const request = context.switchToHttp().getRequest();
    return request.user
})

/**
 * Decorator to get the current user from the request.
 * This will be used in controllers to access the logged-in user.
 */