import { Injectable, Logger } from '@nestjs/common';
import { CircuitBreakerState, type CircuitBreakerOptions } from './circuit-breaker.interface';

interface executeWithCircuitBreakerProps<T> {
  key: string; // chave unica para identificar o circuito breaker
  operation: () => Promise<T>; // funcao pricipal que sera executada com o circuit breaker
  fallback?: () => Promise<T>; // funcao de fallback que sera executada caso o circuit breaker esteja aberto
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
  };

  #getCircuitBreakerState(key: string, options: CircuitBreakerOptions): CircuitBreakerState {
    if (!this.circuitBreakerMap.has(key)) {
      //inicializa o estado do circuito breaker para a chave fornecida
      this.circuitBreakerMap.set(key, {
        state: 'CLOSED', //estado inicial do circuito breaker
        failureCount: 0,
        lastFailureTime: 0,
        nextAttemptTime: Date.now() + options.resetTimeout, //tempo em milissegundos para tentar fechar o circuito novamente
      }); //criar um novo estado do circuito breaker para a chave fornecida
    }
    return this.circuitBreakerMap.get(key)!;
    //retorna o estado do circuito breaker para a chave fornecida
  }
  #onSuccess(key: string, circuit: CircuitBreakerState): void {
    circuit.failureCount = 0; //reseta o contador de falhas
    circuit.state = 'CLOSED';
    this.logger.debug(`Circuit breaker CLOSED for key ${key}.`);
    //se a operacao for bem sucedida, reseta o contador de falhas e fecha o circuito
  }
  #onFailure(key: string, circuit: CircuitBreakerState, options: CircuitBreakerOptions): void {
    circuit.failureCount++; //incrementa o contador de falhas
    circuit.lastFailureTime = Date.now(); //atualiza o tempo da ultima falha
    if (circuit.failureCount >= this.defaultOptions.failureThreshold) {
      circuit.state = 'OPEN'; //abre o circuito
      circuit.nextAttemptTime = Date.now() + options.resetTimeout;
      //define o tempo para tentar fechar o circuito novamente
      this.logger.warn(`Circuit breaker OPEN for key ${key}. after ${this.defaultOptions.resetTimeout}ms failures.`);
    }
  }

  async executeWithCircuitBreaker<T>({
    operation,
    fallback,
    key,
    options = this.defaultOptions,
  }: executeWithCircuitBreakerProps<T>): Promise<T> {
    const config = { ...this.defaultOptions, ...options }; // mescla as opcoes fornecidas com as opcoes padrao
    const circuit = this.#getCircuitBreakerState(key, config); // obtém o estado do circuito breaker para a chave fornecida

    if (circuit.state === 'OPEN') {
      // ou seja se ele ta bloqueando
      //circuito aberto, verifica se o tempo de reset ja passou
      if (Date.now() < circuit.nextAttemptTime) {
        //circuito aberto, nao pode executar a operacao
        //ta verificando se o tempo de reset ja passou, se nao passou, nao pode executar a operacao
        this.logger.warn(`Circuit breaker OPEN for key ${key}. using fallback.`);
        if (fallback) {
          //executa a funcao de fallback
          return fallback();
        }
        throw new Error(`Circuit breaker OPEN`);
        //se nao houver fallback, propaga o erro
      } else {
        //circuito aberto, mas o tempo de reset ja passou, entao ele vai tentar executar a operacao
        circuit.state = 'HALF_OPEN'; //circuito meio aberto, algumas chamadas são permitidas para testar se o serviço voltou a funcionar
        this.logger.warn(`Circuit breaker HALF_OPEN for key ${key}. trying operation.`);
      }
    }

    try {
      const result = await operation(); //executa a operacao principal
      this.#onSuccess(key, circuit); //se a operacao for bem sucedida, chama o metodo de sucesso
      return result; //retorna o resultado da operacao
    } catch (error) {
      this.#onFailure(key, circuit, config); //se a operacao falhar, chama o metodo de falha
      this.logger.error(`Circuit breaker error for key ${key}: ${error}. using fallback.`);
      //circuito aberto, nao pode executar a operacao
      if (fallback) {
        //executa a funcao de fallback
        this.logger.log(`Using fallback for key ${key}.`);
        return fallback(); //retorna o resultado da funcao de fallback
      }
      this.logger.error(`No fallback available for key ${key}.`);
      //se nao houver fallback, propaga o erro
      throw error;
    }
  }

  getCircuitBreakerState(key: string): CircuitBreakerState | undefined {
    return this.circuitBreakerMap.get(key);
    //retorna o estado do circuito breaker para a chave fornecida, ou undefined se nao existir
  }

  getAllCircuitBreakerStates(): Map<string, CircuitBreakerState> {
    return this.circuitBreakerMap;
    //retorna o mapa de todos os estados do circuito breaker
  }

  resetCircuitBreaker(key: string): void {
    this.circuitBreakerMap.delete(key);
    this.logger.log(`Circuit breaker reset for key ${key}.`);
    //remove o estado do circuito breaker para a chave fornecida
  }
}
