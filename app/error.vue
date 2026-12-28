<script setup lang="ts">
import type { NuxtError } from '#app'

defineProps<{ error: NuxtError }>()

const { t } = useI18n()

function handleError() {
  clearError({ redirect: '/' })
}
</script>

<template>
  <main class="error-page">
    <h1 class="error-page__title">
      {{ t('error.title') }}
    </h1>
    <p class="error-page__description">
      {{ t('error.description') }}
    </p>
    <button type="button" class="error-page__button" @click="handleError">
      {{ t('error.backHome') }}
    </button>
  </main>
</template>

<style scoped>
.error-page {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-4);
  width: 100%;
  max-width: 1600px;
  margin: 0 auto;
  padding: var(--space-8);
}

.error-page__title {
  font-size: var(--text-h1);
  line-height: var(--leading-h1);
}

.error-page__description {
  margin: 0;
  color: var(--color-text-support);
}

.error-page__button {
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

.error-page__button:hover {
  background-color: var(--color-brand-primary-hover);
}

.error-page__button:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}
</style>
