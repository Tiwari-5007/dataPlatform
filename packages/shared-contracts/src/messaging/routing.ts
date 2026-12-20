export const INGESTION_EXCHANGE = 'data.ingestion.exchange';

export const EXCHANGE_TYPE = 'topic';

export const DOMAINS = {
  ORDERS: 'orders',
  PRODUCTS: 'products',
} as const;

export const ROUTING_KEYS = {
  ORDERS: 'data.orders',
  PRODUCTS: 'data.products',
} as const;

export const QUEUE_NAMES = {
  ORDERS: 'orders.queue',
  PRODUCTS: 'products.queue',
} as const;