import { Injectable, Logger } from '@nestjs/common';
import type { RetryOptions, RetryResult } from './retry.interface';

@Injectable()
export class RetryService {
  private readonly logger = new Logger(RetryService.name);
  #defaultOptions:RetryOptions = {
    maxRetries: 3,
    baseDelay: 1000, //1s
    maxDelay: 30000, //30s
    backoffMultiplier: 2,
    jitter: true
  }

  #calculateDelay(options: RetryOptions, attempt: number): number {
    let delay = options.baseDelay * Math.pow(options.backoffMultiplier, attempt);
    // - Tentativa 0: 1000 * 2^0 = 1000ms (1s)
    // - Tentativa 1: 1000 * 2^1 = 2000ms (2s)
    // - Tentativa 2: 1000 * 2^2 = 4000ms (4s)

    //Aplica jitter (variação aleatória) prevendo  thundering herd
    if (options.jitter) {
      const jitter = delay *(0.5 + Math.random() * 0.5) ; //gera um valor aleatório entre 50% e 100% do delay calculado
      delay = jitter;
    }
    return Math.min(delay, options.maxDelay);
    //garante que o delay não ultrapasse o valor máximo definido em options.maxDelay

    //segue a aws achitecture best practices para retry com exponential backoff e jitter
    //cobre cenários de falhas temporárias, como problemas de rede ou sobrecarga do servidor, aumentando a resiliência da aplicação.
  }

  async #delay(ms: number){
    return new Promise(resolve => setTimeout(resolve, ms));
  }
   
  
  async executeWithRetry<T>(fn: () => Promise<T>, options?: Partial<RetryOptions>): Promise<RetryResult<T>> {
    const config = { ...this.#defaultOptions, ...options };
    const startTime = Date.now();
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
      try {
        this.logger.debug(`Retry Attempt ${attempt + 1}/${config.maxRetries + 1}`);

        const data = await fn(); 
        const totalTime = Date.now() - startTime;

        this.logger.log(`Operation succeeded on attempt ${attempt + 1} in ${totalTime}ms`);

        return {
          success: true,
          data,
          attempts: attempt + 1,
          totalTime
        } 
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(`Attempt ${attempt + 1} failed: ${lastError.message}`);
        if(attempt < config.maxRetries){
          const delay = this.#calculateDelay(config, attempt);
          this.logger.debug(`Waiting ${delay}ms before retrying...`);
          await this.#delay(delay);
        }
      }
    }

    const totalTime = Date.now() - startTime;

    this.logger.error(`All ${config.maxRetries + 1} attempts failed in ${totalTime}ms`);
    return {
      success: false,
      error: lastError!,
      attempts: config.maxRetries + 1,
      totalTime
    };
  }

  async executeWithExponentialBackoff<T>(fn: () => Promise<T>, maxRetries: number =3): Promise<T> {
    const result = await this.executeWithRetry(fn, { maxRetries });
    if (!result.success) {
      throw result.error!;
    }
    return result.data!;
  }

}
