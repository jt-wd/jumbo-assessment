<script setup lang="ts">
import { storesResponseSchema, type StoresResponse } from '#shared/schemas/stores'
import ItemCard from '~/components/ItemCard.vue'

const PER_PAGE = 6

const route = useRoute()
const router = useRouter()
const messages = useOverviewMessages()
const overviewSection = ref<HTMLElement | null>(null)

function readPageQuery(raw: unknown): number {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== 'string') {
    return 1
  }

  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1
  }

  return Math.floor(parsed)
}

function isCanonicalPageQuery(raw: unknown, target: number): boolean {
  return target <= 1 ? raw === undefined : raw === String(target)
}

function syncUrl(target: number, mode: 'push' | 'replace') {
  if (!import.meta.client) {
    return
  }

  if (isCanonicalPageQuery(route.query.page, target)) {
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

  void navigation.catch(() => {})
}

const page = ref(readPageQuery(route.query.page))

const { data, error, status, refresh } = useFetch<unknown>('/api/stores', {
  query: computed(() => ({ page: page.value, perPage: PER_PAGE })),
})

const hasReceivedData = computed(() => data.value !== undefined)

const storesResponse = computed<StoresResponse | null>(() => {
  if (!hasReceivedData.value) {
    return null
  }

  const parsed = storesResponseSchema.safeParse(data.value)
  return parsed.success ? parsed.data : null
})

const hasError = computed(
  () => Boolean(error.value) || (hasReceivedData.value && storesResponse.value === null),
)

const isLoading = computed(() => status.value === 'pending')

const isInitialLoading = computed(() => !hasError.value && storesResponse.value === null)

const lastPage = computed(() => {
  const response = storesResponse.value
  if (!response) {
    return null
  }

  return Math.max(1, Math.ceil(response.total / response.perPage))
})

const overviewPage = computed({
  get: () => page.value,
  set: (nextPage: number) => {
    handlePageChange(nextPage)
  },
})

watch(
  () => route.query.page,
  (raw) => {
    const fromUrl = readPageQuery(raw)
    const maxPage = lastPage.value
    const nextPage = maxPage === null ? fromUrl : Math.min(fromUrl, maxPage)

    if (nextPage !== page.value) {
      page.value = nextPage
      scrollToOverview()
    }

    if (!isCanonicalPageQuery(raw, nextPage)) {
      syncUrl(nextPage, 'replace')
    }
  },
)

watch(
  [storesResponse, status],
  ([response, fetchStatus]) => {
    if (!response || fetchStatus !== 'success') {
      return
    }

    const maxPage = Math.max(1, Math.ceil(response.total / response.perPage))
    const clampedPage = Math.min(Math.max(1, response.page), maxPage)

    if (clampedPage !== page.value) {
      page.value = clampedPage
      syncUrl(clampedPage, 'replace')
    }
  },
  { immediate: true },
)

onMounted(() => {
  const fromUrl = readPageQuery(route.query.page)
  if (page.value === fromUrl && !isCanonicalPageQuery(route.query.page, page.value)) {
    syncUrl(page.value, 'replace')
  }
})

function scrollToOverview() {
  if (!import.meta.client) {
    return
  }

  const section = overviewSection.value
  if (!section || typeof section.scrollIntoView !== 'function') {
    return
  }

  const prefersReducedMotion = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  section.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    block: 'start',
  })
}

function handlePageChange(nextPage: number) {
  if (!Number.isFinite(nextPage)) {
    return
  }

  const normalizedPage = Math.max(1, Math.floor(nextPage))
  const maxPage = lastPage.value
  const isCorrection = maxPage !== null && (page.value > maxPage || normalizedPage > maxPage)
  const targetPage = maxPage === null ? normalizedPage : Math.min(normalizedPage, maxPage)

  if (targetPage === page.value) {
    return
  }

  page.value = targetPage
  syncUrl(targetPage, isCorrection ? 'replace' : 'push')
  if (!isCorrection) {
    scrollToOverview()
  }
}

</script>

<template>
  <section ref="overviewSection" class="stores-overview">
    <div v-if="isInitialLoading" class="stores-overview__loading">
      <p class="stores-overview__loading-text" role="status" aria-live="polite">
        {{ messages.stores.loading }}
      </p>
      <ul class="stores-overview__skeletons" aria-hidden="true">
        <li v-for="index in PER_PAGE" :key="index" class="stores-overview__skeleton" />
      </ul>
    </div>

    <div v-else-if="hasError" class="stores-overview__error" role="alert">
      <p class="stores-overview__error-text">
        {{ messages.stores.error }}
      </p>
      <button
        type="button"
        class="stores-overview__retry"
        :disabled="isLoading"
        @click="refresh()"
      >
        {{ messages.stores.retry }}
      </button>
    </div>

    <OverviewList
      v-else-if="storesResponse"
      v-model:page="overviewPage"
      :items="storesResponse.items"
      :total="storesResponse.total"
      :per-page="storesResponse.perPage"
      :item-component="ItemCard"
      :loading="isLoading"
    >
      <template #empty>
        {{ messages.overview.empty }}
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
  min-height: 48px;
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
