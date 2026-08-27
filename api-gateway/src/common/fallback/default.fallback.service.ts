import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class DefaultFallbackService {
  private readonly logger = new Logger(DefaultFallbackService.name);
  
  async createDefaultFallback<T>(defaultResponse: T, serviceName: string): Promise<T> {
    this.logger.warn(`Using default fallback for service: ${serviceName}`);
    return Promise.resolve(defaultResponse as T);
  }

  async createErrorFallback(error: Error, serviceName: string): Promise<never> {
    this.logger.error(`Error error for: ${error.message}. Service: ${serviceName}`);
    throw new Error(`${serviceName} service unavailable: ${error.message}`);
  }

  async createEmptyArrayFallback<T>(serviceName: string): Promise<T[]> {
    this.logger.warn(`Using empty array fallback for service: ${serviceName}`);
    return Promise.resolve([] as T[]);
  }

  async createEmptyObjectFallback<T>(serviceName: string): Promise<T> {
    this.logger.warn(`Using empty object fallback for service: ${serviceName}`);
    return Promise.resolve({} as T);
  }

  
}
