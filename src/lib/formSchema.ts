import type { TypedSchema } from 'vee-validate'
import type { z } from 'zod'

/** VeeValidate 4's official adapter requires Zod 3. This small public
 * TypedSchema adapter lets forms and the API share patched Zod 4 schemas. */
export function toFormSchema<T extends z.ZodType>(schema: T): TypedSchema<z.input<T>, z.output<T>> {
  return {
    __type: 'VVTypedSchema',
    async parse(values) {
      const result = await schema.safeParseAsync(values)
      if (result.success) {
        return { value: result.data, errors: [] }
      }
      const byPath = new Map<string, string[]>()
      for (const issue of result.error.issues) {
        const path = issue.path
          .map((part, index) =>
            typeof part === 'number' ? `[${part}]` : `${index ? '.' : ''}${String(part)}`,
          )
          .join('')
        byPath.set(path, [...(byPath.get(path) ?? []), issue.message])
      }
      return { errors: [...byPath].map(([path, errors]) => ({ path, errors })) }
    },
  }
}
