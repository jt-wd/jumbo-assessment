import { defineConfig } from 'vitest/config'
import { defineVitestProject } from '@nuxt/test-utils/config'

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: [
            'app/**/*.unit.{test,spec}.ts',
            'server/**/*.unit.{test,spec}.ts',
            'shared/**/*.unit.{test,spec}.ts',
          ],
          environment: 'node',
          passWithNoTests: true,
        },
      },
      await defineVitestProject({
        test: {
          name: 'nuxt',
          include: ['app/**/*.nuxt.{test,spec}.ts'],
          environment: 'nuxt',
        },
      }),
    ],
  },
})
