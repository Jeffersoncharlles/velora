import { Injectable, Logger } from '@nestjs/common';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';
import type { PaymentOrderMessage } from '../payment-queue.interface';

@Injectable()
export class PaymentQueueService {
  private readonly logger = new Logger(PaymentQueueService.name);
  #ROUTING_KEY = 'payment.order';
  #EXCHANGE = 'payments';

  constructor(private readonly rabbitMqService: RabbitmqService) {}

  async publishPaymentOrder(message: PaymentOrderMessage): Promise<void> {
    this.logger.log(
      `📨 Publishing payment order for orderId: ${message.orderId}`,
    );

    try {
      //metadata para rastreiamento e auditoria, incluindo informações sobre o serviço, versão e timestamp da publicação
      const enrichmentMessage: PaymentOrderMessage = {
        ...message,
        createdAt: message.createdAt || new Date(),
        metadata: {
          service: 'checkout-service',
          version: '1.0.0',
          timestamp: new Date().toISOString(),
        },
      };

      await this.rabbitMqService.publishMessage(
        this.#EXCHANGE, //para onde enviar a mensagem
        this.#ROUTING_KEY, //como vou rotear a mensagem
        enrichmentMessage, // o que enviar na mensagem
      );

      this.logger.log(
        `✅ Successfully order published:` +
          `oderId: ${message.orderId}` +
          `userId: ${message.userId}` +
          `amount: ${message.amount}`,
      );

      this.logger.debug(
        `Payment order details: ${JSON.stringify(enrichmentMessage)}`,
      );
    } catch (error) {
      this.logger.error(
        `❌ Error publishing payment order for orderId: ${message.orderId}`,
        error,
      );
      throw error;
    }
  }

  #validatePaymentOrder(paymentOrder: PaymentOrderMessage): boolean {
    if (!paymentOrder.orderId) {
      this.logger.error('❌ Validation failed: orderId is missing');
      return false;
    }

    if (!paymentOrder.userId) {
      this.logger.error('❌ Validation failed: userId is missing');
      return false;
    }

    if (paymentOrder.amount || paymentOrder.amount <= 0) {
      this.logger.error('❌ Validation failed: invalid amount');
      return false;
    }

    if (!paymentOrder.items || paymentOrder.items.length === 0) {
      this.logger.error('❌ Validation failed: no items');
      return false;
    }

    return true;
  }

  async publishPaymentOrderSafe(message: PaymentOrderMessage): Promise<void> {
    //valida antes de publicar
    if (!this.#validatePaymentOrder(message)) {
      this.logger.error(
        `❌ Payment order validation: ${JSON.stringify(message)}`,
      );
      return;
    }

    //publicar se valido
    await this.publishPaymentOrder(message);
  }
}
