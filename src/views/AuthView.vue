<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import { useForm } from 'vee-validate'
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import { authSchema } from '../../shared/schemas'
import type { User } from '../../shared/types'
import BaseAvatar from '../components/ui/BaseAvatar.vue'
import BaseBadge from '../components/ui/BaseBadge.vue'
import BaseBrand from '../components/ui/BaseBrand.vue'
import BaseButton from '../components/ui/BaseButton.vue'
import BaseField from '../components/ui/BaseField.vue'
import { api } from '../lib/api'
import { toFormSchema } from '../lib/formSchema'
import { queryClient } from '../lib/query'

const registering = ref(false)
const error = ref('')
const router = useRouter()
const { defineField, errors, handleSubmit, isSubmitting } = useForm({
  validationSchema: toFormSchema(authSchema),
  initialValues: { login: '', password: '' },
})
const [login, loginAttrs] = defineField('login')
const [password, passwordAttrs] = defineField('password')
function toggleMode() {
  registering.value = !registering.value
  error.value = ''
}
const submit = handleSubmit(async (values) => {
  error.value = ''
  try {
    const user = await api<User>(
      `/auth/${registering.value ? 'register' : 'login'}`,
      'POST',
      values,
    )
    queryClient.clear()
    queryClient.setQueryData(['session'], user)
    await router.push('/')
  } catch (cause) {
    error.value = (cause as Error).message
  }
})
</script>

<template>
  <section class="auth-story">
    <BaseBrand />
    <div class="auth-story-content">
      <p class="eyebrow">Совместные доски</p>
      <h1>
        Работа видна
        <br />
        Команда в курсе
      </h1>
      <p class="auth-description">
        Карточки, этапы и доступы — в одном пространстве. Настрой доску под свой процесс и работай
        вместе с командой.
      </p>
      <div class="product-preview" aria-hidden="true">
        <div class="preview-title">
          <span class="preview-board-mark" />
          <strong>Запуск проекта</strong>
          <span>Доска</span>
        </div>
        <div class="preview-columns">
          <div class="preview-column">
            <div class="preview-column-title">
              <span class="column-status" />
              Новые
              <span>2</span>
            </div>
            <div class="preview-card">
              <BaseBadge kind="label" color="slate">Планирование</BaseBadge>
              <p>Согласовать структуру</p>
              <div class="preview-card-meta">
                <span>12 дек</span>
                <BaseAvatar size="small">АК</BaseAvatar>
              </div>
            </div>
            <div class="preview-card"><p>Подготовить материалы</p></div>
          </div>
          <div class="preview-column">
            <div class="preview-column-title">
              <span class="column-status" />
              В работе
              <span>1</span>
            </div>
            <div class="preview-card">
              <BaseBadge kind="label" color="sage">Дизайн</BaseBadge>
              <p>Проверить адаптив</p>
              <div class="preview-card-meta">
                <span>10 дек</span>
                <BaseAvatar size="small">МП</BaseAvatar>
              </div>
            </div>
          </div>
          <div class="preview-column">
            <div class="preview-column-title">
              <span class="column-status" />
              Готово
              <span>1</span>
            </div>
            <div class="preview-card preview-card-done">
              <p>Определить этапы</p>
              <span class="preview-completed">Завершено</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <p class="auth-local">Локальная CRM для совместной работы</p>
  </section>
  <section class="auth-form-panel">
    <form class="auth-form" @submit.prevent="submit">
      <span class="eyebrow">Аккаунт</span>
      <h2>{{ registering ? 'Создать аккаунт' : 'Вход в рабочее пространство' }}</h2>
      <p>
        {{
          registering
            ? 'Зарегистрируйся на этом сервере, чтобы создавать доски и получать доступ к доскам команды.'
            : 'Используй аккаунт, зарегистрированный на этом сервере.'
        }}
      </p>
      <BaseField
        v-model="login"
        v-bind="loginAttrs"
        label="Логин"
        autocomplete="username"
        autofocus
        placeholder="alex"
        :error="errors.login"
        :disabled="isSubmitting"
      />
      <BaseField
        v-model="password"
        v-bind="passwordAttrs"
        label="Пароль"
        type="password"
        :autocomplete="registering ? 'new-password' : 'current-password'"
        placeholder="Не менее 8 символов"
        :error="errors.password"
        :disabled="isSubmitting"
      />
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <BaseButton variant="primary" class="full" :disabled="isSubmitting">
        {{ isSubmitting ? 'Подождите…' : registering ? 'Создать аккаунт' : 'Войти' }}
        <ArrowRight :size="18" />
      </BaseButton>
      <p class="auth-switch">
        {{ registering ? 'Уже есть аккаунт?' : 'Нет аккаунта?' }}
        <BaseButton variant="text" type="button" :disabled="isSubmitting" @click="toggleMode">
          {{ registering ? 'Войти' : 'Зарегистрироваться' }}
        </BaseButton>
      </p>
    </form>
    <span class="auth-footnote">Данные хранятся на локальном сервере</span>
  </section>
</template>

<style scoped>
.eyebrow {
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
  font-weight: 400;
  margin-bottom: 12px;
}
.full {
  width: 100%;
}

.form-error {
  color: var(--negative);
  font-size: 12px;
  line-height: 20px;
}
.form-error {
  padding: 12px 16px;
  margin: 16px 0;
  border: 1px solid #eeaaa320;
  border-radius: var(--radius-control);
  background: var(--negative-surface);
}

.column-status {
  display: block;
  flex-shrink: 0;
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: #75887b;
}

.auth-story {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 48px;
  min-width: 0;
  padding: 40px 48px;
  border-right: 1px solid var(--line);
  background: var(--surface-sidebar);
}
.auth-story-content {
  width: 100%;
  max-width: 600px;
  margin: 0 auto;
  padding: 24px 0;
}
.auth-story .eyebrow {
  margin-bottom: 20px;
  color: var(--accent);
}
.auth-story h1 {
  font-size: clamp(36px, 3.4vw, 52px);
  line-height: 1.12;
  font-weight: 500;
  letter-spacing: -0.025em;
}
.auth-description {
  max-width: 460px;
  margin-top: 24px;
  color: var(--text-secondary);
  font-size: 16px;
  line-height: 26px;
}
.auth-local {
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.product-preview {
  margin-top: 40px;
  padding: 20px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-panel);
  background: var(--surface-page);
}
.preview-title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--line);
  font-size: 14px;
  line-height: 20px;
}
.preview-title > span:last-child {
  margin-left: auto;
  color: var(--text-muted);
  font-size: 12px;
}
.preview-board-mark {
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: var(--accent);
}
.preview-columns {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding-top: 20px;
}
.preview-column {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.preview-column-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 16px;
}
.preview-column-title > span:last-child {
  margin-left: auto;
  color: var(--text-muted);
  font-family: var(--font-mono);
}
.preview-column-title .column-status {
  height: 12px;
}
.preview-card {
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--surface-card);
  font-size: 12px;
  line-height: 20px;
}
.preview-card p {
  margin-top: 8px;
  overflow-wrap: anywhere;
}
.preview-card p:first-child {
  margin-top: 0;
}
.preview-card .label-chip {
  padding: 2px 6px;
}
.preview-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 16px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 16px;
}
.preview-card-meta .small-avatar {
  width: 24px;
  height: 24px;
}
.preview-card-done {
  color: var(--text-secondary);
}
.preview-completed {
  display: block;
  margin-top: 16px;
  color: var(--accent);
  font-size: 12px;
  line-height: 16px;
}
.auth-form-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 64px 40px 96px;
}
.auth-form {
  width: 360px;
  max-width: 100%;
}
.auth-form h2 {
  max-width: 340px;
  font-size: 28px;
  line-height: 36px;
  letter-spacing: -0.02em;
}
.auth-form > .eyebrow {
  display: block;
  margin-bottom: 12px;
}
.auth-form > p:first-of-type {
  margin: 16px 0 32px;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 22px;
}
.auth-form > .button {
  min-height: 44px;
  margin-top: 8px;
}
.auth-form .auth-switch {
  margin-top: 24px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 20px;
  text-align: center;
}
.auth-switch .text-button {
  margin-left: 4px;
}
.auth-footnote {
  position: absolute;
  bottom: 32px;
  padding: 0 24px;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 20px;
  text-align: center;
}
@media (min-width: 1600px) {
  .auth-story {
    padding-inline: 64px;
  }
  .auth-story-content {
    max-width: 640px;
  }
}
@media (max-width: 1100px) {
  .auth-story {
    padding: 32px;
  }
  .auth-story h1 {
    font-size: 40px;
  }
  .product-preview {
    padding: 16px;
  }
  .preview-columns {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .preview-column:last-child {
    display: none;
  }
  .auth-form-panel {
    padding-inline: 32px;
  }
}
@media (max-width: 760px) {
  .auth-story {
    gap: 0;
    padding: 20px 24px;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }
  .auth-story-content,
  .auth-local {
    display: none;
  }
  .auth-form-panel {
    min-height: calc(100dvh - 69px);
    padding: 48px 24px 96px;
  }
  .auth-form h2 {
    font-size: 28px;
    line-height: 36px;
  }
  .auth-footnote {
    bottom: 24px;
  }
}
</style>
