import type { H3Event } from 'h3'
import { describe, expect, it } from 'vitest'
import { paginate } from './paginate'

function eventWithQuery(query: string): H3Event {
  return { path: `/api/stores${query}` } as unknown as H3Event
}

const dataset = Array.from({ length: 25 }, (_, index) => index + 1)

describe('paginate', () => {
  it('defaults to page 1 and 10 items per page', () => {
    expect(paginate(eventWithQuery(''), dataset)).toEqual({
      items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      total: 25,
      page: 1,
      perPage: 10,
    })
  })

  it('slices the requested page and keeps a partial last page', () => {
    expect(paginate(eventWithQuery('?page=3&perPage=10'), dataset)).toEqual({
      items: [21, 22, 23, 24, 25],
      total: 25,
      page: 3,
      perPage: 10,
    })
  })

  it('uses the first value when query parameters repeat', () => {
    const result = paginate(eventWithQuery('?page=2&page=3&perPage=4&perPage=5'), dataset)

    expect(result.page).toBe(2)
    expect(result.perPage).toBe(4)
    expect(result.items).toEqual([5, 6, 7, 8])
  })

  it.each([
    ['non-numeric page', '?page=abc'],
    ['zero page', '?page=0'],
    ['negative page', '?page=-2'],
    ['empty page', '?page='],
    ['infinite page', '?page=Infinity'],
  ])('normalizes %s to page 1', (_label, query) => {
    expect(paginate(eventWithQuery(query), dataset).page).toBe(1)
  })

  it('floors decimal page and perPage values', () => {
    const result = paginate(eventWithQuery('?page=2.9&perPage=4.8'), dataset)

    expect(result.page).toBe(2)
    expect(result.perPage).toBe(4)
    expect(result.items).toEqual([5, 6, 7, 8])
  })

  it.each([
    ['non-numeric', '?perPage=abc', 10],
    ['empty', '?perPage=', 10],
    ['whitespace', '?perPage=%20%20', 10],
    ['zero', '?perPage=0', 1],
    ['negative', '?perPage=-5', 1],
    ['above 100', '?perPage=250', 25],
    ['above 100 but dataset larger', '?perPage=250', 100],
  ])('clamps %s perPage', (_label, query, expected) => {
    const data = expected === 100
      ? Array.from({ length: 150 }, (_, index) => index)
      : dataset

    expect(paginate(eventWithQuery(query), data).perPage).toBe(expected)
  })

  it('clamps perPage to the dataset size when the dataset is small', () => {
    const result = paginate(eventWithQuery('?perPage=10'), [1, 2, 3])

    expect(result).toEqual({
      items: [1, 2, 3],
      total: 3,
      page: 1,
      perPage: 3,
    })
  })

  it('clamps an out-of-range high page to the last page', () => {
    const result = paginate(eventWithQuery('?page=999&perPage=10'), dataset)

    expect(result.page).toBe(3)
    expect(result.items).toEqual([21, 22, 23, 24, 25])
  })

  it('handles an empty dataset', () => {
    expect(paginate(eventWithQuery('?page=5&perPage=5'), [])).toEqual({
      items: [],
      total: 0,
      page: 1,
      perPage: 1,
    })
  })
})
