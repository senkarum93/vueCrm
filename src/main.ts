import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'
import App from './App.vue'
import { router } from './router'
import { queryClient } from './lib/query'
import './style.css'

const app = createApp(App).use(createPinia()).use(VueQueryPlugin, { queryClient }).use(router)
// Resolve the initial session guard before App starts its own queries.
void router.isReady().then(() => app.mount('#app'))
