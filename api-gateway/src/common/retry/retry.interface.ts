export interface RetryOptions {
  maxRetries: number;//numero máximo de tentativas de reenvio da requisição
  baseDelay: number;//tempo de espera inicial entre a primeira tentativa  de reenvio da requisição em milissegundos
  maxDelay: number;//tempo máximo de espera entre as tentativas de reenvio da requisição em milissegundos
  backoffMultiplier: number;//multiplicador do tempo de espera entre as tentativas de reenvio da requisição
  jitter: boolean;//indica se deve aplicar jitter (variação aleatória) ao tempo de espera entre as tentativas de reenvio da requisição
}

export interface RetryResult<T> {
  success: boolean;//indica se a operação foi bem-sucedida
  data?: T;//dados retornados pela operação, caso tenha sido bem-sucedida
  error?: Error;//erro retornado pela operação, caso tenha falhado
  attempts: number;//número de tentativas realizadas
  totalTime: number;//tempo total gasto na operação, incluindo todas as tentativas e atrasos
}
