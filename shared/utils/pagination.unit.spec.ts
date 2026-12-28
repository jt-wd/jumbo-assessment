import { describe, expect, it } from 'vitest'
import { firstQueryValue, isCanonicalPageQuery, parsePageQuery, parsePerPageQuery } from './pagination'

describe('firstQueryValue', () => {
  it('returns the first value for repeated query parameters and ignores missing values', () => {
    expect(firstQueryValue(['2', '3'])).toBe('2')
    expect(firstQueryValue(4)).toBe('4')
    expect(firstQueryValue(undefined)).toBeUndefined()
    expect(firstQueryValue(null)).toBeUndefined()
  })
})

describe('parsePageQuery', () => {
  it.each([
    ['missing', undefined, 1],
    ['valid page', '2', 2],
    ['repeated values', ['2', '3'], 2],
    ['fractional value', '2.9', 2],
    ['zero', '0', 1],
    ['negative', '-2', 1],
    ['non-numeric', 'abc', 1],
    ['infinite', 'Infinity', 1],
  ])('normalizes %s', (_label, raw, expected) => {
    expect(parsePageQuery(raw)).toBe(expected)
  })
})

describe('parsePerPageQuery', () => {
  it.each([
    ['missing', undefined, 25, 10],
    ['non-numeric', 'abc', 25, 10],
    ['whitespace', '  ', 25, 10],
    ['zero', '0', 25, 1],
    ['negative', '-5', 25, 1],
    ['fractional', '4.8', 25, 4],
    ['above 100', '250', 150, 100],
    ['above 100 for small dataset', '250', 25, 25],
  ])('normalizes %s', (_label, raw, datasetSize, expected) => {
    expect(parsePerPageQuery(raw, datasetSize)).toBe(expected)
  })
})

describe('isCanonicalPageQuery', () => {
  it('treats a missing query as canonical page 1 and requires explicit values above 1', () => {
    expect(isCanonicalPageQuery(undefined, 1)).toBe(true)
    expect(isCanonicalPageQuery('1', 1)).toBe(false)
    expect(isCanonicalPageQuery('2', 2)).toBe(true)
    expect(isCanonicalPageQuery(['2', '3'], 2)).toBe(false)
  })
})
