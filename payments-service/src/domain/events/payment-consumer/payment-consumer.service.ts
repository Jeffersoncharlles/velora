import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PaymentQueueService } from '../payment-queue/payment-queue.service';
import type { PaymentOrderMessage } from '../payment-queue.interface';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';
import type { ConsumerMetrics } from './payment-consumer.interface';

@Injectable()
export class PaymentConsumerService implements OnModuleInit {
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

  private readonly logger = new Logger(PaymentConsumerService.name);
  constructor(
    private readonly paymentQueueService: PaymentQueueService,
    private readonly rabbitmqService: RabbitmqService,
  ) {}

  async onModuleInit() {
    this.logger.log(`🚀 Starting Payment Consumer Service`);
    this.#metrics.startedAt = new Date();
    await this.#startConsuming();
  }

  async #startConsuming() {
    try {
      this.logger.log(`👂 Starting to consume payment orders from queue`);
      const isConnected = await this.rabbitmqService.waitForConnection();
      if (!isConnected) {
        this.logger.error(
          '❌ Failed to establish connection to RabbitMQ after multiple attempts',
        );
        return;
      }

      //registrar callback para o processar cada mensagem recebida da fila de pagamentos
      // O bind(this) é necessário para garantir que o contexto do 'this'
      // dentro do método processPaymentOrder seja o mesmo da instância da classe PaymentConsumerService.
      await this.paymentQueueService.consumePaymentOrders(
        this.#processPaymentOrder.bind(this),
      );

      this.logger.log(`✅ Payment Consumer Service started successfully`);
    } catch (error) {
      this.logger.error('❌ Error starting payment consuming:', error);
    }
  }

  #processPaymentOrder(msg: PaymentOrderMessage): void {
    const startTime = Date.now();
    try {
      // Log inicial com informacoes da mensagem
      this.logger.log(
        `📝 Processing payment order:` +
          `orderId=${msg.orderId}` +
          `userId=${msg.userId}` +
          `amount=${msg.amount}`,
      );

      //validar mensagem antes de processar
      if (!this.#validateMessage(msg)) {
        this.logger.error(`❌ Invalid payment message received`);
        // Rejeitamos a mensagem para nao ficar reprocessando
        throw new Error('Invalid payment message');
        //necessario se nao tiver o erro ela nao reprocessa a mensagem, mas se tiver o erro ela repassa para o DLQ
      }

      // TODO: Processar pagamento chamando o gateway de pagamento externo
      this.logger.log(`💳 Payment order received and validated`);
      this.#updateMetrics(true, startTime);
    } catch (error) {
      this.#updateMetrics(false, startTime);
      this.logger.error('❌ Error processing payment order:', error);

      //IMPORTANTE: Relancamos o erro para que o RabbitMQ fazer NACK
      throw error;
    }
  }

  #validateMessage(msg: PaymentOrderMessage): boolean {
    if (!msg.orderId) {
      this.logger.error('Missing orderId in payment message');
      return false;
    }

    if (!msg.userId) {
      this.logger.error('Missing userId in payment message');
      return false;
    }

    if (!msg.amount || msg.amount <= 0) {
      this.logger.error('Invalid amount in payment message');
      return false;
    }

    if (!msg.paymentMethod) {
      this.logger.error('Missing paymentMethod in payment message');
      return false;
    }

    // Validação dos itens
    if (!msg.items || msg.items.length === 0) {
      this.logger.error('No items in payment message');
      return false;
    }

    // Todas validações passaram
    return true;
  }

  #updateMetrics(success: boolean, processingTime: number): void {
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
}
