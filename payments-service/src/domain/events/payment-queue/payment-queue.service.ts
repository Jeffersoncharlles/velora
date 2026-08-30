import { Injectable, Logger } from '@nestjs/common';
import { RabbitmqService } from '../rabbitmq/rabbitmq.service';

@Injectable()
export class PaymentQueueService {
  private readonly logger = new Logger(PaymentQueueService.name);
  #ROUTING_KEY = 'payment.order';
  #EXCHANGE = 'payments';
  #QUEUE_NAME = 'payment_queue';

  constructor(private readonly rabbitmqService: RabbitmqService) {}

  async consumePaymentOrders<TMessage = unknown>(
    callback: (msg: TMessage) => void,
  ) {
    this.logger.log(`📡 Setting up payment orders consumer`);

    await this.rabbitmqService.subcribeToQueue(
      this.#QUEUE_NAME,
      this.#EXCHANGE,
      this.#ROUTING_KEY,
      callback,
    );

    this.logger.log(`✅ Payment orders consumer is ready`);
  }
}
