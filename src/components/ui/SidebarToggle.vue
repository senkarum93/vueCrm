<script setup lang="ts">
import { PanelLeftClose, PanelLeftOpen } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <BaseButton
    variant="icon"
    class="sidebar-toggle"
    :aria-label="ui.sidebarExpanded ? 'Свернуть боковую панель' : 'Открыть боковую панель'"
    :title="ui.sidebarExpanded ? 'Свернуть боковую панель' : 'Открыть боковую панель'"
    :aria-expanded="ui.sidebarExpanded"
    aria-controls="workspace-sidebar"
    @click="ui.toggleSidebar"
  >
    <PanelLeftClose v-if="ui.sidebarExpanded" :size="18" />
    <PanelLeftOpen v-else :size="18" />
  </BaseButton>
</template>
