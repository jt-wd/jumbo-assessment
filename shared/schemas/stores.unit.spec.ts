import { describe, expect, it } from 'vitest'
import storeData from '../../data/jumbo-store-data.json'
import { storeSchema, storeSuggestionsResponseSchema, storesResponseSchema } from './stores'

describe('storeSchema', () => {
  it('accepts every store in the real dataset', () => {
    for (const store of storeData.stores) {
      const result = storeSchema.safeParse(store)
      expect(result.success, `store ${(store as { storeId: string }).storeId} should be valid`).toBe(true)
    }
  })

  it('accepts a minimal store with optional fields missing', () => {
    const result = storeSchema.safeParse({
      storeId: '1',
      name: 'Jumbo Test',
      complexNumber: 123,
    })

    expect(result.success).toBe(true)
  })

  it('accepts empty and partial opening hours and absent websiteURL', () => {
    const result = storeSchema.safeParse({
      storeId: '1',
      name: 'Jumbo Test',
      complexNumber: 123,
      openingHours: {
        monday: {},
        tuesday: { closesAt: '00:01+01:00' },
      },
    })

    expect(result.success).toBe(true)
  })

  it('preserves unknown fields', () => {
    const result = storeSchema.safeParse({
      storeId: '1',
      name: 'Jumbo Test',
      complexNumber: 123,
      customField: { nested: true },
      facilities: { customFacility: 'yes' },
    })

    expect(result.success).toBe(true)
    expect(result.data).toMatchObject({
      customField: { nested: true },
      facilities: { customFacility: 'yes' },
    })
  })

  it.each([
    ['missing name', { storeId: '1', complexNumber: 123 }],
    ['non-string storeId', { storeId: 1, name: 'Jumbo', complexNumber: 123 }],
    ['non-numeric complexNumber', { storeId: '1', name: 'Jumbo', complexNumber: '123' }],
    ['wrong websiteURL type', { storeId: '1', name: 'Jumbo', complexNumber: 123, websiteURL: 42 }],
    ['wrong attraction field type', {
      storeId: '1',
      name: 'Jumbo',
      complexNumber: 123,
      facilities: { wifi: 'yes' },
    }],
    ['wrong opening-hours value type', {
      storeId: '1',
      name: 'Jumbo',
      complexNumber: 123,
      openingHours: { monday: { opensAt: 800 } },
    }],
  ])('rejects malformed store: %s', (_label, store) => {
    expect(storeSchema.safeParse(store).success).toBe(false)
  })
})

describe('storesResponseSchema', () => {
  const store = storeData.stores[0]

  it('accepts a valid response slice', () => {
    const result = storesResponseSchema.safeParse({
      items: [store],
      total: storeData.stores.length,
      page: 1,
      perPage: 6,
    })

    expect(result.success).toBe(true)
  })

  it('accepts a response where perPage matches a small total', () => {
    const result = storesResponseSchema.safeParse({
      items: [store],
      total: 1,
      page: 1,
      perPage: 1,
    })

    expect(result.success).toBe(true)
  })

  it.each([
    ['negative total', { items: [], total: -1, page: 1, perPage: 1 }],
    ['zero page', { items: [], total: 0, page: 0, perPage: 1 }],
    ['fractional page', { items: [], total: 10, page: 1.5, perPage: 5 }],
    ['perPage above 100', { items: [], total: 500, page: 1, perPage: 101 }],
    ['perPage above total for small datasets', { items: [store], total: 1, page: 1, perPage: 6 }],
    ['perPage above 1 for empty datasets', { items: [], total: 0, page: 1, perPage: 6 }],
    ['invalid item', { items: [{ storeId: '1' }], total: 1, page: 1, perPage: 1 }],
    ['missing items', { total: 0, page: 1, perPage: 1 }],
  ])('rejects malformed response: %s', (_label, response) => {
    expect(storesResponseSchema.safeParse(response).success).toBe(false)
  })
})

describe('storeSuggestionsResponseSchema', () => {
  it('accepts suggestions with and without an address', () => {
    const result = storeSuggestionsResponseSchema.safeParse({
      suggestions: [
        {
          storeId: '3126',
          name: 'Jumbo Eindhoven Nederlandplein',
          address: {
            street: 'Nederlandplein',
            houseNumber: '103',
            postalCode: '5628AJ',
            city: 'EINDHOVEN',
          },
        },
        { storeId: '3127', name: 'Jumbo Zonder Adres' },
      ],
    })

    expect(result.success).toBe(true)
  })

  it('accepts an empty suggestions list', () => {
    expect(storeSuggestionsResponseSchema.safeParse({ suggestions: [] }).success).toBe(true)
  })

  it.each([
    ['missing suggestions', {}],
    ['non-array suggestions', { suggestions: 'none' }],
    ['missing storeId', { suggestions: [{ name: 'Jumbo' }] }],
    ['missing name', { suggestions: [{ storeId: '1' }] }],
    ['non-string street', { suggestions: [{ storeId: '1', name: 'Jumbo', address: { street: 12 } }] }],
    ['non-object address', { suggestions: [{ storeId: '1', name: 'Jumbo', address: 'straat' }] }],
  ])('rejects malformed suggestions response: %s', (_label, response) => {
    expect(storeSuggestionsResponseSchema.safeParse(response).success).toBe(false)
  })
})
