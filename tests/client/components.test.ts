import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'

import { authSchema, cardSchema } from '../../shared/schemas'
import type { Card } from '../../shared/types'
import BaseButton from '../../src/components/ui/BaseButton.vue'
import BaseField from '../../src/components/ui/BaseField.vue'
import BaseModal from '../../src/components/ui/BaseModal.vue'
import BaseSelect from '../../src/components/ui/BaseSelect.vue'
import { filterCards } from '../../src/composables/useCardFilters'
import { toFormSchema } from '../../src/lib/formSchema'

const wrappers: VueWrapper[] = []
afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})
describe('Own UI components', () => {
  it('preserves native button submission, explicit type and disabled clicks', async () => {
    const wrapper = mount(
      {
        components: { BaseButton },
        data: () => ({ submissions: 0, clicks: 0, disabled: false }),
        template: `
        <form @submit.prevent="submissions++">
          <BaseButton name="action" value="save" aria-label="Сохранить" :disabled="disabled" @click="clicks++">Сохранить</BaseButton>
          <BaseButton type="button" aria-label="Отмена" @click="clicks++">Отмена</BaseButton>
          <output data-submissions>{{ submissions }}</output>
          <output data-clicks>{{ clicks }}</output>
        </form>
      `,
      },
      { attachTo: document.body },
    )
    wrappers.push(wrapper)
    const save = wrapper.get<HTMLButtonElement>('button[aria-label="Сохранить"]')
    const cancel = wrapper.get<HTMLButtonElement>('button[aria-label="Отмена"]')
    expect(save.element.type).toBe('submit')
    expect(save.attributes('name')).toBe('action')
    expect(save.attributes('value')).toBe('save')
    save.element.click()
    await nextTick()
    expect(wrapper.get('[data-submissions]').text()).toBe('1')
    expect(wrapper.get('[data-clicks]').text()).toBe('1')
    cancel.element.click()
    await nextTick()
    expect(wrapper.get('[data-submissions]').text()).toBe('1')
    expect(wrapper.get('[data-clicks]').text()).toBe('2')
    await wrapper.setData({ disabled: true })
    expect(save.element.disabled).toBe(true)
    save.element.click()
    await nextTick()
    expect(wrapper.get('[data-submissions]').text()).toBe('1')
    expect(wrapper.get('[data-clicks]').text()).toBe('2')
  })
  it('keeps select v-model reactive and supports a null option for unassigned values', async () => {
    const selected = ref<string | null>(null)
    const wrapper = mount(
      defineComponent({
        components: { BaseSelect },
        setup: () => ({ selected }),
        template: `
        <BaseSelect v-model="selected" aria-label="Исполнитель" name="assignee">
          <option :value="null">Не назначен</option>
          <option value="alex">alex</option>
          <option value="maria">maria</option>
        </BaseSelect>
      `,
      }),
    )
    wrappers.push(wrapper)
    const select = wrapper.get<HTMLSelectElement>('select')
    expect(select.attributes('aria-label')).toBe('Исполнитель')
    expect(select.attributes('name')).toBe('assignee')
    expect(select.element.selectedIndex).toBe(0)
    await select.setValue('alex')
    expect(selected.value).toBe('alex')
    selected.value = 'maria'
    await nextTick()
    expect(select.element.value).toBe('maria')
    await select.setValue(select.element.options[0].value)
    expect(selected.value).toBeNull()
  })
  it('forwards native select change without retaining a controlled role rejected by the parent', async () => {
    const role = ref('editor')
    const revision = ref(0)
    const changes: Event[] = []
    const wrapper = mount(
      defineComponent({
        components: { BaseSelect },
        setup: () => ({
          role,
          revision,
          onChange: async (event: Event) => {
            changes.push(event)
            await Promise.resolve() // The role update was rejected by the API.
            ;(event.target as HTMLSelectElement).value = role.value
          },
        }),
        template: `
        <BaseSelect :model-value="role" :title="String(revision)" aria-label="Роль maria" @change="onChange">
          <option value="editor">Редактор</option>
          <option value="reader">Читатель</option>
        </BaseSelect>
      `,
      }),
    )
    wrappers.push(wrapper)
    const select = wrapper.get<HTMLSelectElement>('select')
    expect(select.element.value).toBe('editor')
    await select.setValue('reader')
    await flushPromises()
    expect(changes).toHaveLength(1)
    expect(changes[0]).toBeInstanceOf(Event)
    expect(changes[0].target).toBe(select.element)
    expect(select.element.value).toBe('editor')
    revision.value++
    await nextTick()
    expect(select.element.value).toBe('editor')
    role.value = 'reader'
    await nextTick()
    expect(select.element.value).toBe('reader')
  })
  it('connects label, validation errors and v-model', async () => {
    const wrapper = mount(BaseField, {
      props: { label: 'Название', modelValue: '', error: 'Введите название' },
    })
    wrappers.push(wrapper)
    const input = wrapper.get('input')
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'))
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(wrapper.get(`#${input.attributes('aria-describedby')}`).text()).toBe('Введите название')
    await input.setValue('Проект')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['Проект'])
  })
  it('teleports a modal, traps focus, handles Escape, restores focus and inert state', async () => {
    document.body.innerHTML = '<div id="app"><button id="trigger">Open</button></div>'
    const trigger = document.querySelector<HTMLButtonElement>('#trigger')!
    trigger.focus()
    const wrapper = mount(BaseModal, {
      props: { title: 'Карточка' },
      attachTo: document.body,
      slots: { default: '<input autofocus /><button id="last">Save</button>' },
    })
    wrappers.push(wrapper)
    await flushPromises()
    expect(document.getElementById('app')?.hasAttribute('inert')).toBe(true)
    expect(document.activeElement?.tagName).toBe('INPUT')
    const last = document.querySelector<HTMLButtonElement>('#last')!
    last.focus()
    last.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
    )
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Закрыть')
    document
      .querySelector('[role=dialog]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
    wrappers.pop()
    expect(document.activeElement).toBe(trigger)
    expect(document.getElementById('app')?.hasAttribute('inert')).toBe(false)
  })
})
describe('Filtering and validation', () => {
  it('adapts Zod 4 transformations and nested error paths to VeeValidate', async () => {
    const schema = toFormSchema(authSchema)
    expect(await schema.parse({ login: ' ALEX ', password: 'password123' })).toEqual({
      value: { login: 'alex', password: 'password123' },
      errors: [],
    })
    expect((await schema.parse({ login: 'alex', password: 'short' })).errors).toContainEqual({
      path: 'password',
      errors: ['Минимум 8 символов'],
    })
    const card = toFormSchema(cardSchema)
    expect((await card.parse({ title: 'Card', labelIds: [''] })).errors[0].path).toBe('labelIds[0]')
  })
  const cards: Card[] = [
    {
      id: '1',
      columnId: 'c',
      title: 'Изучить Vue',
      description: '',
      assigneeId: 'u',
      dueDate: '2026-12-07',
      position: 0,
      labelIds: ['l'],
    },
    {
      id: '2',
      columnId: 'c',
      title: 'Изучить React',
      description: '',
      assigneeId: null,
      dueDate: '2026-12-06',
      position: 1,
      labelIds: [],
    },
    {
      id: '3',
      columnId: 'c',
      title: 'Книга',
      description: '',
      assigneeId: null,
      dueDate: null,
      position: 2,
      labelIds: [],
    },
  ]
  const empty = { q: '', assignee: '', label: '', due: '' }
  it('combines search, assignee, label and due-date filters', () => {
    expect(
      filterCards(cards, { q: 'VUE', assignee: 'u', label: 'l', due: 'today' }, '2026-12-07').map(
        (c) => c.id,
      ),
    ).toEqual(['1'])
    expect(filterCards(cards, { ...empty, due: 'overdue' }, '2026-12-07').map((c) => c.id)).toEqual(
      ['2'],
    )
    expect(
      filterCards(cards, { ...empty, assignee: 'none', due: 'none' }).map((c) => c.id),
    ).toEqual(['3'])
    expect(filterCards(cards, { ...empty, q: 'missing' })).toEqual([])
  })
  it('rejects empty titles, short passwords and impossible dates', () => {
    expect(authSchema.safeParse({ login: 'alex', password: 'short' }).success).toBe(false)
    expect(cardSchema.safeParse({ title: ' ' }).success).toBe(false)
    expect(cardSchema.safeParse({ title: 'Card', dueDate: '2026-02-30' }).success).toBe(false)
    expect(cardSchema.safeParse({ title: 'Card', dueDate: '2028-02-29' }).success).toBe(true)
  })
})
