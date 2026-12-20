import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  createPacketEnvelopeSchema,
  DOMAINS,
  EXCHANGE_TYPE,
  INGESTION_EXCHANGE,
  ProductPacketSchema,
  ProductRecordSchema,
  QUEUE_NAMES,
  ROUTING_KEYS,
} from '../src/index.js';

describe('shared contracts', () => {
  it('exports routing constants', () => {
    expect(INGESTION_EXCHANGE).toBe('data.ingestion.exchange');
    expect(EXCHANGE_TYPE).toBe('topic');
    expect(DOMAINS).toEqual({
      ORDERS: 'orders',
      PRODUCTS: 'products',
    });
    expect(ROUTING_KEYS).toEqual({
      ORDERS: 'data.orders',
      PRODUCTS: 'data.products',
    });
    expect(QUEUE_NAMES).toEqual({
      ORDERS: 'orders.queue',
      PRODUCTS: 'products.queue',
    });
  });

  it('validates a complete product record', () => {
    expect(ProductRecordSchema.parse({
      productId: 'product-1',
      sku: 'SKU-1',
      productName: 'Product',
      category: 'Category',
      brand: 'Brand',
      unitPrice: 10,
      currency: 'USD',
      stock: 3,
      available: true,
      specifications: {
        weight: { value: 2, unit: 'kg' },
      },
    })).toMatchObject({
      productId: 'product-1',
      specifications: {
        weight: { value: 2, unit: 'kg' },
      },
    });
  });

  it('rejects invalid or extra product fields', () => {
    const base = {
      productId: 'product-1',
      sku: 'SKU-1',
      productName: 'Product',
      category: 'Category',
      brand: 'Brand',
      unitPrice: 10,
      currency: 'USD',
      stock: 3,
      available: true,
    };

    expect(() => ProductRecordSchema.parse({
      ...base,
      currency: 'usd',
    })).toThrow();
    expect(() => ProductRecordSchema.parse({
      ...base,
      unitPrice: Number.POSITIVE_INFINITY,
    })).toThrow();
    expect(() => ProductRecordSchema.parse({
      ...base,
      stock: 1.5,
    })).toThrow();
    expect(() => ProductRecordSchema.parse({
      ...base,
      extra: true,
    })).toThrow();
    expect(() => ProductRecordSchema.parse({
      ...base,
      specifications: {
        weight: { value: -1, unit: 'kg' },
      },
    })).toThrow();
  });

  it('validates product packet envelopes', () => {
    const packet = {
      packetId: 'file-1:1',
      fileId: 'file-1',
      domain: 'products',
      schemaVersion: 1,
      packetNumber: 1,
      totalPackets: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      records: [{
        productId: 'product-1',
        sku: 'SKU-1',
        productName: 'Product',
        category: 'Category',
        brand: 'Brand',
        unitPrice: 10,
        currency: 'USD',
        stock: 3,
        available: true,
      }],
    };

    expect(ProductPacketSchema.parse(packet)).toEqual(packet);
  });

  it('rejects packet numbers greater than total packets', () => {
    const schema = createPacketEnvelopeSchema(
      'test',
      z.object({ id: z.string() }),
    );

    expect(() => schema.parse({
      packetId: 'file-1:2',
      fileId: 'file-1',
      domain: 'test',
      schemaVersion: 1,
      packetNumber: 2,
      totalPackets: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      records: [{ id: 'one' }],
    })).toThrow('packetNumber cannot exceed totalPackets');
  });

  it('rejects malformed packet envelopes', () => {
    const schema = createPacketEnvelopeSchema(
      'test',
      z.object({ id: z.string() }),
    );
    const packet = {
      packetId: '',
      fileId: '',
      domain: 'other',
      schemaVersion: 2,
      packetNumber: 0,
      totalPackets: 0,
      createdAt: 'not-a-date',
      records: [],
      extra: true,
    };

    expect(() => schema.parse(packet)).toThrow();
  });
});
