
import { z } from 'zod';

const MeasurementSchema = z.object({
  value: z.number().finite().nonnegative(),
  unit: z.string().min(1),
}).strict();

export const ProductSpecificationsSchema = z.object({
  weight: MeasurementSchema.optional(),
  capacity: MeasurementSchema.optional(),
  power: MeasurementSchema.optional(),
  maxLoad: MeasurementSchema.optional(),
  color: z.string().min(1).optional(),
  connectivity: z.string().min(1).optional(),
  bpaFree: z.boolean().optional(),
}).strict();

export const ProductRecordSchema = z.object({
  productId: z.string().min(1),
  sku: z.string().min(1),
  productName: z.string().min(1),
  category: z.string().min(1),
  brand: z.string().min(1),
  description: z.string().optional(),
  unitPrice: z.number().finite().nonnegative(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  stock: z.number().int().nonnegative(),
  available: z.boolean(),
  specifications: ProductSpecificationsSchema.optional(),
}).strict();

export type ProductRecord = z.infer<typeof ProductRecordSchema>;
