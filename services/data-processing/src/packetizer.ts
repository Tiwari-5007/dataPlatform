
// import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { createPacketEnvelopeSchema } from '@data-platform/shared-contracts';

interface PacketizerOptions<TDomain extends string, TRecord> {
  domain: TDomain;
  recordSchema: z.ZodType<TRecord>;
  fileId: string;
  records: TRecord[];
  packetSize: number;
}

export function createPackets<TDomain extends string, TRecord>(
  options: PacketizerOptions<TDomain, TRecord>,
) {
  const {
    domain,
    recordSchema,
    fileId,
    records,
    packetSize,
  } = options;

  if (!Number.isInteger(packetSize) || packetSize <= 0) {
    throw new Error('Packet size must be a positive integer');
  }

  if (records.length === 0) {
    throw new Error('Cannot packetize an empty record collection');
  }

  const validatedRecords = z.array(recordSchema).parse(records);

  const totalPackets = Math.ceil(
    validatedRecords.length / packetSize,
  );

  const packetSchema = createPacketEnvelopeSchema(
    domain,
    recordSchema,
  );

  const createdAt = new Date().toISOString();

  return Array.from({ length: totalPackets }, (_, index) => {
    const packetNumber = index + 1;

    const packetRecords = validatedRecords.slice(
      index * packetSize,
      (index + 1) * packetSize,
    );

    return packetSchema.parse({
      packetId: `${fileId}:${packetNumber}`,
      fileId,
      domain,
      schemaVersion: 1,
      packetNumber,
      totalPackets,
      createdAt,
      records: packetRecords,
    });
  });
}
