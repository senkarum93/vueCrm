import { dirname, resolve } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

describe('Editor project configuration', () => {
  it.each([
    ['server/cards/service.ts', 'server/tsconfig.json'],
    ['tests/server/api.test.ts', 'tests/server/tsconfig.json'],
  ])('finds a configured project and shared aliases for %s', (filename, expectedConfig) => {
    const file = resolve(filename)
    const configPath = ts.findConfigFile(dirname(file), ts.sys.fileExists)!
    expect(configPath).toBe(resolve(expectedConfig))
    const config = ts.readConfigFile(configPath, ts.sys.readFile)
    expect(config.error).toBeUndefined()
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, dirname(configPath))
    expect(parsed.errors).toEqual([])
    expect(parsed.fileNames).toContain(file)
    const result = ts.resolveModuleName('@shared/schemas.js', file, parsed.options, ts.sys)
    expect(result.resolvedModule?.resolvedFileName).toBe(resolve('shared/schemas.ts'))
  })
})
