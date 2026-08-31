import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PaymentQueueService } from '../payment-queue/payment-queue.service';
import type { PaymentOrderMessage } from '../payment-queue.interface';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';
import { MetricsService } from '../metrics/metrics.service';

@Injectable()
export class PaymentConsumerService implements OnModuleInit {
  private readonly logger = new Logger(PaymentConsumerService.name);
  constructor(
    private readonly metricsService: MetricsService,
    private readonly paymentQueueService: PaymentQueueService,
    private readonly rabbitmqService: RabbitmqService,
  ) {}

  async onModuleInit() {
    this.logger.log(`🚀 Starting Payment Consumer Service`);
    this.metricsService.setstartedMetrics();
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
      this.metricsService.updateMetrics(true, startTime);
    } catch (error) {
      this.metricsService.updateMetrics(true, startTime);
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
}
