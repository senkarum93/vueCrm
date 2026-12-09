import { mergeConfig } from 'vite'
import { defineConfig } from 'vitest/config'

import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'server',
            include: ['tests/server/**/*.test.ts'],
            environment: 'node',
            testTimeout: 15000,
          },
        },
        {
          extends: true,
          test: { name: 'client', include: ['tests/client/**/*.test.ts'], environment: 'jsdom' },
        },
      ],
    },
  }),
)
