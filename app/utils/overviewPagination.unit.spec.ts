import { describe, expect, it } from 'vitest'
import { buildPageSlots, sanitizeOverviewPagination } from './overviewPagination'

describe('buildPageSlots', () => {
  it('lists every page up to seven pages', () => {
    expect(buildPageSlots(1, 1)).toEqual([1])
    expect(buildPageSlots(7, 4)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('shows ellipsis windows near the start, middle and end', () => {
    expect(buildPageSlots(10, 3)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 10])
    expect(buildPageSlots(10, 5)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 10])
    expect(buildPageSlots(10, 9)).toEqual([1, 2, 'ellipsis', 8, 9, 10])
  })
})

describe('sanitizeOverviewPagination', () => {
  it('sanitizes invalid and out-of-range props with warnings', () => {
    const result = sanitizeOverviewPagination({
      items: ['a', 'b'],
      total: 1,
      perPage: Number.NaN,
      page: 2.8,
    })

    expect(result.items).toEqual(['a', 'b'])
    expect(result.total).toBe(2)
    expect(result.perPage).toBe(2)
    expect(result.totalPages).toBe(1)
    expect(result.currentPage).toBe(1)
    expect(result.pageSlots).toEqual([1])
    expect(result.warnings.length).toBeGreaterThan(0)
  })

  it('falls back to an empty list for non-array items', () => {
    const result = sanitizeOverviewPagination({
      items: 'not-an-array',
      total: 3,
      perPage: 10,
      page: 1,
    })

    expect(result.items).toEqual([])
    expect(result.total).toBe(3)
    expect(result.warnings).toEqual([
      '"items" must be an array; received string. Falling back to an empty list.',
    ])
  })

  it('clamps perPage to the sanitized total and 100', () => {
    expect(sanitizeOverviewPagination({
      items: [],
      total: 3,
      perPage: 100,
      page: 1,
    }).perPage).toBe(3)

    expect(sanitizeOverviewPagination({
      items: [],
      total: 500,
      perPage: 250,
      page: 1,
    }).perPage).toBe(100)
  })
})
