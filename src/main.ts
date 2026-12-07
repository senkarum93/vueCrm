import './style.css'

import { VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createApp } from 'vue'

import App from './App.vue'
import { queryClient } from './lib/query'
import { router } from './router'

const app = createApp(App).use(createPinia()).use(VueQueryPlugin, { queryClient }).use(router)
// Resolve the initial session guard before App starts its own queries.
void router.isReady().then(() => app.mount('#app'))
