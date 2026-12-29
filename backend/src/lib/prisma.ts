import { PrismaClient } from '@prisma/client';

// 支持通过 DATABASE_URL 切换数据库（测试使用临时库，运行时默认 devinsight.db）
export const prisma = new PrismaClient({
  datasources: {
    db: { url: process.env.DATABASE_URL || 'file:./devinsight.db' },
  },
});
