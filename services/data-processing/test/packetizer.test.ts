import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { createPackets } from '../src/packetizer.js';

describe('createPackets', () => {
  const recordSchema = z.object({
    id: z.string().min(1),
  });

  it('creates packet envelopes in the requested chunk size', () => {
    const packets = createPackets({
      domain: 'test',
      recordSchema,
      fileId: 'file-1',
      records: [{ id: 'one' }, { id: 'two' }, { id: 'three' }],
      packetSize: 2,
    });

    expect(packets).toHaveLength(2);
    expect(packets[0]).toMatchObject({
      packetId: 'file-1:1',
      fileId: 'file-1',
      domain: 'test',
      schemaVersion: 1,
      packetNumber: 1,
      totalPackets: 2,
      records: [{ id: 'one' }, { id: 'two' }],
    });
    expect(packets[1]).toMatchObject({
      packetId: 'file-1:2',
      packetNumber: 2,
      totalPackets: 2,
      records: [{ id: 'three' }],
    });
    expect(packets[0]?.createdAt).toBe(packets[1]?.createdAt);
  });

  it.each([0, -1, 1.5, Number.NaN])(
    'rejects invalid packet size %s',
    (packetSize) => {
      expect(() => createPackets({
        domain: 'test',
        recordSchema,
        fileId: 'file-1',
        records: [{ id: 'one' }],
        packetSize,
      })).toThrow('Packet size must be a positive integer');
    },
  );

  it('rejects an empty record collection', () => {
    expect(() => createPackets({
      domain: 'test',
      recordSchema,
      fileId: 'file-1',
      records: [],
      packetSize: 1,
    })).toThrow('Cannot packetize an empty record collection');
  });

  it('rejects records that do not match the record schema', () => {
    expect(() => createPackets({
      domain: 'test',
      recordSchema,
      fileId: 'file-1',
      records: [{ id: '' }],
      packetSize: 1,
    })).toThrow();
  });
});
