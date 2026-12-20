
import { z } from 'zod';

export function createPacketEnvelopeSchema<
  TDomain extends string,
  TRecordSchema extends z.ZodType,
>(
  domain: TDomain,
  recordSchema: TRecordSchema,
) {
  return z
    .object({
      packetId: z.string().min(1),
      fileId: z.string().min(1),
      domain: z.literal(domain),
      schemaVersion: z.literal(1),
      packetNumber: z.number().int().positive(),
      totalPackets: z.number().int().positive(),
      createdAt: z.string().datetime(),
      records: z.array(recordSchema).min(1),
    })
    .strict()
    .superRefine((packet, context) => {
      if (packet.packetNumber > packet.totalPackets) {
        context.addIssue({
          code: 'custom',
          message: 'packetNumber cannot exceed totalPackets',
          path: ['packetNumber'],
        });
      }
    });
}
