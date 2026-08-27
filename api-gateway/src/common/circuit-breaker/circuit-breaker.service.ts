import { Injectable, Logger } from "@nestjs/common";
import  { CircuitBreakerState, type CircuitBreakerOptions } from "./circuit-breaker.interface";


interface executeWithCircuitBreakerProps<T> {
  operation: () => Promise<T>; // funcao pricipal que sera executada com o circuit breaker
  fallback?: () => Promise<T>; // funcao de fallback que sera executada caso o circuit breaker esteja aberto
  key: string; // chave unica para identificar o circuito breaker
  options: CircuitBreakerOptions; // opcoes do circuito breaker
}

@Injectable()
export class CircuitBreakerService {
  private readonly logger = new Logger('CircuitBreakerService');
  private readonly circuitBreakerMap: Map<string, CircuitBreakerState> = new Map();
  private readonly defaultOptions: CircuitBreakerOptions = {
    failureThreshold: 5,
    timeout: 6000,
    resetTimeout: 30000,
  }
 
  #getCircuitBreakerState(key: string, options: CircuitBreakerOptions): CircuitBreakerState {
    if(!this.circuitBreakerMap.has(key)) {
      this.circuitBreakerMap.set(key, {
        state: 'CLOSED',
        failureCount: 0,
        lastFailureTime: 0,
        nextAttemptTime: 0,
      });
    }
    return this.circuitBreakerMap.get(key)!;
  }
  #onSuccess(key: string, circuit: CircuitBreakerState) {}
  #onFailure(key: string, circuit: CircuitBreakerState) {}

  async executeWithCircuitBreaker<T>({operation, fallback, key, options = this.defaultOptions}: executeWithCircuitBreakerProps<T>): Promise<T> {
    const config ={ ...this.defaultOptions, ...options };
     const circuit = this.#getCircuitBreakerState(key, config);

     if(circuit.state === 'OPEN') {
      if(Date.now() < circuit.nextAttemptTime) {
        this.logger.log(`Circuit breaker OPEN for key ${key}. using fallback.`);
        if(fallback) {
          return fallback();
        } else {
          throw new Error(`Circuit breaker OPEN`);
        }
      }else{
        circuit.state = 'HALF_OPEN';
        this.logger.log(`Circuit breaker HALF_OPEN for key ${key}. trying operation.`);
      }
     }

     try {
       const result = await operation();
       this.#onSuccess(key, circuit);
      return result;
     } catch (error) {
        this.#onFailure(key, circuit);
        if(fallback) {
          this.logger.error(`Circuit breaker error for key ${key}: ${error?.message}. using fallback.`);
          this.logger.log(`Using fallback for key ${key}.`);
          return fallback();
        }
       throw error;
     }


  }

  

   
}