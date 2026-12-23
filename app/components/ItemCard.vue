<script setup lang="ts">
const props = defineProps<{
  item: unknown
  index?: number
}>()

const serializedItem = computed(() => JSON.stringify(props.item, null, 2) ?? '')
</script>

<template>
  <article class="item-card">
    <pre class="item-card__json">{{ serializedItem }}</pre>
  </article>
</template>

<style scoped>
.item-card {
  box-sizing: border-box;
  width: 100%;
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background-color: var(--color-bg);
  overflow: auto;
}

.item-card__json {
  max-height: 24rem;
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  font-size: var(--text-support);
  line-height: var(--leading-support);
  white-space: pre;
  overflow: auto;
}
</style>
