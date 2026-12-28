<script setup lang="ts">
import type { StoreSuggestion } from '#shared/schemas/stores'
import { searchConfig } from '#shared/config/search'
import { normalizeSearchQuery } from '#shared/utils/storeSearch'
import { formatStoreAddressLines } from '#shared/utils/storeAddress'

type SuggestionsStatus = 'idle' | 'loading' | 'loaded' | 'error'

const props = withDefaults(
  defineProps<{
    modelValue: string
    suggestions?: StoreSuggestion[]
    suggestionsStatus?: SuggestionsStatus
  }>(),
  {
    suggestions: () => [],
    suggestionsStatus: 'loaded',
  },
)

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'select', suggestion: StoreSuggestion): void
  (event: 'clear'): void
}>()

const { t } = useI18n()
const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const isOpen = ref(false)
const activeIndex = ref(-1)

const normalizedQuery = computed(() => normalizeSearchQuery(props.modelValue))

const hasEnoughCharacters = computed(
  () => normalizedQuery.value.length >= searchConfig.minSuggestQueryLength,
)

const canShowDropdown = computed(
  () =>
    isOpen.value
    && hasEnoughCharacters.value
    && props.suggestionsStatus === 'loaded',
)

const activeOptionId = computed(() => {
  if (!canShowDropdown.value || activeIndex.value < 0) {
    return undefined
  }

  return optionId(activeIndex.value)
})

function optionId(index: number): string {
  return `store-search-option-${index}`
}

function openDropdown() {
  if (hasEnoughCharacters.value) {
    isOpen.value = true
  }
}

function closeDropdown() {
  isOpen.value = false
  activeIndex.value = -1
}

function handleInput(event: Event) {
  const target = event.target as HTMLInputElement
  emit('update:modelValue', target.value.slice(0, searchConfig.maxQueryLength))
  activeIndex.value = -1
  isOpen.value = true
}

function handleFocus() {
  openDropdown()
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (isOpen.value) {
      event.preventDefault()
      closeDropdown()
    }
    return
  }

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (!hasEnoughCharacters.value) {
      return
    }

    event.preventDefault()
    if (!isOpen.value) {
      isOpen.value = true
      activeIndex.value = -1
    }

    if (props.suggestions.length === 0) {
      return
    }

    if (event.key === 'ArrowDown') {
      activeIndex.value = (activeIndex.value + 1) % props.suggestions.length
    }
    else {
      activeIndex.value = activeIndex.value <= 0
        ? props.suggestions.length - 1
        : activeIndex.value - 1
    }
    return
  }

  if (event.key === 'Enter' && canShowDropdown.value && activeIndex.value >= 0) {
    const suggestion = props.suggestions[activeIndex.value]
    if (suggestion) {
      event.preventDefault()
      selectSuggestion(suggestion)
    }
  }
}

function selectSuggestion(suggestion: StoreSuggestion) {
  closeDropdown()
  emit('select', suggestion)
}

function handleClear() {
  closeDropdown()
  emit('clear')
  input.value?.focus()
}

function handleDocumentClick(event: MouseEvent) {
  if (!isOpen.value) {
    return
  }

  const target = event.target
  if (target instanceof Node && !root.value?.contains(target)) {
    closeDropdown()
  }
}

const suggestionRows = computed(() =>
  props.suggestions.map(suggestion => ({
    suggestion,
    address: formatStoreAddressLines(suggestion.address).join(', '),
  })),
)

defineExpose({
  focusInput: () => input.value?.focus(),
})

watch(
  () => props.modelValue,
  (value) => {
    if (normalizeSearchQuery(value).length < searchConfig.minSuggestQueryLength) {
      closeDropdown()
    }
  },
)

watch(
  () => props.suggestions,
  (nextSuggestions) => {
    if (activeIndex.value >= nextSuggestions.length) {
      activeIndex.value = -1
    }
  },
)

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
})
</script>

<template>
  <div ref="root" class="store-search">
    <div class="store-search__field">
      <svg class="store-search__icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2" />
        <path d="m15.5 15.5 4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>

      <input
        id="storeSearch"
        ref="input"
        class="store-search__input"
        type="search"
        role="combobox"
        name="storeSearch"
        autocomplete="off"
        :maxlength="searchConfig.maxQueryLength"
        aria-autocomplete="list"
        :aria-label="t('storeSearch.label')"
        :placeholder="t('storeSearch.placeholder')"
        :aria-expanded="canShowDropdown ? 'true' : 'false'"
        aria-controls="store-search-listbox"
        :aria-activedescendant="activeOptionId"
        :value="modelValue"
        @input="handleInput"
        @focus="handleFocus"
        @keydown="handleKeydown"
      >

      <button
        v-if="modelValue"
        type="button"
        class="store-search__clear"
        :aria-label="t('storeSearch.clear')"
        @click="handleClear"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="m6 6 12 12M18 6 6 18"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </div>

    <div v-if="canShowDropdown" class="store-search__dropdown">
      <ul
        id="store-search-listbox"
        role="listbox"
        class="store-search__listbox"
        :aria-label="t('storeSearch.suggestionsLabel')"
      >
        <template v-if="suggestionRows.length">
          <li
            v-for="(row, index) in suggestionRows"
            :id="optionId(index)"
            :key="`${row.suggestion.storeId}-${index}`"
            role="option"
            class="store-search__option"
            :class="{ 'store-search__option--active': index === activeIndex }"
            :aria-selected="index === activeIndex ? 'true' : 'false'"
            @mousedown.prevent
            @click="selectSuggestion(row.suggestion)"
          >
            <span class="store-search__option-name">{{ row.suggestion.name }}</span>
            <span v-if="row.address" class="store-search__option-address">
              {{ row.address }}
            </span>
          </li>
        </template>
        <li v-else role="presentation">
          <p role="status" class="store-search__no-results">
            {{ t('storeSearch.noResults') }}
          </p>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.store-search {
  position: relative;
  width: 100%;
  max-width: 650px;
  margin-bottom: var(--space-6);
}

.store-search__field {
  display: flex;
  align-items: center;
  height: var(--size-touch-target);
  padding-left: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-support);
}

.store-search__field:focus-within {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.store-search__icon {
  flex: none;
  width: 24px;
  height: 24px;
  color: var(--color-text);
}

.store-search__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 var(--space-3);
  border: 0;
  background: transparent;
  color: var(--color-text);
  font-family: inherit;
  font-size: var(--text-body);
  line-height: var(--leading-body);
  appearance: none;
}

.store-search__input:focus {
  outline: none;
}

.store-search__input::placeholder {
  color: var(--color-text-support);
  opacity: 1;
}

.store-search__input::-webkit-search-cancel-button {
  display: none;
}

.store-search__clear {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--size-touch-target);
  height: var(--size-touch-target);
  padding: 0;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
}

.store-search__clear svg {
  width: 18px;
  height: 18px;
}

.store-search__clear:hover {
  background-color: var(--color-bg);
}

.store-search__clear:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: -4px;
}

.store-search__dropdown {
  position: absolute;
  top: calc(100% + var(--space-1));
  right: 0;
  left: 0;
  z-index: 20;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background-color: var(--color-bg);
  box-shadow: 0 5px 10px rgb(0 0 0 / 15%);
}

.store-search__listbox {
  margin: 0;
  padding: var(--space-1) 0;
  list-style: none;
}

.store-search__option {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-4);
  cursor: pointer;
}

.store-search__option:hover,
.store-search__option--active {
  background-color: var(--color-bg-highlight);
}

.store-search__option-name {
  color: var(--color-text);
  font-weight: var(--font-weight-bold);
  line-height: var(--leading-body);
}

.store-search__option-address {
  color: var(--color-text-support);
  font-size: var(--text-support);
  line-height: var(--leading-support);
}

.store-search__no-results {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-support);
  font-size: var(--text-support);
  line-height: var(--leading-support);
}
</style>
