import type { Store, StoreSuggestion } from '../schemas/stores'
import { searchConfig } from '../config/search'
import { firstQueryValue } from './pagination'

export function normalizeSearchQuery(value: unknown): string {
  const raw = firstQueryValue(value)
  if (raw === undefined) {
    return ''
  }

  const collapsed = raw.replace(/\s+/g, ' ').trim()
  if (collapsed.length <= searchConfig.maxQueryLength) {
    return collapsed
  }

  return collapsed.slice(0, searchConfig.maxQueryLength).trim()
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
}

function tokenizeSearchQuery(normalizedQuery: string): string[] {
  const normalized = normalizeSearchText(normalizedQuery)
  return normalized === '' ? [] : normalized.split(' ').filter(Boolean)
}

function storeSearchValues(store: Store): string[] {
  const address = store.location?.address
  return [store.name, address?.street, address?.postalCode, address?.city]
    .filter((value): value is string => typeof value === 'string')
    .map(normalizeSearchText)
}

function storeMatchesTokens(store: Store, tokens: string[]): boolean {
  const values = storeSearchValues(store)
  return tokens.every(token => values.some(value => value.includes(token)))
}

export function filterStores<T extends Store>(stores: readonly T[], query: unknown): T[] {
  const normalized = normalizeSearchQuery(query)
  if (normalized.length < searchConfig.minFilterQueryLength) {
    return [...stores]
  }

  const tokens = tokenizeSearchQuery(normalized)
  return stores.filter(store => storeMatchesTokens(store, tokens))
}

export function rankStoreSuggestions<T extends Store>(
  stores: readonly T[],
  query: unknown,
): T[] {
  const normalized = normalizeSearchQuery(query)
  if (normalized.length < searchConfig.minSuggestQueryLength) {
    return []
  }

  const tokens = tokenizeSearchQuery(normalized)
  const normalizedNameQuery = normalizeSearchText(normalized)
  const prefixMatches: T[] = []
  const nameMatches: T[] = []
  const addressMatches: T[] = []

  for (const store of stores) {
    if (!storeMatchesTokens(store, tokens)) {
      continue
    }

    const name = normalizeSearchText(store.name)
    if (tokens.every(token => name.includes(token))) {
      if (name.startsWith(normalizedNameQuery)) {
        prefixMatches.push(store)
      }
      else {
        nameMatches.push(store)
      }
    }
    else {
      addressMatches.push(store)
    }
  }

  return [...prefixMatches, ...nameMatches, ...addressMatches].slice(0, searchConfig.maxSuggestions)
}

export function toStoreSuggestion(store: Store): StoreSuggestion {
  const suggestion: StoreSuggestion = {
    storeId: store.storeId,
    name: store.name,
  }

  const address = store.location?.address
  if (!address) {
    return suggestion
  }

  const mappedAddress: NonNullable<StoreSuggestion['address']> = {}
  if (address.street !== undefined) {
    mappedAddress.street = address.street
  }
  if (address.houseNumber !== undefined) {
    mappedAddress.houseNumber = address.houseNumber
  }
  if (address.postalCode !== undefined) {
    mappedAddress.postalCode = address.postalCode
  }
  if (address.city !== undefined) {
    mappedAddress.city = address.city
  }

  if (Object.keys(mappedAddress).length > 0) {
    suggestion.address = mappedAddress
  }

  return suggestion
}

export function suggestStores(
  stores: readonly Store[],
  query: unknown,
): StoreSuggestion[] {
  return rankStoreSuggestions(stores, query).map(toStoreSuggestion)
}

export function isCanonicalSearchQuery(raw: unknown, normalized: string): boolean {
  return normalized === '' ? raw === undefined : raw === normalized
}
