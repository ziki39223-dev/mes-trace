import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    // mes.test.ts 的 beforeAll 需执行 `prisma db push` 初始化临时 SQLite 库，放宽钩子超时
    hookTimeout: 60000,
    testTimeout: 20000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
    },
  },
});
