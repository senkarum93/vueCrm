import { z } from 'zod'

import { PRIORITY } from '@shared/types.js'

export const titleSchema = z
  .string()
  .trim()
  .min(1, 'Введите название')
  .max(120, 'Максимум 120 символов')
export const authSchema = z.object({
  login: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{3,32}$/, 'Логин: 3–32 латинских буквы, цифры, _ или -'),
  password: z.string().min(8, 'Минимум 8 символов').max(128, 'Максимум 128 символов'),
})
const cardFields = {
  title: titleSchema,
  description: z.string().max(10000, 'Максимум 10 000 символов'),
  assigneeId: z.string().min(1).nullable(),
  priority: z.enum(PRIORITY).nullable(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`)
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    }, 'Некорректная дата')
    .nullable(),
  labelIds: z.array(z.string().min(1)).max(30),
}
export const cardSchema = z.object({
  ...cardFields,
  description: cardFields.description.default(''),
  assigneeId: cardFields.assigneeId.default(null),
  priority: cardFields.priority.default(null),
  dueDate: cardFields.dueDate.default(null),
  labelIds: cardFields.labelIds.default([]),
})
// PATCH must not fill in defaults for fields the client did not submit.
export const cardPatchSchema = z.object(cardFields).partial()
