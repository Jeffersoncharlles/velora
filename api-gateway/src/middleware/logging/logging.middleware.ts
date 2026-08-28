import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { Request, Response } from 'express';

@Injectable()
export class LoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: () => void) {
    const { method, originalUrl, ip } = req;
    const userAgent = req.get('user-agent') || '';
    const startTime = Date.now();

    this.logger.log(`Incoming Request: ${method} ${originalUrl} - User Agent: ${userAgent} - IP: ${ip}`);

    res.on('finish', () => {
      const { statusCode } = res;
      const contentLength = res.get('content-length');
      const responseTime = Date.now() - startTime;

      this.logger.log(
        `Outgoin Response: ${method} ${originalUrl} - Status: ${statusCode} - Content Length: ${contentLength || 0}- Response Time: ${responseTime}ms`,
      );

      if (statusCode >= 400) {
        this.logger.error(
          `Error Response: ${method} ${originalUrl} - Status: ${statusCode} - Response Time: ${responseTime}ms`,
        );
      }
    });

    res.on('error', (err) => {
      this.logger.error(`Response Error: ${method} ${originalUrl} - Error: ${err.message}`);
    });
    res.on('timeout', () => {
      this.logger.warn(`Response Timeout: ${method} ${originalUrl} - Response Time: ${Date.now() - startTime}ms`);
    });

    next();
  }
}
