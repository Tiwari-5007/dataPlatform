import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
}));

vi.mock('amqplib', () => ({
  default: {
    connect: mocks.connect,
  },
}));

import { RabbitMQPublisher } from '../src/rabbitmq-publisher.js';

describe('RabbitMQPublisher', () => {
  const channel = {
    assertExchange: vi.fn(),
    publish: vi.fn(),
    waitForConfirms: vi.fn(),
    close: vi.fn(),
  };
  const connection = {
    createConfirmChannel: vi.fn(),
    close: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RABBITMQ_URL = 'amqp://rabbitmq:5672';
    connection.createConfirmChannel.mockResolvedValue(channel);
    channel.assertExchange.mockResolvedValue(undefined);
    channel.waitForConfirms.mockResolvedValue(undefined);
    channel.close.mockResolvedValue(undefined);
    connection.close.mockResolvedValue(undefined);
    mocks.connect.mockResolvedValue(connection);
  });

  it('connects with the configured URL and asserts the exchange', async () => {
    const publisher = new RabbitMQPublisher();

    await publisher.connect();

    expect(mocks.connect).toHaveBeenCalledWith('amqp://rabbitmq:5672');
    expect(connection.createConfirmChannel).toHaveBeenCalledOnce();
    expect(channel.assertExchange).toHaveBeenCalledWith(
      'data.ingestion.exchange',
      'topic',
      { durable: true },
    );
  });

  it('uses the default URL when no URL is configured', async () => {
    delete process.env.RABBITMQ_URL;
    const publisher = new RabbitMQPublisher();

    await publisher.connect();

    expect(mocks.connect).toHaveBeenCalledWith('amqp://localhost:5672');
  });

  it('rejects publish before connecting', async () => {
    const publisher = new RabbitMQPublisher();

    await expect(publisher.publish('data.products', {})).rejects.toThrow(
      'RabbitMQ publisher is not connected',
    );
  });

  it('publishes a persistent JSON packet and waits for confirms', async () => {
    const publisher = new RabbitMQPublisher();
    await publisher.connect();
    const packet = { packetId: 'file-1:1', value: 42 };

    await publisher.publish('data.products', packet);

    expect(channel.publish).toHaveBeenCalledWith(
      'data.ingestion.exchange',
      'data.products',
      Buffer.from(JSON.stringify(packet)),
      expect.objectContaining({
        persistent: true,
        contentType: 'application/json',
        messageId: 'file-1:1',
        timestamp: expect.any(Number),
      }),
    );
    expect(channel.waitForConfirms).toHaveBeenCalledOnce();
  });

  it('closes channel and connection and resets them', async () => {
    const publisher = new RabbitMQPublisher();
    await publisher.connect();

    await publisher.close();

    expect(channel.close).toHaveBeenCalledOnce();
    expect(connection.close).toHaveBeenCalledOnce();
    await expect(publisher.publish('data.products', {})).rejects.toThrow(
      'RabbitMQ publisher is not connected',
    );
  });

  it('can close before connecting', async () => {
    const publisher = new RabbitMQPublisher();

    await expect(publisher.close()).resolves.toBeUndefined();
  });
});
