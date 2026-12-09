import { resolve } from 'node:path'

import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const filePath = resolve('src/components/board/__lint_probe__.vue')
const eslint = new ESLint()

describe('Import lint configuration', () => {
  it('reports the original wrong path even in a type-only Vue import', async () => {
    const [result] = await eslint.lintText(
      `<script setup lang="ts">
import type { Column } from '../../shared/types'

const columns: Column[] = []
void columns
</script>`,
      { filePath },
    )
    expect(result.messages.some((m) => m.ruleId === 'project/no-unresolved-type-imports')).toBe(
      true,
    )
  })

  it('resolves Vue SFCs, valid type imports and server .js-to-.ts imports', async () => {
    const [vue] = await eslint.lintText(
      `<script setup lang="ts">
import type { Column } from '@shared/types'
import BaseButton from '@/components/ui/BaseButton.vue'

const columns: Column[] = []
void columns
</script>
<template><BaseButton /></template>`,
      { filePath },
    )
    const [server] = await eslint.lintText(
      "import { openDatabase } from './db/index.js'\n\nvoid openDatabase\n",
      { filePath: resolve('server/__lint_probe__.ts') },
    )
    const importErrors = [...vue.messages, ...server.messages].filter((m) =>
      ['import/no-unresolved', 'project/no-unresolved-type-imports'].includes(m.ruleId ?? ''),
    )
    expect(importErrors).toEqual([])
  })

  it('reports unresolved aliases in type imports and Vue component imports', async () => {
    const [result] = await eslint.lintText(
      `<script setup lang="ts">
import type { Missing } from '@shared/missing-types'
import MissingButton from '@/components/ui/MissingButton.vue'

const value: Missing | null = null
void value
</script>
<template><MissingButton /></template>`,
      { filePath },
    )
    expect(
      result.messages.some((message) => message.ruleId === 'project/no-unresolved-type-imports'),
    ).toBe(true)
    expect(result.messages.some((message) => message.ruleId === 'import/no-unresolved')).toBe(true)
  })

  it('autofixes import order and a blank line before Vue setup code', async () => {
    const fixer = new ESLint({ fix: true })
    const [result] = await fixer.lintText(
      `<script setup lang="ts">
import { ref } from 'vue'
import { useDebounce } from '@vueuse/core'
const value = ref('')
useDebounce(value)
</script>
<template><span>{{ value }}</span></template>`,
      { filePath },
    )
    expect(result.output?.indexOf("from '@vueuse/core'")).toBeLessThan(
      result.output!.indexOf("from 'vue'"),
    )
    expect(result.output).toContain("from 'vue'\n\nconst value")
    expect(result.errorCount).toBe(0)
  })
})
