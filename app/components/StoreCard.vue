<script setup lang="ts">
import type { Store } from '#shared/schemas/stores'
import type { NextOpening } from '#shared/utils/openingHours'
import { resolveStoreOpeningStatus } from '#shared/utils/openingHours'
import { buildStoreMapUrl } from '#shared/utils/mapLink'
import { formatStoreAddressLines } from '#shared/utils/storeAddress'

const props = defineProps<{
  item: Store
  index?: number
}>()

const { t } = useI18n()
const now = useStoreClock()

const openingState = computed(() =>
  resolveStoreOpeningStatus(props.item.openingHours, new Date(now.value)),
)

const statusClass = computed(() => `item-card__status--${openingState.value.status}`)

const statusText = computed(() => {
  switch (openingState.value.status) {
    case 'open':
      return t('storeCard.statusOpen')
    case 'closed':
      return t('storeCard.statusClosed')
    default:
      return t('storeCard.statusUnknown')
  }
})

const addressLines = computed(() =>
  formatStoreAddressLines(props.item.location?.address),
)

const websiteUrl = computed(() => {
  const raw = props.item.websiteURL?.trim()
  if (!raw) {
    return null
  }

  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return raw
  }
  catch {
    return null
  }
})

const mapUrl = computed(() => buildStoreMapUrl(props.item.location))

function weekdayLabel(weekday: NextOpening['weekday']): string {
  return t(`storeCard.weekdays.${weekday}`)
}

const nextOpeningText = computed(() => {
  const nextOpening = openingState.value.nextOpening
  if (!nextOpening) {
    return null
  }

  if (nextOpening.dayOffset === 0) {
    return t('storeCard.opensToday', { time: nextOpening.time })
  }

  if (nextOpening.dayOffset === 1) {
    return t('storeCard.opensTomorrow', { time: nextOpening.time })
  }

  return t('storeCard.opensLater', {
    weekday: weekdayLabel(nextOpening.weekday),
    time: nextOpening.time,
  })
})
</script>

<template>
  <article class="item-card">
    <div class="item-card__header">
      <h2 class="item-card__name">
        {{ item.name }}
      </h2>
      <p class="item-card__status" :class="statusClass">
        {{ statusText }}
      </p>
    </div>

    <address v-if="addressLines.length" class="item-card__address">
      <span
        v-for="line in addressLines"
        :key="line"
        class="item-card__address-line"
      >
        {{ line }}
      </span>
    </address>

    <p v-if="nextOpeningText" class="item-card__next-opening">
      {{ nextOpeningText }}
    </p>

    <div v-if="websiteUrl || mapUrl" class="item-card__links">
      <a
        v-if="websiteUrl"
        class="item-card__link item-card__website"
        :href="websiteUrl"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ t('storeCard.website') }}
      </a>
      <a
        v-if="mapUrl"
        class="item-card__link item-card__map"
        :href="mapUrl"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ t('storeCard.map') }}
      </a>
    </div>
  </article>
</template>

<style scoped>
.item-card {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background-color: var(--color-bg);
}

.item-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.item-card__name {
  margin: 0;
}

.item-card__status {
  display: inline-flex;
  align-items: center;
  margin: 0;
  padding: var(--space-1) var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-support);
  color: var(--color-text-support);
  font-size: var(--text-support);
  font-weight: var(--font-weight-bold);
  line-height: var(--leading-support);
  white-space: nowrap;
}

.item-card__status--open {
  border-color: var(--color-positive);
  background-color: var(--color-bg);
  background-color: color-mix(in srgb, var(--color-positive) 12%, var(--color-bg));
  color: var(--color-positive);
}

.item-card__address {
  display: flex;
  flex-direction: column;
  font-style: normal;
  font-size: var(--text-support);
  line-height: var(--leading-support);
  color: var(--color-text-support);
}

.item-card__next-opening {
  margin: 0;
  font-size: var(--text-support);
  line-height: var(--leading-support);
  color: var(--color-text);
}

.item-card__links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-4);
}

.item-card__link {
  color: var(--color-text);
  font-weight: var(--font-weight-bold);
  text-underline-offset: 2px;
}

.item-card__link:hover {
  color: var(--color-text-support);
}

.item-card__link:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}
</style>
