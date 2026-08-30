export interface ConsumerMetrics {
  totalProcessed: number; //Total  de mensagens processadas
  totalSuccess: number; //Total de mensagens processadas com sucesso
  totalFailed: number; //Total de mensagens que falharam no processamento
  totalRetries: number; //Total de tentativas de reprocessamento
  lastProcessed: Date | null; //Timestamp da última mensagem processada
  startedAt: Date; //Timestamp de quando o consumidor foi iniciado
  averageProcessingTime: number; //Tempo médio de processamento das mensagens em ms
}

export interface GetHealthResponse {
  status: 'healthy' | 'unhealthy' | 'degraded'; //Status do serviço
  checks: Record<string, boolean>; //Resultados dos checks de saúde
  message: string; //Mensagem de status
  timestamp: string; //Timestamp da resposta
}

export interface MetricsSummary {
  processed: number;
  success: number;
  failed: number;
  rate: string;
  avgTime: string;
}
