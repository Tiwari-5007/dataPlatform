
import amqp, { type ChannelModel, type ConfirmChannel } from 'amqplib';

import { INGESTION_EXCHANGE, EXCHANGE_TYPE } from '@data-platform/shared-contracts';

export class RabbitMQPublisher {
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;

  async connect(): Promise<void> {
    console.log('Connecting to RabbitMQ...',process.env.RABBITMQ_URL);
    this.connection = await amqp.connect(
      process.env.RABBITMQ_URL ?? 'amqp://localhost:5672',
    );

    this.channel = await this.connection.createConfirmChannel();

    await this.channel.assertExchange(
      INGESTION_EXCHANGE,
      EXCHANGE_TYPE,
      { durable: true },
    );
  }

  async publish(
    routingKey: string,
    packet: unknown,
  ): Promise<void> {
    if (!this.channel) {
      throw new Error('RabbitMQ publisher is not connected');
    }

    const payload = Buffer.from(JSON.stringify(packet));

    this.channel.publish(
      INGESTION_EXCHANGE,
      routingKey,
      payload,
      {
        persistent: true,
        contentType: 'application/json',
        messageId: (packet as { packetId: string }).packetId,
        timestamp: Date.now(),
      },
    );

    await this.channel.waitForConfirms();
  }

  async close(): Promise<void> {
    await this.channel?.close();
    await this.connection?.close();

    this.channel = undefined;
    this.connection = undefined;
  }
}
