import { Injectable, Logger } from '@nestjs/common';
import type { ConsumerMetrics } from './metrics.interface';
import { PaymentConsumerService } from '../payment-consumer/payment-consumer.service';

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(PaymentConsumerService.name);
  /*
   * Metricas de monitoramento do consumidor de pagamentos
   * Armazena estatiscicas de processamento em memoria
   * Em producacao, usariamos Prometheus, Datalog, etc.
   */
  #metrics: ConsumerMetrics = {
    totalProcessed: 0,
    totalSuccess: 0,
    totalFailed: 0,
    totalRetries: 0,
    lastProcessed: null,
    startedAt: new Date(),
    averageProcessingTime: 0,
  };

  /**
   * Acumulador para calcular o tempo médio de processamento
   * Guardamos a soma total para nao armazenar todos os tempos
   * */
  #totalProcessingTime = 0;

  /**
   * Atualiza as métricas do consumidor de pagamentos
   * @param success - Se o processamento foi bem-sucedido
   * @param processingTime - O tempo em que a mensagem foi processada
   */
  updateMetrics(success: boolean, processingTime: number): void {
    // Calcula o tempo de processamento da mensagem
    const processingTimeMs = Date.now() - processingTime;

    //Incrementa o total de mensagens processadas
    this.#metrics.totalProcessed++;
    this.#metrics.lastProcessed = new Date();

    if (success) {
      this.#metrics.totalSuccess++;
    } else {
      this.#metrics.totalFailed++;
    }

    // Atualiza o tempo total de processamento
    this.#totalProcessingTime += processingTimeMs;
    this.#metrics.averageProcessingTime = Math.round(
      this.#totalProcessingTime / this.#metrics.totalProcessed,
    );

    //Log de metricas a cada 10 mensagens processadas (ou 100 em produção)
    if (this.#metrics.totalProcessed % 10 === 0) {
      this.#logMetricsSummay();
    }
  }

  incrementRetriesCount(): void {
    this.#metrics.totalRetries++;
  }

  #logMetricsSummay(): void {
    const successRate =
      this.#metrics.totalProcessed > 0
        ? (
            (this.#metrics.totalSuccess / this.#metrics.totalProcessed) *
            100
          ).toFixed(2)
        : '0';

    this.logger.log(`📊 ====== Consumer Metrics Summary ======`);
    this.logger.log(`  Total Processed: ${this.#metrics.totalProcessed}`);
    this.logger.log(`  Success: ${this.#metrics.totalSuccess}`);
    this.logger.log(`  Failed: ${this.#metrics.totalFailed}`);
    this.logger.log(`  Retries: ${this.#metrics.totalRetries}`);
    this.logger.log(`  Success Rate: ${successRate}%`);
    this.logger.log(
      `  Avg Processing Time: ${this.#metrics.averageProcessingTime}ms`,
    );
    this.logger.log(`📊 =====================================`);
  }

  getMetrics(): ConsumerMetrics {
    return { ...this.#metrics };
  }

  resetMetrics(): void {
    this.#metrics = {
      totalProcessed: 0,
      totalSuccess: 0,
      totalFailed: 0,
      totalRetries: 0,
      lastProcessed: null,
      startedAt: new Date(),
      averageProcessingTime: 0,
    };
    this.#totalProcessingTime = 0;
    this.logger.log(`🔄 Metrics reset`);
  }

  setUpdateMetrics() {}

  setstartedMetrics(): void {
    this.#metrics.startedAt = new Date();
  }

  calculateUptime(startedAt: Date): string {
    const diff = Date.now() - startedAt.getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d, ${hours % 24} h, ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours} h, ${minutes % 60} m ${seconds % 60} s`;
    } else if (minutes > 0) {
      return `${minutes} m ${seconds % 60} s`;
    } else {
      return `${seconds} s`;
    }
  }
}
