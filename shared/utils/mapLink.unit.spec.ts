import { describe, expect, it } from 'vitest'
import { buildStoreMapUrl } from './mapLink'

describe('buildStoreMapUrl', () => {
  it('builds a map search URL from valid coordinates', () => {
    expect(buildStoreMapUrl({ latitude: 51.479272, longitude: 5.46338 }))
      .toBe('https://www.google.com/maps/search/?api=1&query=51.479272,5.46338')
  })

  it('accepts zero and boundary coordinates', () => {
    expect(buildStoreMapUrl({ latitude: 0, longitude: 0 }))
      .toBe('https://www.google.com/maps/search/?api=1&query=0,0')
    expect(buildStoreMapUrl({ latitude: -90, longitude: 180 }))
      .toBe('https://www.google.com/maps/search/?api=1&query=-90,180')
    expect(buildStoreMapUrl({ latitude: 90, longitude: -180 }))
      .toBe('https://www.google.com/maps/search/?api=1&query=90,-180')
  })

  it('returns null when coordinates are missing', () => {
    expect(buildStoreMapUrl(undefined)).toBeNull()
    expect(buildStoreMapUrl({})).toBeNull()
    expect(buildStoreMapUrl({ latitude: 51.479272 })).toBeNull()
    expect(buildStoreMapUrl({ longitude: 5.46338 })).toBeNull()
  })

  it('returns null when coordinates are not finite or out of range', () => {
    expect(buildStoreMapUrl({ latitude: Number.NaN, longitude: 5.46338 })).toBeNull()
    expect(buildStoreMapUrl({ latitude: 51.479272, longitude: Number.POSITIVE_INFINITY })).toBeNull()
    expect(buildStoreMapUrl({ latitude: 90.0001, longitude: 5.46338 })).toBeNull()
    expect(buildStoreMapUrl({ latitude: -90.0001, longitude: 5.46338 })).toBeNull()
    expect(buildStoreMapUrl({ latitude: 51.479272, longitude: 180.0001 })).toBeNull()
    expect(buildStoreMapUrl({ latitude: 51.479272, longitude: -180.0001 })).toBeNull()
  })
})
