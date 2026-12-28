import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import type { Store } from '#shared/schemas/stores'
import StoreCard from '~/components/StoreCard.vue'

type OpeningHours = NonNullable<Store['openingHours']>

const fullWeek: OpeningHours = {
  monday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
  tuesday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
  wednesday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
  thursday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
  friday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
  saturday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
  sunday: { opensAt: '10:00+01:00', closesAt: '20:00+01:00' },
}

function createStore(overrides: Partial<Store> = {}): Store {
  return {
    storeId: '3126',
    name: 'Jumbo Eindhoven Nederlandplein',
    complexNumber: 33079,
    websiteURL: 'https://www.jumbo.com/winkel/eindhoven/jumbo-eindhoven-nederlandplein',
    location: {
      latitude: 51.479272,
      longitude: 5.46338,
      address: {
        street: 'Nederlandplein',
        houseNumber: '103',
        postalCode: '5628AJ',
        city: 'EINDHOVEN',
        state: 'Noord-Brabant',
        countryCode: 'NL',
      },
    },
    openingHours: fullWeek,
    ...overrides,
  } as Store
}

function useServerTime(iso: string) {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(iso))
}

const activeWrappers = new Set<{ unmount: () => void }>()

async function mountCard(store: Store) {
  const wrapper = await mountSuspended(StoreCard, {
    props: { item: store },
  })
  activeWrappers.add(wrapper)
  return wrapper
}

afterEach(() => {
  for (const wrapper of activeWrappers) {
    wrapper.unmount()
  }
  activeWrappers.clear()
  vi.useRealTimers()
})

describe('StoreCard', () => {
  it('renders the store name, address, website link and open status', async () => {
    // Monday 2026-01-05 08:30 CET.
    useServerTime('2026-01-05T07:30:00Z')

    const wrapper = await mountCard(createStore())

    expect(wrapper.find('h2').text()).toBe('Jumbo Eindhoven Nederlandplein')
    expect(wrapper.find('.item-card__address-line').exists()).toBe(true)
    expect(wrapper.findAll('.item-card__address-line').map(line => line.text())).toEqual([
      'Nederlandplein 103',
      '5628 AJ EINDHOVEN',
    ])
    expect(wrapper.find('.item-card__status').text()).toBe('Nu geopend')

    const link = wrapper.find('.item-card__website')
    expect(link.text()).toBe('Bezoek website')
    expect(link.attributes('href')).toBe('https://www.jumbo.com/winkel/eindhoven/jumbo-eindhoven-nederlandplein')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')

    const mapLink = wrapper.find('.item-card__map')
    expect(mapLink.text()).toBe('Bekijk op kaart')
    expect(mapLink.attributes('href')).toBe('https://www.google.com/maps/search/?api=1&query=51.479272,5.46338')
    expect(mapLink.attributes('target')).toBe('_blank')
    expect(mapLink.attributes('rel')).toBe('noopener noreferrer')
    expect(wrapper.find('.item-card__next-opening').exists()).toBe(false)
  })

  it('formats addresses without a house number and omits missing address parts', async () => {
    useServerTime('2026-01-05T07:30:00Z')

    const withoutHouseNumber = await mountCard(createStore({
      location: {
        address: {
          street: 'Hortensialaan 2',
          postalCode: '5582AA',
          city: 'AALST (NL)',
        },
      },
    }))

    expect(withoutHouseNumber.findAll('.item-card__address-line').map(line => line.text())).toEqual([
      'Hortensialaan 2',
      '5582 AA AALST (NL)',
    ])

    const withoutAddress = await mountCard(createStore({ location: undefined }))
    expect(withoutAddress.find('.item-card__address').exists()).toBe(false)
  })

  it('hides the website link when it is missing or not an http(s) URL', async () => {
    useServerTime('2026-01-05T07:30:00Z')

    const withoutWebsite = await mountCard(createStore({ websiteURL: undefined }))
    expect(withoutWebsite.find('.item-card__website').exists()).toBe(false)

    const invalidWebsite = await mountCard(createStore({ websiteURL: 'javascript:alert(1)' }))
    expect(invalidWebsite.find('.item-card__website').exists()).toBe(false)

    const ftpWebsite = await mountCard(createStore({ websiteURL: 'ftp://example.com/store' }))
    expect(ftpWebsite.find('.item-card__website').exists()).toBe(false)
  })

  it('hides the map link when coordinates are missing or invalid', async () => {
    useServerTime('2026-01-05T07:30:00Z')

    const withoutCoordinates = await mountCard(createStore({
      location: {
        address: { street: 'Nederlandplein', houseNumber: '103' },
      },
    }))
    expect(withoutCoordinates.find('.item-card__map').exists()).toBe(false)

    const withInvalidCoordinates = await mountCard(createStore({
      location: {
        latitude: 95,
        longitude: 5.46338,
        address: { street: 'Nederlandplein', houseNumber: '103' },
      },
    }))
    expect(withInvalidCoordinates.find('.item-card__map').exists()).toBe(false)

    const withoutLocation = await mountCard(createStore({ location: undefined }))
    expect(withoutLocation.find('.item-card__map').exists()).toBe(false)
  })

  it('shows the next opening later today when the store opens later', async () => {
    // Monday 07:00 CET.
    useServerTime('2026-01-05T06:00:00Z')

    const wrapper = await mountCard(createStore())

    expect(wrapper.find('.item-card__status').text()).toBe('Nu gesloten')
    expect(wrapper.find('.item-card__next-opening').text()).toBe('Opent vandaag om 08:00')
  })

  it('shows the next opening tomorrow when the store is closed for the day', async () => {
    // Sunday 21:00 CET.
    useServerTime('2026-01-04T20:00:00Z')

    const wrapper = await mountCard(createStore())

    expect(wrapper.find('.item-card__status').text()).toBe('Nu gesloten')
    expect(wrapper.find('.item-card__next-opening').text()).toBe('Opent morgen om 08:00')
  })

  it('shows the localized weekday when the next opening is later than tomorrow', async () => {
    // Monday 12:00 CET.
    useServerTime('2026-01-05T11:00:00Z')

    const wrapper = await mountCard(createStore({
      openingHours: {
        friday: { opensAt: '08:00+01:00', closesAt: '20:00+01:00' },
      },
    }))

    expect(wrapper.find('.item-card__status').text()).toBe('Nu gesloten')
    expect(wrapper.find('.item-card__next-opening').text()).toBe('Opent vrijdag om 08:00')
  })

  it('shows unknown opening hours instead of an open/closed status when no schedule is usable', async () => {
    useServerTime('2026-01-05T11:00:00Z')

    const wrapper = await mountCard(createStore({
      openingHours: {
        monday: { closesAt: '00:01+01:00' },
      },
    }))

    expect(wrapper.find('.item-card__status').text()).toBe('Openingstijden onbekend')
    expect(wrapper.find('.item-card__next-opening').exists()).toBe(false)

    const withoutHours = await mountCard(createStore({ openingHours: undefined }))
    expect(withoutHours.find('.item-card__status').text()).toBe('Openingstijden onbekend')
  })

  it('updates the status live when the clock crosses the closing boundary', async () => {
    // Monday 20:59:30 CET.
    useServerTime('2026-01-05T19:59:30Z')

    const wrapper = await mountCard(createStore())
    expect(wrapper.find('.item-card__status').text()).toBe('Nu geopend')

    vi.advanceTimersByTime(30_000)
    await nextTick()

    expect(wrapper.find('.item-card__status').text()).toBe('Nu gesloten')
    expect(wrapper.find('.item-card__next-opening').text()).toBe('Opent morgen om 08:00')
  })
})
