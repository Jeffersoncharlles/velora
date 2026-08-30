import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as rabbitmq from 'amqplib';

@Injectable()
export class RabbitmqService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitmqService.name);
  #connection: rabbitmq.ChannelModel | null = null;
  #channel: rabbitmq.Channel | null = null;
  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    // lifeclye hook to initialize the RabbitMQ connection and set up any necessary configurations or consumers.
    await this.#connect();
  }
  async onModuleDestroy() {
    // lifeclye hook to destroy the RabbitMQ connection and set up any necessary configurations or consumers.
    await this.#disconnect();
  }

  async #connect() {
    try {
      const rabbitmqUrl = this.configService.get<string>(
        'RABBITMQ_URL',
        'amqp://admin:admin@localhost:5672', //default value if not set in environment variables
      );
      this.#connection = await rabbitmq.connect(rabbitmqUrl);
      this.#channel = await this.#connection.createChannel();

      this.logger.log('✅ Connected to RabbitMQ successfully');

      // event listeners para monitorar o estado da conexão e do canal,
      // registrando mensagens de log apropriadas para erros e fechamento.
      this.#channel.on('error', (err) => {
        this.logger.error('❌ RabbitMQ channel error', err);
      });

      this.#channel.on('close', () => {
        this.logger.warn('⚠️ RabbitMQ channel closed');
      });

      this.#connection.on('blocked', (reason) => {
        this.logger.error('⚠️  RabbitMQ connection blocked', reason);
      });

      this.#connection.on('unblocked', () => {
        this.logger.log('✅ RabbitMQ connection unblocked');
      });
    } catch (error) {
      this.logger.error(
        '⚠️ Failed to connect to RabbitMQ, continuing without message queue:',
        error,
      );
    }
  }

  async #disconnect() {
    try {
      //fechar canal primeiro
      if (this.#channel) {
        await this.#channel.close();
        this.logger.log('✅ RabbitMQ channel closed successfully');
      }
      //Depois fechar a conexão
      if (this.#connection) {
        await this.#connection.close();
        this.logger.log('✅ RabbitMQ connection closed successfully');
      }
      this.#channel = null;
      this.#connection = null;
    } catch (error) {
      this.logger.error('❌ Failed to disconnect from RabbitMQ:', error);
    }
  }

  async waitForConnection(maxAttempts = 5, delayMs = 500): Promise<boolean> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (this.#channel) {
        return true;
      }
      this.logger.warn(
        `⏳Waiting for RabbitMQ connection... (Attempt ${attempt}/${maxAttempts})`,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    this.logger.error(
      `❌ RabbitMQ connection could not be established after ${maxAttempts} attempts.`,
    );
    return false;
  }

  getChannel(): rabbitmq.Channel | null {
    return this.#channel;
  }

  getConnection(): rabbitmq.ChannelModel | null {
    return this.#connection;
  }

  async publishMessage<T>(
    exchange: string,
    routingKey: string,
    message: T = undefined as unknown as T,
  ): Promise<void> {
    try {
      if (!this.#channel) {
        this.logger.error('❌ RabbitMQ channel is not initialized');
        return;
      }

      //topic permite que as mensagens sejam roteadas para filas com base em padrões de chave de roteamento,
      // durable garante que a troca sobreviva a reinicializações do servidor RabbitMQ, mantendo as mensagens persistentes.
      await this.#channel.assertExchange(exchange, 'topic', { durable: true });

      const messageBuffer = Buffer.from(JSON.stringify(message)); // converter para binario para envio

      const published = this.#channel.publish(
        exchange,
        routingKey,
        messageBuffer,
        {
          persistent: true, //sobrevive ao restart do RabbitMQ, garantindo que a mensagem não seja perdida em caso de falha do servidor.
          timestamp: Date.now(), //permitindo rastrear quando a mensagem foi publicada.
          contentType: 'application/json',
        },
      );

      if (!published) {
        this.logger.warn(
          '⚠️ Message was not published to the queue, the buffer might be full',
        );
        throw new Error(
          'Message was not published to the queue, the buffer might be full',
        );
      }

      this.logger.log(`✅ Message published to "${exchange}:${routingKey}"`);
      this.logger.debug(`Message content: ${JSON.stringify(message)}`);
    } catch (error) {
      this.logger.error('❌ Failed to publish message to queue:', error);
    }
  }

  async subcribeToQueue<TMessage = unknown>(
    queueName: string,
    exchange: string,
    routingKey: string,
    callback: (message: TMessage) => void,
    options: {
      maxRetries: number; //Maximo de tentativas (padrão 3)
      retryDelayMs: number; //Delay entre tentativas (padrão 30000ms) 30 segundos
    } = {
      maxRetries: 3,
      retryDelayMs: 30000,
    },
  ): Promise<void> {
    try {
      if (!this.#channel) {
        this.logger.error('❌ RabbitMQ channel is not initialized');
        return;
      }

      // criando a troca principal com o tipo 'topic' e durável, garantindo que sobreviva a reinicializações do servidor RabbitMQ.
      await this.#channel.assertExchange(exchange, 'topic', { durable: true });

      // criando a troca de retry e a fila de retry
      const retryExchange = await this.#retryExchange(exchange);

      // criando a troca de dead letter e a fila de dead letter
      const dlxExchange = await this.#dlxExchange(exchange);

      // criando a fila de dead letter e vinculando-a à troca de dead letter
      const dlqName = await this.#dlqName(queueName);

      // criando a chave de roteamento para a fila de dead letter
      const routingKeyDlq = `${routingKey}.dlq`;

      // vinculando a fila à troca de dead letter
      await this.#channel.bindQueue(dlqName, dlxExchange, routingKeyDlq);

      // criando a fila de retry e vinculando-a à troca de retry
      const retryQueueName = await this.#retryQueue(
        queueName,
        exchange,
        routingKey,
        options.retryDelayMs,
      );

      const routingKeyRetry = `${routingKey}.retry`;

      //vinculando a fila de retry à troca de retry com a chave de roteamento especificada
      await this.#channel.bindQueue(
        retryQueueName,
        retryExchange,
        routingKeyRetry,
      );

      // criando a fila principal com as configurações de dead letter
      const queue = await this.#channel.assertQueue(queueName, {
        durable: true,
        arguments: {
          'x-message-ttl': 86400000, // 24 horas
          'x-max-length': 10000, // Limite de 10k mensagens na fila
          'x-dead-letter-exchange': retryExchange, // mandar para a fila de retry
          'x-dead-letter-routing-key': routingKeyRetry, // mandar para a fila de retry com a chave de roteamento especificada
        },
      });

      // garantir que a fila está vinculada à troca com a chave de roteamento especificada
      await this.#channel.bindQueue(queue.queue, exchange, routingKey);

      //garante que o consumidor receba apenas uma mensagem por vez, evitando sobrecarga.
      await this.#channel.prefetch(1);
     
      await this.#channel.consume(queueName, async (msg) => {
        //verifica se a mensagem recebida não é nula antes de processá-la
        if (msg) {
          try {
            const message: TMessage = JSON.parse(msg.content.toString());
            this.logger.log(`📨 Received message from queue: "${queueName}"`);
            this.logger.debug(`Message content: ${JSON.stringify(message)}`);

            const retryCount = this.#getRetryCount(msg);
            this.logger.warn(
              `📨 Message reiceived (attempt ${retryCount + 1}/${options.maxRetries + 1})`,
            );

            await callback(message);

            //peguei a msg e confirmei que foi processada com sucesso, removendo-a da fila.
            this.#channel?.ack(msg); 
            this.logger.log(
              `✅ Message processed successfully from queue:"${queueName}"`,
            );
          } catch (error) {
            const retryCount = this.#getRetryCount(msg);

            if (retryCount < options.maxRetries) {
              this.logger.warn(
                `⚠️ Processing failed,(attempt ${retryCount + 1}/${
                  options.maxRetries + 1
                })` + ` Retrying in ${options.retryDelayMs / 1000}s...`,
              );
              //rejeita a mensagem e envia para a fila de retry
              this.#channel?.nack(msg, false, false); 
            } else {

              this.logger.error(
                `💀 Max retries (${options.maxRetries}) execeeded. Sending to DLQ.`,
              );
              // Publicar diretamente na DLQ (bypass da retry queue)
              this.#channel?.publish(dlxExchange, routingKeyDlq, msg.content, {
                persistent: true,
                headers: msg.properties.headers, //mantendo os headers originais da mensagem, incluindo informações de retry e dead letter.
              });
              // remove da fila principal
              this.#channel?.ack(msg);
            }
          }
        }
      });

      this.logger.log(
        `✅ Subscribed to queue "${queueName}" with exchange "${exchange}" and routing key "${routingKey}"`,
      );
    } catch (error) {
      this.logger.error('❌ Failed to subscribe to queue:', error);
    }
  }

  async #dlxExchange(exchange: string): Promise<string> {
    const dlxExchange = `${exchange}.dlx`; //criando a troca de dead letter
    if (!this.#channel) {
      this.logger.error('❌ RabbitMQ channel is not initialized');
      return dlxExchange;
    }
    await this.#channel.assertExchange(dlxExchange, 'topic', {
      durable: true,
    }); //criando a troca de dead letter
    return dlxExchange;
  }

  async #dlqName(queueName: string): Promise<string> {
    const dlqName = `${queueName}.dlq`;
    if (!this.#channel) {
      this.logger.error('❌ RabbitMQ channel is not initialized');
      return dlqName;
    }
    await this.#channel.assertQueue(dlqName, {
      durable: true,
      arguments: {
        'x-message-ttl': 604800000, // 7 dias
      },
    }); //criando a fila
    return dlqName;
  }

  async #retryExchange(exchange: string) {
    const retryExchange = `${exchange}.retry.dlx`; //criando a troca de retry
    if (!this.#channel) {
      this.logger.error('❌ RabbitMQ channel is not initialized');
      return retryExchange;
    }
    await this.#channel.assertExchange(retryExchange, 'topic', {
      durable: true,
    }); //criando a troca de retry
    return retryExchange;
  }

  async #retryQueue(
    queueName: string,
    exchange: string,
    routingKey: string,
    retryDelayMs: number = 30000,
  ): Promise<string> {
    const retryQueueName = `${queueName}.retry`;
    if (!this.#channel) {
      this.logger.error('❌ RabbitMQ channel is not initialized');
      return retryQueueName;
    }
    await this.#channel.assertQueue(retryQueueName, {
      durable: true,
      arguments: {
        'x-message-ttl': retryDelayMs, // tempo de vida da mensagem antes do retry
        'x-dead-letter-exchange': exchange, // especificando a troca de dead letter
        'x-dead-letter-routing-key': routingKey, // especificando a chave de roteamento para a troca de dead letter
      },
    }); //criando a fila de retry
    return retryQueueName;
  }

  #getRetryCount(msg: rabbitmq.ConsumeMessage): number {
    /**
     * Extrai o numero de retries do  header x-death da mensagem consumida.
     * O RabbitMQ adiciona esse header automaticamente quando uma mensagem é rejeitada e enviada para a fila de dead letter.
     * @returns The retry count.
     */
    const xDeathHeader = msg.properties.headers?.['x-death'] as
      Array<{ count: number; queue: string }> | undefined;

    if (!xDeathHeader || xDeathHeader.length === 0) {
      return 0;
    }

    return xDeathHeader
      .filter((death) => !death.queue.endsWith('.retry'))
      .reduce((acc, death) => acc + (death.count || 0), 0);
  }
}
// essa conexao e literamente conexao tcp,
//  entao se o rabbitmq estiver rodando em outro container,
// vc precisa expor a porta 5672 do container do rabbitmq para o host,
// e depois acessar o rabbitmq pelo ip do host ou pelo nome do container, dependendo da sua rede.

// o channel é o que vc vai usar para publicar e consumir mensagens,
//  e vc pode ter multiplos channels na mesma conexao,
//  mas cada channel é independente, entao se um channel der erro,
//  os outros channels continuam funcionando normalmente.
