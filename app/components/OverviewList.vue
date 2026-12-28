<script setup lang="ts" generic="T">
import type { Component } from 'vue'

const props = withDefaults(
  defineProps<{
    items: T[]
    perPage?: number
    itemComponent: Component
    page?: number
    total: number
    loading?: boolean
    itemKey?: string | ((item: T, index: number) => string | number)
  }>(),
  {
    perPage: 10,
    page: 1,
    loading: false,
    itemKey: undefined,
  },
)

const emit = defineEmits<{
  (event: 'update:page', page: number): void
}>()

const { t } = useI18n()

const pagination = computed(() => sanitizeOverviewPagination<T>({
  items: props.items,
  total: props.total,
  perPage: props.perPage,
  page: props.page,
}))

if (import.meta.dev) {
  watch(
    pagination,
    (next) => {
      for (const message of next.warnings) {
        console.warn(`[OverviewList] ${message}`)
      }
    },
    { immediate: true },
  )
}

const isLoading = computed(() => Boolean(props.loading))

const currentPage = computed(() => pagination.value.currentPage)

watch(
  currentPage,
  (nextPage) => {
    if (nextPage !== props.page) {
      emit('update:page', nextPage)
    }
  },
  { immediate: true },
)

function resolveItemKey(item: T, index: number): string | number {
  const key = props.itemKey
  if (typeof key === 'function') {
    return key(item, index)
  }

  if (key !== undefined) {
    const value = (item as Record<string, unknown>)[key]
    if (typeof value === 'string' || typeof value === 'number') {
      return value
    }
  }

  return index
}

function goToPage(target: number) {
  if (isLoading.value) {
    return
  }

  const nextPage = Math.min(Math.max(1, Math.floor(target)), pagination.value.totalPages)
  if (nextPage === currentPage.value) {
    return
  }

  emit('update:page', nextPage)
}
</script>

<template>
  <div class="overview-list" :aria-busy="isLoading ? 'true' : 'false'">
    <div v-if="pagination.total === 0" class="overview-list__empty">
      <slot name="empty">{{ t('overview.empty') }}</slot>
    </div>

    <ul v-else class="overview-list__items">
      <li
        v-for="(item, index) in pagination.items"
        :key="resolveItemKey(item, index)"
        class="overview-list__item"
      >
        <component :is="itemComponent" :item="item" :index="index" />
      </li>
    </ul>

    <nav class="overview-list__pagination" :aria-label="t('overview.pagination.navLabel')">
      <button
        v-if="pagination.totalPages > 1"
        type="button"
        class="overview-list__nav-button"
        :aria-label="t('overview.pagination.previous')"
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

      <template v-for="(slot, slotIndex) in pagination.pageSlots" :key="`${slotIndex}-${slot}`">
        <span v-if="slot === 'ellipsis'" class="overview-list__ellipsis" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="overview-list__page-button"
          :class="{ 'overview-list__page-button--active': slot === currentPage }"
          :aria-label="t('overview.pagination.pageLabel', { page: slot })"
          :aria-current="slot === currentPage ? 'page' : undefined"
          :disabled="isLoading"
          @click="goToPage(slot)"
        >
          {{ slot }}
        </button>
      </template>

      <button
        v-if="pagination.totalPages > 1"
        type="button"
        class="overview-list__nav-button"
        :aria-label="t('overview.pagination.next')"
        :disabled="isLoading || currentPage >= pagination.totalPages"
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
  min-width: var(--size-touch-target);
  height: var(--size-touch-target);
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
  height: var(--size-touch-target);
  color: var(--color-text-support);
}
</style>
