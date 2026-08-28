import { Injectable, Logger } from '@nestjs/common';
import type { TimeoutOptions } from './timeout.interface';

@Injectable()
export class TimeoutService {
  private readonly logger = new Logger(TimeoutService.name);
   #defaultOptions:TimeoutOptions ={
    timeout: 5000, //5s
    retries: 3,
    backoffMultiplier: 2,
    maxBackoff: 30000
  }
  constructor() {}

  async executeWithTimeout<T>(fn: () => Promise<T>, options?: Partial<TimeoutOptions>): Promise<T> {
    const config = { ...this.#defaultOptions, ...options };

    return this.#executeWithRetries(fn, config);
  }

  #createTimeoutPromise(timeout: number){
    return new Promise<never>((_, reject) => 
      setTimeout(() => reject(new Error(`Operation timed out after ${timeout}ms`)), timeout));
    //sempre rejeita a promessa após o tempo limite especificado, garantindo que a operação não fique pendente indefinidamente.
  }

  #delay(ms: number): Promise<void> {
    //retorna uma promessa que é resolvida após o tempo especificado em milissegundos, permitindo que a execução seja pausada por um período de tempo.
    return new Promise(resolve => setTimeout(resolve, ms));
  }

   async #executeWithRetries<T>(fn: () => Promise<T>, options: TimeoutOptions): Promise<T> {
   let lastError: Error | null = null; 
   let delay =1000//start 1 second
   //delay é o tempo de espera entre as tentativas, começando em 1 segundo e aumentando conforme necessário
   for (let attempt = 0; attempt <= options.retries; attempt++) {
      try {
        this.logger.log(`Attempt ${attempt + 1}/${options.retries + 1}`);

        //promise race permite que a primeira promessa a ser resolvida ou rejeitada seja a que determina o resultado da operação
        const result = await Promise.race([
          fn(),
         this.#createTimeoutPromise(options.timeout)
        ]);

        if(attempt > 0){
          this.logger.log(`Operation succeeded on attempt ${attempt + 1}`);
        }
        return result as T;
        
      } catch (error) {

        lastError = error as Error;

        this.logger.warn(`Attempt ${attempt + 1} failed: ${lastError.message}`);

        if(attempt <options.retries){
          await this.#delay(delay)
          delay = Math.min(delay * options.backoffMultiplier, options.maxBackoff)
        }
      }
    }
    this.logger.error(`All ${options.retries + 1} attempts failed.`);
    throw lastError;
    
  }

  async executeWithCustomTimeout<T>(fn: () => Promise<T>, timeout: number): Promise<T> {
    return Promise.race([
      fn(),
      this.#createTimeoutPromise(timeout)
    ]);
    // Retorna a primeira promessa a ser resolvida ou rejeitada
    // ou seja so o timeout é customizado, mas não há tentativas de reenvio
  }
}
