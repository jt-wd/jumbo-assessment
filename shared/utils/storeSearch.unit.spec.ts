import { describe, expect, it } from 'vitest'
import type { Store } from '../schemas/stores'
import { searchConfig } from '../config/search'
import {
  filterStores,
  isCanonicalSearchQuery,
  normalizeSearchQuery,
  rankStoreSuggestions,
  suggestStores,
} from './storeSearch'

function createStore(overrides: Partial<Store> & { storeId: string, name: string }): Store {
  return {
    complexNumber: 1,
    ...overrides,
  }
}

const stores: Store[] = [
  createStore({
    storeId: 'aa',
    name: 'Jumbo Eindhoven Nederlandplein',
    location: {
      address: {
        street: 'Nederlandplein',
        houseNumber: '103',
        postalCode: '5628AJ',
        city: 'EINDHOVEN',
      },
    },
  }),
  createStore({
    storeId: 'bb',
    name: 'Jumbo Eindhoven Boschdijk',
    location: {
      address: {
        street: 'Boschdijk',
        houseNumber: '200',
        postalCode: '5611AA',
        city: 'EINDHOVEN',
      },
    },
  }),
  createStore({
    storeId: 'cc',
    name: 'Jumbo Son en Breugel Nieuwstraat',
    location: {
      address: {
        street: 'Nieuwstraat',
        houseNumber: '12',
        postalCode: '5691AA',
        city: 'SON EN BREUGEL',
      },
    },
  }),
  createStore({
    storeId: 'dd',
    name: 'Jumbo Café Centrum',
    location: {
      address: {
        street: 'Plein',
        houseNumber: '1',
        postalCode: '1000AA',
        city: 'AMSTERDAM',
      },
    },
  }),
]

describe('normalizeSearchQuery', () => {
  it('trims, collapses whitespace, and preserves casing', () => {
    expect(normalizeSearchQuery('  Jumbo   Eindhoven  ')).toBe('Jumbo Eindhoven')
  })

  it('uses the first value for repeated query parameters and ignores missing values', () => {
    expect(normalizeSearchQuery(['first', 'second'])).toBe('first')
    expect(normalizeSearchQuery(undefined)).toBe('')
    expect(normalizeSearchQuery(null)).toBe('')
    expect(normalizeSearchQuery(42)).toBe('42')
  })

  it('returns an empty string for blank input', () => {
    expect(normalizeSearchQuery('   ')).toBe('')
  })

  it('caps the query at the configured maximum length', () => {
    const long = 'a'.repeat(searchConfig.maxQueryLength + 20)
    expect(normalizeSearchQuery(long)).toHaveLength(searchConfig.maxQueryLength)
  })
})

describe('isCanonicalSearchQuery', () => {
  it('treats a missing query as canonical when empty and requires exact strings otherwise', () => {
    expect(isCanonicalSearchQuery(undefined, '')).toBe(true)
    expect(isCanonicalSearchQuery('eindhoven', '')).toBe(false)
    expect(isCanonicalSearchQuery('eindhoven', 'eindhoven')).toBe(true)
    expect(isCanonicalSearchQuery(' Eindhoven ', 'Eindhoven')).toBe(false)
    expect(isCanonicalSearchQuery(['a', 'b'], 'a')).toBe(false)
    expect(isCanonicalSearchQuery(undefined, 'a')).toBe(false)
  })
})

describe('filterStores', () => {
  it('returns all stores for an empty query', () => {
    expect(filterStores(stores, undefined).map(store => store.storeId)).toEqual(['aa', 'bb', 'cc', 'dd'])
    expect(filterStores(stores, '   ').map(store => store.storeId)).toEqual(['aa', 'bb', 'cc', 'dd'])
  })

  it('matches store names case-insensitively and ignores diacritics', () => {
    expect(filterStores(stores, 'cafe').map(store => store.storeId)).toEqual(['dd'])
    expect(filterStores(stores, 'CAFÉ').map(store => store.storeId)).toEqual(['dd'])
  })

  it('matches city, street, and postal code fields', () => {
    expect(filterStores(stores, 'amsterdam').map(store => store.storeId)).toEqual(['dd'])
    expect(filterStores(stores, 'boschdijk').map(store => store.storeId)).toEqual(['bb'])
    expect(filterStores(stores, '5628').map(store => store.storeId)).toEqual(['aa'])
    expect(filterStores(stores, '5628 aj').map(store => store.storeId)).toEqual(['aa'])
  })

  it('requires every token to match across possibly different fields', () => {
    expect(filterStores(stores, 'eindhoven plein').map(store => store.storeId)).toEqual(['aa'])
    expect(filterStores(stores, 'eindhoven amsterdam')).toEqual([])
  })

  it('preserves dataset order and matches from one character', () => {
    expect(filterStores(stores, 'jumbo').map(store => store.storeId)).toEqual(['aa', 'bb', 'cc', 'dd'])
    expect(filterStores(stores, 'f').map(store => store.storeId)).toEqual(['dd'])
  })

  it('returns no stores when nothing matches', () => {
    expect(filterStores(stores, 'nonexistent')).toEqual([])
  })
})

describe('rankStoreSuggestions', () => {
  it('returns no suggestions below the minimum suggestion length', () => {
    expect(rankStoreSuggestions(stores, 'ei')).toEqual([])
    expect(suggestStores(stores, 'ei')).toEqual([])
  })

  it('returns suggestions from the configured minimum length', () => {
    expect(rankStoreSuggestions(stores, 'e in').length).toBeGreaterThan(0)
  })

  it('ranks name-prefix matches before name-substring matches and address-only matches', () => {
    const fixtures = [
      createStore({
        storeId: 'address-only',
        name: 'Jumbo Other',
        location: { address: { street: 'Eindweg' } },
      }),
      createStore({
        storeId: 'name-substring',
        name: 'Jumbo Midden-Eind',
      }),
      createStore({
        storeId: 'name-prefix',
        name: 'Jumbo Eindhoven',
      }),
    ]

    expect(rankStoreSuggestions(fixtures, 'jumbo eind').map(store => store.storeId)).toEqual([
      'name-prefix',
      'name-substring',
      'address-only',
    ])
  })

  it('keeps dataset order for name matches that are not a name prefix', () => {
    const ranked = rankStoreSuggestions(stores, 'eind')

    expect(ranked.map(store => store.storeId)).toEqual(['aa', 'bb'])
  })

  it('ranks name matches before address-only matches', () => {
    const fixtures = [
      createStore({
        storeId: 'address-only',
        name: 'Jumbo Other',
        location: { address: { street: 'Pleinweg', city: 'UTRECHT' } },
      }),
      createStore({
        storeId: 'name-match',
        name: 'Jumbo Middenplein',
      }),
      createStore({
        storeId: 'name-prefix',
        name: 'Jumbo Plein',
      }),
    ]

    expect(rankStoreSuggestions(fixtures, 'jumbo plein').map(store => store.storeId)).toEqual([
      'name-prefix',
      'name-match',
      'address-only',
    ])
  })

  it('preserves dataset order within a tier and caps at the maximum suggestions', () => {
    const many = Array.from({ length: 8 }, (_, index) =>
      createStore({ storeId: `s${index}`, name: `Jumbo Eindhoven ${index}` }))

    const ranked = rankStoreSuggestions(many, 'eind')

    expect(ranked).toHaveLength(searchConfig.maxSuggestions)
    expect(ranked.map(store => store.storeId)).toEqual(['s0', 's1', 's2', 's3', 's4'])
  })

  it('matches multi-token queries and ignores diacritics', () => {
    expect(rankStoreSuggestions(stores, 'jumbo cafe').map(store => store.storeId)).toEqual(['dd'])
  })
})

describe('suggestStores', () => {
  it('treats missing, blank, repeated, and short queries as designed', () => {
    expect(suggestStores(stores, undefined)).toEqual([])
    expect(suggestStores(stores, '   ')).toEqual([])
    expect(suggestStores(stores, ['eindhoven', 'amsterdam'])).toHaveLength(2)
  })

  it('maps stores to lightweight suggestions with available address fields', () => {
    const suggestions = suggestStores(stores, 'nederlandplein')

    expect(suggestions).toEqual([
      {
        storeId: 'aa',
        name: 'Jumbo Eindhoven Nederlandplein',
        address: {
          street: 'Nederlandplein',
          houseNumber: '103',
          postalCode: '5628AJ',
          city: 'EINDHOVEN',
        },
      },
    ])
  })

  it('omits the address when a store has none and omits undefined address fields', () => {
    const noAddress = createStore({ storeId: 'no-address', name: 'Jumbo Zonder Adres' })
    const partialAddress = createStore({
      storeId: 'partial-address',
      name: 'Jumbo Gedeeltelijk Adres',
      location: { address: { city: 'LEIDEN' } },
    })

    expect(suggestStores([noAddress], 'zonder')).toEqual([
      { storeId: 'no-address', name: 'Jumbo Zonder Adres' },
    ])
    expect(suggestStores([partialAddress], 'gedeeltelijk')).toEqual([
      {
        storeId: 'partial-address',
        name: 'Jumbo Gedeeltelijk Adres',
        address: { city: 'LEIDEN' },
      },
    ])
  })
})
