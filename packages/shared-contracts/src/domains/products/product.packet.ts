import { type z } from 'zod';
import { createPacketEnvelopeSchema } from '../../common/packet-envelope.js';
import { ProductRecordSchema } from './product.schema.js';

export const ProductPacketSchema =
  createPacketEnvelopeSchema('products', ProductRecordSchema);

export type ProductPacket = z.infer<typeof ProductPacketSchema>;