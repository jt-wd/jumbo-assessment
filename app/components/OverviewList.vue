<script setup lang="ts" generic="T">
import type { Component } from 'vue'
import type { OverviewMessages } from '~/composables/useOverviewMessages'

const props = withDefaults(
  defineProps<{
    items: T[]
    perPage?: number
    itemComponent: Component
    page?: number
    total: number
    loading?: boolean
  }>(),
  {
    perPage: 10,
    page: 1,
    loading: false,
  },
)

const emit = defineEmits<{
  (event: 'update:page', page: number): void
}>()

const messages: OverviewMessages = useOverviewMessages()

function warn(message: string) {
  if (import.meta.dev) {
    console.warn(`[OverviewList] ${message}`)
  }
}

const safeItems = computed<T[]>(() => {
  if (Array.isArray(props.items)) {
    return props.items
  }

  warn(`"items" must be an array; received ${typeof props.items}. Falling back to an empty list.`)
  return []
})

const safeTotal = computed(() => {
  const itemCount = safeItems.value.length
  const raw = props.total

  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
    warn(`"total" must be a non-negative finite number; received ${String(raw)}. Falling back to items.length (${itemCount}).`)
    return itemCount
  }

  const total = Math.floor(raw)
  if (total !== raw) {
    warn(`"total" must be an integer; received ${raw}. Using ${total}.`)
  }

  if (total < itemCount) {
    warn(`"total" (${total}) is smaller than items.length (${itemCount}). Using ${itemCount}.`)
    return itemCount
  }

  return total
})

const safePerPage = computed(() => {
  const raw = props.perPage
  let perPage: number

  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    warn(`"perPage" must be a finite number; received ${String(raw)}. Falling back to 10.`)
    perPage = 10
  }
  else {
    if (raw < 1 || !Number.isInteger(raw)) {
      warn(`"perPage" must be a positive integer; received ${raw}.`)
    }
    perPage = Math.floor(raw)
  }

  const upperBound = Math.max(1, Math.min(100, safeTotal.value))
  return Math.min(Math.max(1, perPage), upperBound)
})

const totalPages = computed(() => Math.max(1, Math.ceil(safeTotal.value / safePerPage.value)))

const normalizedPage = computed(() => {
  const raw = props.page

  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    warn(`"page" must be a finite number; received ${String(raw)}. Falling back to 1.`)
    return 1
  }

  if (raw < 1 || !Number.isInteger(raw)) {
    warn(`"page" must be a positive integer; received ${raw}.`)
  }

  return Math.max(1, Math.floor(raw))
})

const currentPage = computed(() => Math.min(normalizedPage.value, totalPages.value))

const isLoading = computed(() => Boolean(props.loading))

watch(
  currentPage,
  (nextPage) => {
    if (nextPage !== props.page) {
      emit('update:page', nextPage)
    }
  },
  { immediate: true },
)

type PageSlot = number | 'ellipsis'

function insertEllipses(pages: number[]): PageSlot[] {
  const slots: PageSlot[] = []

  for (let index = 0; index < pages.length; index++) {
    const page = pages[index]!
    const previousPage = pages[index - 1]

    if (previousPage !== undefined && page - previousPage > 1) {
      slots.push('ellipsis')
    }

    slots.push(page)
  }

  return slots
}

const pageSlots = computed<PageSlot[]>(() => {
  const pages = totalPages.value
  const current = currentPage.value

  if (pages <= 7) {
    return Array.from({ length: pages }, (_, index) => index + 1)
  }

  if (current <= 3) {
    return [1, 2, 3, 4, 5, 'ellipsis', pages]
  }

  if (current >= pages - 1) {
    return [1, 2, 'ellipsis', pages - 2, pages - 1, pages]
  }

  const selected = new Set([1, current - 1, current, current + 1, pages])
  const sorted = [...selected].filter(page => page >= 1 && page <= pages).sort((a, b) => a - b)

  return insertEllipses(sorted)
})

function goToPage(target: number) {
  if (isLoading.value) {
    return
  }

  const nextPage = Math.min(Math.max(1, Math.floor(target)), totalPages.value)
  if (nextPage === currentPage.value) {
    return
  }

  emit('update:page', nextPage)
}
</script>

<template>
  <div class="overview-list" :aria-busy="isLoading ? 'true' : 'false'">
    <div v-if="safeTotal === 0" class="overview-list__empty">
      <slot name="empty">{{ messages.overview.empty }}</slot>
    </div>

    <ul v-else class="overview-list__items">
      <li v-for="(item, index) in safeItems" :key="index" class="overview-list__item">
        <component :is="itemComponent" :item="item" :index="index" />
      </li>
    </ul>

    <nav class="overview-list__pagination" :aria-label="messages.overview.pagination.navLabel">
      <button
        v-if="totalPages > 1"
        type="button"
        class="overview-list__nav-button"
        :aria-label="messages.overview.pagination.previous"
        :disabled="isLoading || currentPage <= 1"
        @click="goToPage(currentPage - 1)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="m14.5 6-6 6 6 6"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>

      <template v-for="(slot, slotIndex) in pageSlots" :key="`${slotIndex}-${slot}`">
        <span v-if="slot === 'ellipsis'" class="overview-list__ellipsis" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="overview-list__page-button"
          :class="{ 'overview-list__page-button--active': slot === currentPage }"
          :aria-label="formatMessage(messages.overview.pagination.pageLabel, { page: slot })"
          :aria-current="slot === currentPage ? 'page' : undefined"
          :disabled="isLoading"
          @click="goToPage(slot)"
        >
          {{ slot }}
        </button>
      </template>

      <button
        v-if="totalPages > 1"
        type="button"
        class="overview-list__nav-button"
        :aria-label="messages.overview.pagination.next"
        :disabled="isLoading || currentPage >= totalPages"
        @click="goToPage(currentPage + 1)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="m9.5 6 6 6-6 6"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </nav>
  </div>
</template>

<style scoped>
.overview-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.overview-list__items {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.overview-list__item {
  margin: 0;
  padding: 0;
}

.overview-list__empty {
  padding: var(--space-8);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background-color: var(--color-bg-support);
  color: var(--color-text-support);
  text-align: center;
}

.overview-list__pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}

.overview-list__nav-button,
.overview-list__page-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 48px;
  height: 48px;
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background-color: var(--color-bg);
  color: var(--color-text);
  font-family: inherit;
  font-size: var(--text-body);
  font-weight: var(--font-weight-bold);
  line-height: var(--leading-body);
  cursor: pointer;
}

.overview-list__nav-button:hover:not(:disabled),
.overview-list__page-button:hover:not(:disabled) {
  background-color: var(--color-bg-support);
}

.overview-list__nav-button:focus-visible,
.overview-list__page-button:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.overview-list__page-button--active,
.overview-list__page-button--active:hover:not(:disabled) {
  border-color: var(--color-brand-primary);
  background-color: var(--color-brand-primary);
  color: var(--color-text-on-primary);
}

.overview-list__page-button--active:hover:not(:disabled) {
  background-color: var(--color-brand-primary-hover);
}

.overview-list__nav-button:disabled,
.overview-list__page-button:disabled {
  opacity: 0.45;
  color: var(--color-text-support);
  cursor: not-allowed;
}

.overview-list__page-button--active:disabled {
  color: var(--color-text-on-primary);
}

.overview-list__nav-button svg {
  width: 20px;
  height: 20px;
}

.overview-list__ellipsis {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--space-8);
  height: 48px;
  color: var(--color-text-support);
}
</style>
