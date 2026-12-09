import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import {
  createTypeScriptImportResolver,
  defaultExtensions,
} from 'eslint-import-resolver-typescript'
import importPlugin from 'eslint-plugin-import'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import vueParser from 'vue-eslint-parser'

import { noUnresolvedTypeImports } from './eslint/rules/no-unresolved-type-imports.js'

const importResolver = createTypeScriptImportResolver({
  project: './tsconfig.json',
  extensions: [...defaultExtensions, '.vue'],
  alwaysTryTypes: true,
})

export default defineConfig(
  globalIgnores([
    '**/node_modules/**',
    'dist/**',
    'data/**',
    'coverage/**',
    'test-results/**',
    'playwright-report/**',
  ]),
  {
    files: ['**/*.{js,mjs,cjs,ts,vue}'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    plugins: {
      import: importPlugin,
      'simple-import-sort': simpleImportSort,
      project: { rules: { 'no-unresolved-type-imports': noUnresolvedTypeImports(importResolver) } },
    },
    settings: {
      'import/resolver': {
        typescript: {
          project: './tsconfig.json',
          extensions: [...defaultExtensions, '.vue'],
          alwaysTryTypes: true,
        },
      },
    },
    rules: {
      'import/no-unresolved': 'error',
      'project/no-unresolved-type-imports': 'error',
      'import/first': 'error',
      'import/newline-after-import': [
        'error',
        { count: 1, exactCount: true, considerComments: true },
      ],
      'simple-import-sort/imports': [
        'error',
        {
          groups: [['^\u0000'], ['^node:'], ['^@?\\w'], ['^'], ['^@shared/', '^@/'], ['^\\.']],
        },
      ],
    },
  },
  {
    files: ['**/*.{ts,vue}'],
    extends: [tseslint.configs.recommended],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  {
    files: ['**/*.vue'],
    extends: [vue.configs['flat/recommended']],
    languageOptions: {
      parser: vueParser,
      parserOptions: { parser: tseslint.parser, extraFileExtensions: ['.vue'] },
    },
    rules: {
      // Optional TypeScript props do not need artificial runtime defaults.
      'vue/require-default-prop': 'off',
      'vue/component-name-in-template-casing': ['error', 'PascalCase'],
    },
  },
  { files: ['src/**/*.{ts,vue}'], languageOptions: { globals: globals.browser } },
  {
    files: ['server/**/*.ts', 'tests/server/**/*.ts', '*.{js,mjs,cjs,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tests/client/**/*.ts', 'tests/e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  // Prettier owns formatting; ESLint owns correctness and Vue conventions.
  prettier,
  {
    files: ['**/*.{js,mjs,cjs,ts,vue}'],
    rules: {
      // Require blocks; Prettier formats their braces and line breaks.
      curly: ['error', 'all'],
      'one-var': ['error', 'never'],
    },
  },
)
