<script setup lang="ts">
import type { StoresResponse } from '#shared/schemas/stores'
import { storesResponseSchema } from '#shared/schemas/stores'
import { isCanonicalPageQuery, parsePageQuery } from '#shared/utils/pagination'
import { isNavigationFailure } from 'vue-router'
import StoreCard from '~/components/StoreCard.vue'

const PER_PAGE = 6

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const overviewSection = ref<HTMLElement | null>(null)

const requestedPage = computed(() => parsePageQuery(route.query.page))

const { data, error, status, refresh } = useFetch('/api/stores', {
  query: computed(() => ({ page: requestedPage.value, perPage: PER_PAGE })),
  transform: response => storesResponseSchema.parse(response),
})

const storesResponse = computed<StoresResponse | null>(() => data.value ?? null)

const hasError = computed(() => Boolean(error.value))

const isLoading = computed(() => status.value === 'pending')

const isInitialLoading = computed(() => !hasError.value && storesResponse.value === null)

const lastPage = computed(() => {
  const response = storesResponse.value
  if (!response) {
    return null
  }

  return Math.max(1, Math.ceil(response.total / response.perPage))
})

function scrollToOverview() {
  if (!import.meta.client) {
    return
  }

  const section = overviewSection.value
  if (!section || typeof section.scrollIntoView !== 'function') {
    return
  }

  const stickyHeader = document.querySelector<HTMLElement>('.app-header')
  const stickyHeaderHeight = stickyHeader?.getBoundingClientRect().height ?? 0
  section.style.scrollMarginTop = `calc(var(--space-8) + ${stickyHeaderHeight}px)`

  const prefersReducedMotion = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  section.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    block: 'start',
  })
}

function syncUrl(target: number, mode: 'push' | 'replace') {
  if (!import.meta.client || isCanonicalPageQuery(route.query.page, target)) {
    return
  }

  const query = { ...route.query }
  if (target <= 1) {
    delete query.page
  }
  else {
    query.page = String(target)
  }

  const navigation = mode === 'replace'
    ? router.replace({ query })
    : router.push({ query })

  void navigation.catch((navigationError: unknown) => {
    if (import.meta.dev && !isNavigationFailure(navigationError)) {
      console.warn('[StoresOverview] navigation failed', navigationError)
    }
  })
}

watch(
  () => route.query.page,
  (raw) => {
    const normalized = parsePageQuery(raw)
    if (!isCanonicalPageQuery(raw, normalized)) {
      syncUrl(normalized, 'replace')
    }
  },
  { immediate: true },
)

watch(requestedPage, (nextPage, previousPage) => {
  if (previousPage === undefined || nextPage === previousPage) {
    return
  }

  const maxPage = lastPage.value
  if (maxPage !== null && (previousPage > maxPage || nextPage > maxPage)) {
    return
  }

  scrollToOverview()
})

function handlePageChange(nextPage: number) {
  if (!Number.isFinite(nextPage)) {
    return
  }

  const normalizedPage = Math.max(1, Math.floor(nextPage))
  const currentRequestedPage = requestedPage.value
  if (normalizedPage === currentRequestedPage) {
    return
  }

  const maxPage = lastPage.value
  const isCorrection = maxPage !== null
    && (currentRequestedPage > maxPage || normalizedPage > maxPage)
  const targetPage = maxPage === null ? normalizedPage : Math.min(normalizedPage, maxPage)

  if (targetPage === currentRequestedPage) {
    return
  }

  syncUrl(targetPage, isCorrection ? 'replace' : 'push')
}

const overviewPage = computed({
  get: () => requestedPage.value,
  set: (nextPage: number) => {
    handlePageChange(nextPage)
  },
})
</script>

<template>
  <section ref="overviewSection" class="stores-overview">
    <div v-if="isInitialLoading" class="stores-overview__loading">
      <p class="stores-overview__loading-text" role="status">
        {{ t('stores.loading') }}
      </p>
      <ul class="stores-overview__skeletons" aria-hidden="true">
        <li v-for="index in PER_PAGE" :key="index" class="stores-overview__skeleton" />
      </ul>
    </div>

    <div v-else-if="hasError" class="stores-overview__error" role="alert">
      <p class="stores-overview__error-text">
        {{ t('stores.error') }}
      </p>
      <button
        type="button"
        class="stores-overview__retry"
        :disabled="isLoading"
        @click="refresh()"
      >
        {{ t('stores.retry') }}
      </button>
    </div>

    <OverviewList
      v-else-if="storesResponse"
      v-model:page="overviewPage"
      :items="storesResponse.items"
      :total="storesResponse.total"
      :per-page="storesResponse.perPage"
      :item-component="StoreCard"
      item-key="storeId"
      :loading="isLoading"
    >
      <template #empty>
        {{ t('overview.empty') }}
      </template>
    </OverviewList>
  </section>
</template>

<style scoped>
.stores-overview {
  box-sizing: border-box;
  width: 100%;
  max-width: 1600px;
  margin: 0 auto;
  padding: var(--space-8);
  scroll-margin-top: var(--space-8);
}

.stores-overview__loading-text {
  margin: 0 0 var(--space-4);
  color: var(--color-text-support);
  font-size: var(--text-support);
  line-height: var(--leading-support);
}

.stores-overview__skeletons {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.stores-overview__skeleton {
  min-height: 160px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background-color: var(--color-bg-support);
  animation: stores-skeleton-pulse 1.5s ease-in-out infinite;
}

@keyframes stores-skeleton-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.55;
  }
}

.stores-overview__error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
  padding: var(--space-6);
  border: 1px solid var(--color-brand-secondary-dark);
  border-radius: var(--radius-card);
  background-color: var(--color-bg);
}

.stores-overview__error-text {
  margin: 0;
  color: var(--color-brand-secondary-dark);
  font-weight: var(--font-weight-bold);
}

.stores-overview__retry {
  min-height: var(--size-touch-target);
  padding: 0 var(--space-6);
  border: 0;
  border-radius: var(--radius-pill);
  background-color: var(--color-brand-primary);
  color: var(--color-text-on-primary);
  font-family: inherit;
  font-size: var(--text-h5);
  font-weight: var(--font-weight-bold);
  cursor: pointer;
}

.stores-overview__retry:hover:not(:disabled) {
  background-color: var(--color-brand-primary-hover);
}

.stores-overview__retry:active:not(:disabled) {
  background-color: var(--color-brand-primary-active);
}

.stores-overview__retry:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.stores-overview__retry:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .stores-overview__skeleton {
    animation: none;
  }
}
</style>
