import type { ComputedRef, InjectionKey } from 'vue'

import type { BoardDetail } from '../../shared/types'

export const boardContext: InjectionKey<ComputedRef<BoardDetail | undefined>> = Symbol('board')
