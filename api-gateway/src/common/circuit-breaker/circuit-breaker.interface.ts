export enum CircuitBreakerStatusEnum {
  CLOSED = 'CLOSED', //circuito fechado, todas as chamadas são permitidas
  OPEN = 'OPEN', //circuito aberto, todas as chamadas são bloqueadas
  HALF_OPEN = 'HALF_OPEN', //circuito meio aberto, algumas chamadas são permitidas para testar se o serviço voltou a funcionar
}

export interface CircuitBreakerOptions {
  failureThreshold: number; //numero maximo de falhas antes de abrir o circuito
  timeout: number; //tempo em milissegundos para considerar uma chamada como falha
  resetTimeout: number; //tempo em milissegundos para tentar fechar o circuito novamente
}

export interface CircuitBreakerState {
  state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' ;  //estado atual do circuito
  failureCount: number; //numero de falhas consecutivas
  lastFailureTime: number; //timestamp da ultima falha
  nextAttemptTime: number; //timestamp da proxima tentativa de fechar o circuito
}

export interface CircuitBreakerResult<T> {
  success: boolean; //indica se a chamada foi bem sucedida
  data?: T; //dados retornados pela chamada, caso tenha sido bem sucedida
  error?: Error; //erro retornado pela chamada, caso tenha falhado 
  fromCache?: boolean; //indica se os dados foram retornados do cache, caso tenha sido bem sucedida
}