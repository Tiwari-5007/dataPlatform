
import {
  ProductRecordSchema,
  ROUTING_KEYS,
  ProductPacketSchema,
  //   OrderRecordSchema,
  //   OrderPacketSchema,
} from '@data-platform/shared-contracts';

import { type XmlFileParser } from './xml-parser.js';
import { type FileIntakeCoordinator } from './file-intake-coordinator.js';
import { transformProducts } from './products-transformer.js';
import { createPackets } from './packetizer.js';
import { type RabbitMQPublisher } from './rabbitmq-publisher.js';
// import { transformOrders } from './orders-transformer.js';

export class ProcessingPipeline {
  constructor(
    private readonly intake: FileIntakeCoordinator,
    private readonly parser: XmlFileParser,
    private readonly publisher: RabbitMQPublisher,
    private readonly packetSize: number,
  ) {}

  async process(filePath: string): Promise<void> {
    const file = await this.intake.claimFile(filePath);

    try {
      const parsedXml = await this.parser.parseFile(
        file.processingPath,
      );

      let packets: unknown[];
      let routingKey: string;

      if (
        typeof parsedXml === 'object' &&
        parsedXml !== null &&
        'products' in parsedXml
      ) {
        const records = transformProducts(parsedXml);

        packets = createPackets({
          domain: 'products',
          recordSchema: ProductRecordSchema,
          fileId: file.fileId,
          records,
          packetSize: this.packetSize,
        });

        routingKey = ROUTING_KEYS.PRODUCTS;

        for (const packet of packets) {
          ProductPacketSchema.parse(packet);
        }
      } 
    //   else if (
    //     typeof parsedXml === 'object' &&
    //     parsedXml !== null &&
    //     'Orders' in parsedXml
    //   ) {
    //     const records = transformOrders(parsedXml);

    //     packets = createPackets({
    //       domain: 'orders',
    //       recordSchema: OrderRecordSchema,
    //       fileId: file.fileId,
    //       records,
    //       packetSize: this.packetSize,
    //     });

    //     routingKey = ROUTING_KEYS.ORDERS;

    //     for (const packet of packets) {
    //       OrderPacketSchema.parse(packet);
    //     }
    //   } 
      else {
        throw new Error('Unsupported XML document domain');
      }

      for (const packet of packets) {
        // console.log('Publishing packet:', packet);
        await this.publisher.publish(routingKey, packet);
      }

      await this.intake.markProcessed(file);
    } catch (error) {
      await this.intake.markFailed(file);
      throw error;
    }
  }
}
