
import {
  ProductRecordSchema,
  type ProductRecord,
} from '@data-platform/shared-contracts';

interface XmlMeasurement {
  '#text': unknown;
  '@_unit': unknown;
}

interface XmlPrice {
  '#text': unknown;
  '@_currency': unknown;
}

interface XmlSpecifications {
  weight?: XmlMeasurement;
  capacity?: XmlMeasurement;
  power?: XmlMeasurement;
  maxLoad?: XmlMeasurement;
  color?: unknown;
  connectivity?: unknown;
  bpaFree?: unknown;
}

interface XmlProduct {
  '@_id': unknown;
  '@_sku': unknown;
  name: unknown;
  category: unknown;
  brand: unknown;
  description?: unknown;
  price: XmlPrice;
  stock: unknown;
  available: unknown;
  specifications?: XmlSpecifications;
}

interface XmlProductsDocument {
  products: {
    product: XmlProduct | XmlProduct[];
  };
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Invalid or missing XML field: ${field}`);
  }

  return value.trim();
}

// function requireNumber(value: unknown, field: string): number {
//   console.log(typeof value, value);
//   console.log('Is True or False: ', !Number.isFinite(value));
//   if (
//     typeof value !== 'number' ||
//     !Number.isFinite(value)
//   ) {
//     throw new Error(`Invalid or missing XML field: ${field}`);
//   }

//   return value;
// }

function requireNumber(value: unknown, field: string): number {
  const numberValue =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;

  if (!Number.isFinite(numberValue)) {
    throw new Error(`Invalid or missing XML field: ${field}`);
  }

  return numberValue;
}

function requireBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new Error(`Invalid or missing XML field: ${field}`);
  }

  return value;
}

function transformMeasurement(
  measurement: XmlMeasurement | undefined,
  field: string,
): { value: number; unit: string } | undefined {
  if (measurement === undefined) {
    return undefined;
  }

  return {
    value: requireNumber(measurement['#text'], `${field}.value`),
    unit: requireString(measurement['@_unit'], `${field}.unit`),
  };
}

function transformProduct(product: XmlProduct): ProductRecord {
  // console.log('Transforming product:', product);
  const specifications = product.specifications;

  const transformed = {
    productId: requireString(product['@_id'], 'product.id'),
    sku: requireString(product['@_sku'], 'product.sku'),
    productName: requireString(product.name, 'product.name'),
    category: requireString(product.category, 'product.category'),
    brand: requireString(product.brand, 'product.brand'),

    ...(product.description !== undefined && {
      description: requireString(
        product.description,
        'product.description',
      ),
    }),

    unitPrice: requireNumber(
      product.price?.['#text'],
      'product.price',
    ),

    currency: requireString(
      product.price?.['@_currency'],
      'product.price.currency',
    ),

    stock: requireNumber(product.stock, 'product.stock'),

    available: requireBoolean(
      product.available,
      'product.available',
    ),

    ...(specifications !== undefined && {
      specifications: {
        ...(specifications.weight !== undefined && {
          weight: transformMeasurement(
            specifications.weight,
            'product.specifications.weight',
          ),
        }),
        ...(specifications.capacity !== undefined && {
          capacity: transformMeasurement(
            specifications.capacity,
            'product.specifications.capacity',
          ),
        }),
        ...(specifications.power !== undefined && {
          power: transformMeasurement(
            specifications.power,
            'product.specifications.power',
          ),
        }),
        ...(specifications.maxLoad !== undefined && {
          maxLoad: transformMeasurement(
            specifications.maxLoad,
            'product.specifications.maxLoad',
          ),
        }),
        ...(specifications.color !== undefined && {
          color: requireString(
            specifications.color,
            'product.specifications.color',
          ),
        }),
        ...(specifications.connectivity !== undefined && {
          connectivity: requireString(
            specifications.connectivity,
            'product.specifications.connectivity',
          ),
        }),
        ...(specifications.bpaFree !== undefined && {
          bpaFree: requireBoolean(
            specifications.bpaFree,
            'product.specifications.bpaFree',
          ),
        }),
      },
    }),
  };

  return ProductRecordSchema.parse(transformed);
}

export function transformProducts(
  parsedXml: unknown,
): ProductRecord[] {
  const document = parsedXml as XmlProductsDocument;

  if (
    !document ||
    !document.products ||
    !document.products.product
  ) {
    throw new Error('Invalid Products XML document structure');
  }

  const products = Array.isArray(document.products.product)
    ? document.products.product
    : [document.products.product];

  if (products.length === 0) {
    throw new Error('Products XML must contain at least one product');
  }

  return products.map(transformProduct);
}
