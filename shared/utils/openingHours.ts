import type { Store } from '../schemas/stores'

const STORE_TIME_ZONE = 'Europe/Amsterdam'

export const STORE_WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const

export type StoreWeekday = (typeof STORE_WEEKDAYS)[number]

export type StoreOpeningHours = NonNullable<Store['openingHours']>

export type StoreOpeningStatus = 'open' | 'closed' | 'unknown'

export interface NextOpening {
  dayOffset: number
  weekday: StoreWeekday
  time: string
}

export interface StoreOpeningResult {
  status: StoreOpeningStatus
  nextOpening: NextOpening | null
}

interface LocalDateTimeParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

interface ParsedInterval {
  opensAt: number
  closesAt: number
}

const TIME_PATTERN = /^(\d{1,2}):(\d{2})(?:[+-]\d{2}:\d{2}|Z)?$/

const localDateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: STORE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function parseTimeToMinutes(value: string | undefined): number | null {
  if (value === undefined) {
    return null
  }

  const match = TIME_PATTERN.exec(value.trim())
  if (!match) {
    return null
  }

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) {
    return null
  }

  return hours * 60 + minutes
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

function getLocalDateTimeParts(date: Date): LocalDateTimeParts {
  const parts = localDateTimeFormatter.formatToParts(date)

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find(part => part.type === type)?.value)

  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
  }
}

function getWeekdayIndex(parts: LocalDateTimeParts): number {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay()
}

function toWeekday(dayIndex: number): StoreWeekday {
  // JS getUTCDay(): 0 = Sunday, 1 = Monday, ... 6 = Saturday.
  const scheduleIndex = dayIndex === 0 ? 6 : dayIndex - 1
  return STORE_WEEKDAYS[scheduleIndex]!
}

function parseSchedule(openingHours: StoreOpeningHours): Map<StoreWeekday, ParsedInterval> {
  const schedule = new Map<StoreWeekday, ParsedInterval>()

  for (const weekday of STORE_WEEKDAYS) {
    const day = openingHours[weekday]
    if (!day) {
      continue
    }

    const opensAt = parseTimeToMinutes(day.opensAt)
    const closesAt = parseTimeToMinutes(day.closesAt)
    if (opensAt === null || closesAt === null || closesAt <= opensAt) {
      continue
    }

    schedule.set(weekday, { opensAt, closesAt })
  }

  return schedule
}

export function resolveStoreOpeningStatus(
  openingHours: StoreOpeningHours | undefined,
  now: Date = new Date(),
): StoreOpeningResult {
  if (!openingHours || Number.isNaN(now.getTime())) {
    return { status: 'unknown', nextOpening: null }
  }

  const schedule = parseSchedule(openingHours)
  if (schedule.size === 0) {
    return { status: 'unknown', nextOpening: null }
  }

  const parts = getLocalDateTimeParts(now)
  const currentMinutes = parts.hour * 60 + parts.minute
  const todayIndex = getWeekdayIndex(parts)
  const todayInterval = schedule.get(toWeekday(todayIndex))

  if (todayInterval && currentMinutes >= todayInterval.opensAt && currentMinutes < todayInterval.closesAt) {
    return { status: 'open', nextOpening: null }
  }

  for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
    const weekday = toWeekday((todayIndex + dayOffset) % 7)
    const interval = schedule.get(weekday)

    if (!interval) {
      continue
    }

    if (dayOffset === 0 && currentMinutes >= interval.opensAt) {
      continue
    }

    return {
      status: 'closed',
      nextOpening: {
        dayOffset,
        weekday,
        time: formatMinutes(interval.opensAt),
      },
    }
  }

  return { status: 'closed', nextOpening: null }
}
