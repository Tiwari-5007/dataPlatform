import { describe, expect, it } from 'vitest';

import { transformProducts } from '../src/products-transformer.js';

function product(overrides: Record<string, unknown> = {}) {
  return {
    '@_id': 'product-1',
    '@_sku': 'SKU-1',
    name: 'Product',
    category: 'Category',
    brand: 'Brand',
    price: { '#text': '12.5', '@_currency': 'USD' },
    stock: '5',
    available: true,
    ...overrides,
  };
}

describe('transformProducts', () => {
  it('transforms a single product with optional fields and measurements', () => {
    const result = transformProducts({
      products: {
        product: product({
          description: 'Description',
          specifications: {
            weight: { '#text': 2, '@_unit': 'kg' },
            capacity: { '#text': '10', '@_unit': 'L' },
            power: { '#text': 15, '@_unit': 'W' },
            maxLoad: { '#text': '20', '@_unit': 'kg' },
            color: 'Blue',
            connectivity: 'Wi-Fi',
            bpaFree: true,
          },
        }),
      },
    });

    expect(result).toEqual([{
      productId: 'product-1',
      sku: 'SKU-1',
      productName: 'Product',
      category: 'Category',
      brand: 'Brand',
      description: 'Description',
      unitPrice: 12.5,
      currency: 'USD',
      stock: 5,
      available: true,
      specifications: {
        weight: { value: 2, unit: 'kg' },
        capacity: { value: 10, unit: 'L' },
        power: { value: 15, unit: 'W' },
        maxLoad: { value: 20, unit: 'kg' },
        color: 'Blue',
        connectivity: 'Wi-Fi',
        bpaFree: true,
      },
    }]);
  });

  it('transforms multiple products and omits optional fields', () => {
    const result = transformProducts({
      products: {
        product: [product(), product({ '@_id': 'product-2' })],
      },
    });

    expect(result).toHaveLength(2);
    expect(result[0]).not.toHaveProperty('description');
    expect(result[0]).not.toHaveProperty('specifications');
  });

  it.each([
    undefined,
    null,
    {},
    { products: {} },
    { products: { product: undefined } },
  ])('rejects invalid document structure %#', (document) => {
    expect(() => transformProducts(document)).toThrow(
      'Invalid Products XML document structure',
    );
  });

  it('rejects an empty product array', () => {
    expect(() => transformProducts({
      products: { product: [] },
    })).toThrow('Products XML must contain at least one product');
  });

  it.each([
    ['id', { '@_id': '' }],
    ['sku', { '@_sku': '   ' }],
    ['name', { name: 123 }],
    ['category', { category: '' }],
    ['brand', { brand: null }],
    ['description', { description: '' }],
    ['price', { price: { '#text': 'not-a-number', '@_currency': 'USD' } }],
    ['currency', { price: { '#text': 12, '@_currency': 'US' } }],
    ['stock', { stock: 'Infinity' }],
    ['available', { available: 'true' }],
    ['weight value', {
      specifications: {
        weight: { '#text': 'bad', '@_unit': 'kg' },
      },
    }],
    ['weight unit', {
      specifications: {
        weight: { '#text': 1, '@_unit': '' },
      },
    }],
    ['color', { specifications: { color: '' } }],
    ['connectivity', { specifications: { connectivity: 12 } }],
    ['bpaFree', { specifications: { bpaFree: 'true' } }],
  ])('rejects invalid %s', (_field, overrides) => {
    expect(() => transformProducts({
      products: { product: product(overrides) },
    })).toThrow();
  });
});
