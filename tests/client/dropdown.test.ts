import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, ref } from 'vue'

import BaseDropdown from '../../src/components/ui/BaseDropdown.vue'
import BaseModal from '../../src/components/ui/BaseModal.vue'
import InlineTextEditor from '../../src/components/ui/InlineTextEditor.vue'

const wrappers: VueWrapper[] = []
afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.innerHTML = ''
})
const options = [
  { value: null, label: 'Без приоритета' },
  { value: 'low', label: 'Низкий' },
  { value: 'medium', label: 'Средний', disabled: true },
  { value: 'high', label: 'Высокий' },
]

describe('Custom dropdown', () => {
  it('navigates with the keyboard, skips disabled options and keeps the accepted value controlled', async () => {
    const wrapper = mount(BaseDropdown, {
      props: { modelValue: null, options, label: 'Приоритет' },
      attachTo: document.body,
    })
    wrappers.push(wrapper)
    const trigger = wrapper.get('button')
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.get('[role=option].active').text()).toBe('Высокий')
    await trigger.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')).toEqual([['high']])
    expect(wrapper.find('[role=listbox]').exists()).toBe(false)
    // A rejected change must not leave the UI showing a value the parent never accepted.
    expect(trigger.text()).toContain('Без приоритета')
    await wrapper.setProps({ modelValue: 'high' })
    expect(trigger.text()).toContain('Высокий')
    await trigger.trigger('click')
    await trigger.trigger('keydown', { key: 'Home' })
    await trigger.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([null])
  })

  it('supports typing to find an option, outside click, and disabled state', async () => {
    const wrapper = mount(BaseDropdown, {
      props: { modelValue: null, options, label: 'Приоритет' },
      attachTo: document.body,
    })
    wrappers.push(wrapper)
    const trigger = wrapper.get('button')
    await trigger.trigger('keydown', { key: 'В' })
    expect(wrapper.get('[role=option].active').text()).toBe('Высокий')
    await trigger.trigger('keydown', { key: 'Tab' })
    expect(wrapper.find('[role=listbox]').exists()).toBe(false)
    await trigger.trigger('click')
    // VueUse groups clicks within the same event-loop turn.
    await new Promise((resolve) => setTimeout(resolve, 0))
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    document.body.click()
    await flushPromises()
    expect(wrapper.find('[role=listbox]').exists()).toBe(false)
    await trigger.trigger('click')
    await wrapper.setProps({ disabled: true })
    expect(wrapper.find('[role=listbox]').exists()).toBe(false)
    expect(trigger.attributes('disabled')).toBeDefined()
  })

  it('closes the dropdown on Escape without closing its enclosing modal', async () => {
    const wrapper = mount(
      defineComponent({
        components: { BaseModal, BaseDropdown },
        setup: () => ({ value: ref<string | null>(null), options, closed: ref(false) }),
        template: `<BaseModal v-if="!closed" title="Карточка" @close="closed = true"><BaseDropdown v-model="value" :options="options" label="Приоритет" /></BaseModal>`,
      }),
      { attachTo: document.body },
    )
    wrappers.push(wrapper)
    await flushPromises()
    const trigger = document.querySelector<HTMLButtonElement>('[role=combobox]')!
    trigger.click()
    await flushPromises()
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await flushPromises()
    expect(document.querySelector('[role=listbox]')).toBeNull()
    expect(document.querySelector('[role=dialog]')).not.toBeNull()
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await flushPromises()
    expect(document.querySelector('[role=dialog]')).toBeNull()
  })
})

describe('Inline text editing', () => {
  it('keeps a local draft during remote updates and sends only the edited text', async () => {
    const wrapper = mount(InlineTextEditor, {
      props: { modelValue: 'Исходное', label: 'Название', editing: true, editable: true },
      attachTo: document.body,
    })
    wrappers.push(wrapper)
    await flushPromises()
    await wrapper.get('input').setValue('Мой черновик')
    await wrapper.setProps({ modelValue: 'Обновление участника' })
    expect(wrapper.get<HTMLInputElement>('input').element.value).toBe('Мой черновик')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('save')).toEqual([['Мой черновик']])
    await wrapper.get('input').trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    await wrapper.setProps({ editing: false })
    expect(wrapper.text()).toContain('Обновление участника')
  })
})
