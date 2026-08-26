import {  Injectable, type ExecutionContext } from '@nestjs/common';
import  { ThrottlerException, ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';


@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
    protected async getTracker(req: Record<string, any>):  Promise<string> {
    return `${req.ip}-${req.headers['user-agent']}`;
  }

  protected async handleRequest(requestProps: ThrottlerRequest): Promise<boolean> {
    const { req, res } = this.getRequestResponse(requestProps.context);// Get the request and response objects from the context
    const trottles = this.reflector.get('throttle', requestProps.context.getHandler())
    const TROTTLER_GUARD_KEY = trottles ? Object.keys(trottles)[0] : 'default'; 
    // Get the throttler guard key from the context or use 'default' if not set

    const tracker = await this.getTracker(req);
    const key = this.generateKey(requestProps.context, tracker,TROTTLER_GUARD_KEY);
     // Generate a unique key for the request based on the context and tracker

    const totalHits = await this.storageService.increment(
      key,
      requestProps.ttl,
      requestProps.limit,
      1,
      TROTTLER_GUARD_KEY
    ); 
    // vai incrementar o contador de requisições para a chave gerada e retornar o total de hits

    if(Number(totalHits) > requestProps.limit) {
      res.setHeader('Retry-After', Math.round(requestProps.ttl / 1000)); 
      // Set the Retry-After header to inform the client when they can retry
      throw new ThrottlerException()
    }
    res.setHeader(`${this.headerPrefix}-Limit`, requestProps.limit); // number of requests allowed within the time window
    res.setHeader(`${this.headerPrefix}-Remaining`, requestProps.limit - Number(totalHits)); // number of request resaining within the time window
    res.setHeader(`${this.headerPrefix}-Reset`, Math.round(requestProps.ttl / 1000));// time in seconds until the rate limit resets

    return true
  }
}
