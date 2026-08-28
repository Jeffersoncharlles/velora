export interface TimeoutOptions {
  timeout: number;//tempo maximo de espera para a requisição em milissegundos
  retries: number; // numero de tentativas de reenvio da requisição
  backoffMultiplier: number; //multiplicador do tempo de espera entre as tentativas de reenvio da requisição
  maxBackoff: number; //tempo máximo de espera entre as tentativas de reenvio da requisição em milissegundos
}
