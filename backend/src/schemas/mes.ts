import { z } from 'zod';

export const createLotSchema = z.object({
  lotNo: z.string().min(1, 'Lot 编号不能为空').max(40),
  productCode: z.string().min(1, '产品代码不能为空').max(40),
  productName: z.string().min(1, '产品名称不能为空').max(100),
  waferCount: z.number().int().min(1).max(100).optional(),
  priority: z.number().int().min(1).max(5).optional(),
  operator: z.string().optional(),
});

const recipeParamSchema = z.object({
  name: z.string().min(1),
  value: z.union([z.string(), z.number()]).transform((v) => String(v)),
});

export const reportSchema = z.object({
  stepCode: z.string().optional(),
  operator: z.string().optional(),
  equipmentCode: z.string().optional(),
  quantity: z.number().int().min(0).optional(),
  goodQty: z.number().int().min(0).optional(),
  comment: z.string().optional(),
  recipeId: z.string().optional(),
  recipeParams: z.array(recipeParamSchema).optional(),
});

export const holdSchema = z.object({
  reason: z.string().min(1, '停线原因不能为空'),
  operator: z.string().optional(),
});

export const releaseSchema = z.object({
  operator: z.string().optional(),
  comment: z.string().optional(),
});

export const scrapSchema = z.object({
  reason: z.string().min(1, '报废原因不能为空'),
  operator: z.string().optional(),
});
