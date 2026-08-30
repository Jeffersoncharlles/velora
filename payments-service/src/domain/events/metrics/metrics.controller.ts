import { Controller, Get, Logger, Post } from '@nestjs/common';
// import  { MetricsService } from './metrics.service';
import { PaymentConsumerService } from '../payment-consumer/payment-consumer.service';
import type {
  ConsumerMetrics,
  GetHealthResponse,
  MetricsSummary,
} from './metrics.interface';

@Controller('metrics')
export class MetricsController {
  private readonly logger = new Logger(MetricsController.name);
  constructor(private readonly metricsService: PaymentConsumerService) {}

  @Get()
  getMetrics(): ConsumerMetrics & {
    successRate: string;
    uptime: string;
    status: string;
  } {
    // Retorna as métricas do consumidor de pagamentos
    const metrics = this.metricsService.getMetrics();

    const uptime = this.calculateUptime(metrics.startedAt);

    const successRate =
      metrics.totalProcessed > 0
        ? ((metrics.totalSuccess / metrics.totalProcessed) * 100).toFixed(2) +
          '%'
        : '0%';
    return {
      ...metrics,
      successRate: successRate,
      uptime: uptime,
      status: 'active',
    };
  }

  @Post('reset')
  resetMetrics() {
    this.metricsService.resetMetrics();
    this.logger.warn('⚠️ Metrics were reset by API call');

    return {
      success: true,
      message: 'Metrics reset successfully',
    };
  }

  @Get('health')
  getHealth(): GetHealthResponse {
    const metrics = this.metricsService.getMetrics();

    // Verifica se está processando (ativo nos últimos 5 min)
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    const isProcessing =
      !metrics.lastProcessed ||
      metrics.lastProcessed.getTime() > fiveMinutesAgo;

    // Verifica taxa de sucesso (>= 90%)

    const successRate =
      metrics.totalProcessed > 0
        ? (metrics.totalSuccess / metrics.totalProcessed) * 100
        : 100;
    const hasGoodSuccessRate = successRate >= 90;

    // Verifica se não há muitas falhas consecutivas
    const hasLowFailures = metrics.totalFailed < 100;

    // Determina status
    let status: 'healthy' | 'unhealthy' | 'degraded' = 'healthy';
    let message = 'Consumer is operating normally';

    if (!isProcessing && metrics.totalProcessed > 0) {
      status = 'unhealthy';
      message = 'Consumer has not processed messages in the last 5 minutes';
    } else if (!hasGoodSuccessRate) {
      status = 'degraded';
      message = `Success rate is below 90% (${successRate.toFixed(2)}%)`;
    } else if (!hasLowFailures) {
      status = 'degraded';
      message = 'High number of failed messages';
    }

    return {
      status,
      checks: { isProcessing, hasGoodSuccessRate, hasLowFailures },
      message,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('summary')
  getSummary(): MetricsSummary {
    const metrics = this.metricsService.getMetrics();

    return {
      processed: metrics.totalProcessed,
      success: metrics.totalSuccess,
      failed: metrics.totalFailed,
      rate:
        metrics.totalProcessed > 0
          ? ((metrics.totalSuccess / metrics.totalProcessed) * 100).toFixed(1) +
            '%'
          : '0%',
      avgTime: `${metrics.averageProcessingTime}ms`,
    };
  }

  private calculateUptime(startedAt: Date): string {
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
