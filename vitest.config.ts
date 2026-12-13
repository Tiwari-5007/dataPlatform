import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'services/**/test/**/*.test.ts',
      'packages/**/test/**/*.test.ts',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: [
        'services/**/src/**/*.ts',
        'packages/**/src/**/*.ts'
      ],
      exclude: [
        '**/*.test.ts',
        '**/src/index.ts',
        '**/config/paths.ts',
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90
      }
    }
  }
});