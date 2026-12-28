import { describe, expect, it } from 'vitest'
import type { Store } from '../schemas/stores'
import { resolveStoreOpeningStatus } from './openingHours'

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

describe('resolveStoreOpeningStatus', () => {
  it('reports a store as open during its opening interval', () => {
    // Monday 2026-01-05, 08:30 CET (UTC+1).
    const result = resolveStoreOpeningStatus(fullWeek, new Date('2026-01-05T07:30:00Z'))

    expect(result).toEqual({ status: 'open', nextOpening: null })
  })

  it('treats the opening time as open and the closing time as closed', () => {
    // Monday 08:00 CET.
    expect(resolveStoreOpeningStatus(fullWeek, new Date('2026-01-05T07:00:00Z'))).toEqual({
      status: 'open',
      nextOpening: null,
    })

    // Monday 21:00 CET, exactly at closing time.
    expect(resolveStoreOpeningStatus(fullWeek, new Date('2026-01-05T20:00:00Z'))).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 1, weekday: 'tuesday', time: '08:00' },
    })
  })

  it('returns today as the next opening when the store opens later today', () => {
    // Monday 07:00 CET.
    const result = resolveStoreOpeningStatus(fullWeek, new Date('2026-01-05T06:00:00Z'))

    expect(result).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 0, weekday: 'monday', time: '08:00' },
    })
  })

  it('returns tomorrow as the next opening when the store is closed for the day', () => {
    // Sunday 2026-01-04, 21:00 CET, after Sunday closing time.
    const result = resolveStoreOpeningStatus(fullWeek, new Date('2026-01-04T20:00:00Z'))

    expect(result).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 1, weekday: 'monday', time: '08:00' },
    })
  })

  it('skips days with empty or malformed hours and finds a later opening', () => {
    const schedule: OpeningHours = {
      monday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
      tuesday: {},
      wednesday: { closesAt: '17:00+01:00' },
      thursday: { opensAt: '09:00+01:00', closesAt: '18:00+01:00' },
      friday: { opensAt: '08:00+01:00', closesAt: '20:00+01:00' },
    }

    // Monday after closing time.
    const result = resolveStoreOpeningStatus(schedule, new Date('2026-01-05T20:30:00Z'))

    expect(result).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 3, weekday: 'thursday', time: '09:00' },
    })
  })

  it('skips days where closing is not after opening', () => {
    const schedule: OpeningHours = {
      monday: { opensAt: '20:00+01:00', closesAt: '08:00+01:00' },
      tuesday: { opensAt: '09:00+01:00', closesAt: '09:00+01:00' },
      wednesday: { opensAt: '10:00+01:00', closesAt: '18:00+01:00' },
    }

    const result = resolveStoreOpeningStatus(schedule, new Date('2026-01-05T09:00:00Z'))

    expect(result).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 2, weekday: 'wednesday', time: '10:00' },
    })
  })

  it('finds an opening beyond tomorrow as a weekday name candidate', () => {
    const schedule: OpeningHours = {
      friday: { opensAt: '08:00+01:00', closesAt: '20:00+01:00' },
    }

    // Monday 2026-01-05 12:00 CET.
    const result = resolveStoreOpeningStatus(schedule, new Date('2026-01-05T11:00:00Z'))

    expect(result).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 4, weekday: 'friday', time: '08:00' },
    })
  })

  it('returns the same weekday next week when today is the only valid day and it has passed', () => {
    const schedule: OpeningHours = {
      monday: { opensAt: '08:00+01:00', closesAt: '20:00+01:00' },
    }

    const result = resolveStoreOpeningStatus(schedule, new Date('2026-01-05T20:00:00Z'))

    expect(result).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 7, weekday: 'monday', time: '08:00' },
    })
  })

  it('reports unknown when opening hours are missing or contain no usable entries', () => {
    expect(resolveStoreOpeningStatus(undefined, new Date('2026-01-05T12:00:00Z'))).toEqual({
      status: 'unknown',
      nextOpening: null,
    })

    const closesOnly: OpeningHours = {
      monday: { closesAt: '00:01+01:00' },
      tuesday: { closesAt: '00:01+01:00' },
    }

    expect(resolveStoreOpeningStatus(closesOnly, new Date('2026-01-05T12:00:00Z'))).toEqual({
      status: 'unknown',
      nextOpening: null,
    })

    const malformed: OpeningHours = {
      monday: { opensAt: 'soon', closesAt: 'later' },
      tuesday: { opensAt: '25:00+01:00', closesAt: '26:00+01:00' },
    }

    expect(resolveStoreOpeningStatus(malformed, new Date('2026-01-05T12:00:00Z'))).toEqual({
      status: 'unknown',
      nextOpening: null,
    })
  })

  it('ignores offset suffixes, including Z, and treats times as Europe/Amsterdam local time', () => {
    const zSchedule: OpeningHours = {
      monday: { opensAt: '08:00Z', closesAt: '20:00Z' },
    }

    // Monday 08:30 CET in winter.
    expect(resolveStoreOpeningStatus(zSchedule, new Date('2026-01-05T07:30:00Z'))).toEqual({
      status: 'open',
      nextOpening: null,
    })

    // Monday 20:30 CET in winter.
    expect(resolveStoreOpeningStatus(zSchedule, new Date('2026-01-05T19:30:00Z'))).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 7, weekday: 'monday', time: '08:00' },
    })
  })

  it('is independent of the process timezone', () => {
    const originalTimeZone = process.env.TZ
    const now = new Date('2026-01-05T06:00:00Z')
    const expected = {
      status: 'closed',
      nextOpening: { dayOffset: 0, weekday: 'monday', time: '08:00' },
    }

    try {
      process.env.TZ = 'America/New_York'
      expect(resolveStoreOpeningStatus(fullWeek, now)).toEqual(expected)

      process.env.TZ = 'Asia/Tokyo'
      expect(resolveStoreOpeningStatus(fullWeek, now)).toEqual(expected)
    }
    finally {
      if (originalTimeZone === undefined) {
        delete process.env.TZ
      }
      else {
        process.env.TZ = originalTimeZone
      }
    }
  })

  it('uses the Europe/Amsterdam DST offset for both open status and the calendar day', () => {
    const schedule: OpeningHours = {
      monday: { opensAt: '08:00+01:00', closesAt: '21:00+01:00' },
    }

    // Monday 2026-07-06 in summer (CEST, UTC+2): 08:30 local is 06:30Z.
    expect(resolveStoreOpeningStatus(schedule, new Date('2026-07-06T06:30:00Z'))).toEqual({
      status: 'open',
      nextOpening: null,
    })

    // 07:30 local is 05:30Z, before opening.
    expect(resolveStoreOpeningStatus(schedule, new Date('2026-07-06T05:30:00Z'))).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 0, weekday: 'monday', time: '08:00' },
    })

    // 21:30 local is 19:30Z, after closing; next opening is next Monday.
    expect(resolveStoreOpeningStatus(schedule, new Date('2026-07-06T19:30:00Z'))).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 7, weekday: 'monday', time: '08:00' },
    })

    // Summer Sunday 23:30Z is already Monday 01:30 CEST, so Monday opens later that day.
    expect(resolveStoreOpeningStatus(schedule, new Date('2026-07-05T23:30:00Z'))).toEqual({
      status: 'closed',
      nextOpening: { dayOffset: 0, weekday: 'monday', time: '08:00' },
    })
  })
})
