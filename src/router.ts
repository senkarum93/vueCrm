import { createRouter, createWebHistory } from 'vue-router'

import { ApiError } from '@/api/client'
import { queryClient, sessionQuery } from '@/lib/query'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/auth', component: () => import('@/views/AuthView.vue') },
    { path: '/', component: () => import('@/views/BoardsView.vue') },
    { path: '/boards/:boardId', component: () => import('@/views/BoardView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
router.beforeEach(async (to) => {
  try {
    await queryClient.query({ ...sessionQuery, staleTime: 'static' })
    if (to.path === '/auth') {
      return '/'
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && to.path !== '/auth') {
      return '/auth'
    }
  }
})
