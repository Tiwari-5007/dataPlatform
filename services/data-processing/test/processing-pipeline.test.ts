import { describe, expect, it, vi } from 'vitest';

import { ProcessingPipeline } from '../src/processing-pipeline.js';

function validProduct() {
  return {
    '@_id': 'product-1',
    '@_sku': 'SKU-1',
    name: 'Product',
    category: 'Category',
    brand: 'Brand',
    price: { '#text': 12.5, '@_currency': 'USD' },
    stock: 5,
    available: true,
  };
}

function createPipeline() {
  const file = {
    fileId: 'file-1',
    originalFileName: 'products.xml',
    processingPath: '/processing/products.xml',
  };
  const intake = {
    claimFile: vi.fn().mockResolvedValue(file),
    markProcessed: vi.fn().mockResolvedValue(undefined),
    markFailed: vi.fn().mockResolvedValue(undefined),
  };
  const parser = {
    parseFile: vi.fn().mockResolvedValue({
      products: { product: validProduct() },
    }),
  };
  const publisher = {
    publish: vi.fn().mockResolvedValue(undefined),
  };
  const pipeline = new ProcessingPipeline(
    intake as never,
    parser as never,
    publisher as never,
    1,
  );

  return { pipeline, intake, parser, publisher, file };
}

describe('ProcessingPipeline', () => {
  it('publishes product packets and marks the file processed', async () => {
    const { pipeline, intake, publisher, file } = createPipeline();

    await pipeline.process('/uploads/products.xml');

    expect(intake.claimFile).toHaveBeenCalledWith('/uploads/products.xml');
    expect(publisher.publish).toHaveBeenCalledTimes(1);
    expect(publisher.publish).toHaveBeenCalledWith(
      'data.products',
      expect.objectContaining({
        packetId: 'file-1:1',
        domain: 'products',
        records: [expect.objectContaining({ productId: 'product-1' })],
      }),
    );
    expect(intake.markProcessed).toHaveBeenCalledWith(file);
    expect(intake.markFailed).not.toHaveBeenCalled();
  });

  it.each([
    null,
    'products',
    {},
    { orders: {} },
  ])('marks unsupported XML documents failed %#', async (parsedXml) => {
    const { pipeline, intake, parser } = createPipeline();
    parser.parseFile.mockResolvedValue(parsedXml);

    await expect(pipeline.process('/uploads/unsupported.xml')).rejects.toThrow(
      'Unsupported XML document domain',
    );

    expect(intake.markFailed).toHaveBeenCalledWith(
      expect.objectContaining({ fileId: 'file-1' }),
    );
    expect(intake.markProcessed).not.toHaveBeenCalled();
  });

  it('marks the file failed when publishing fails', async () => {
    const { pipeline, intake, publisher } = createPipeline();
    publisher.publish.mockRejectedValue(new Error('publish failed'));

    await expect(pipeline.process('/uploads/products.xml')).rejects.toThrow(
      'publish failed',
    );

    expect(intake.markFailed).toHaveBeenCalledWith(
      expect.objectContaining({ fileId: 'file-1' }),
    );
  });
});
