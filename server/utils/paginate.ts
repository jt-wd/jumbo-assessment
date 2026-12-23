import { getQuery, type H3Event } from 'h3'

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  perPage: number
}

function firstQueryValue(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    return firstQueryValue(value[0])
  }

  if (typeof value === 'string') {
    return value
  }

  if (typeof value === 'number') {
    return String(value)
  }

  return undefined
}

function parsePage(value: unknown): number {
  const raw = firstQueryValue(value)
  if (raw === undefined) {
    return 1
  }

  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) {
    return 1
  }

  const page = Math.floor(parsed)
  return page >= 1 ? page : 1
}

function parsePerPage(value: unknown, datasetSize: number): number {
  const raw = firstQueryValue(value)
  let perPage = 10

  if (raw !== undefined) {
    const trimmed = raw.trim()
    if (trimmed !== '') {
      const parsed = Number(trimmed)
      if (Number.isFinite(parsed)) {
        perPage = Math.floor(parsed)
      }
    }
  }

  const upperBound = Math.max(1, Math.min(100, datasetSize))
  return Math.min(Math.max(1, perPage), upperBound)
}

export function paginate<T>(event: H3Event, dataset: T[]): PaginatedResult<T> {
  const query = getQuery(event) as Record<string, unknown>
  const total = dataset.length

  const perPage = parsePerPage(query.perPage, total)
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const page = Math.min(parsePage(query.page), totalPages)

  const start = (page - 1) * perPage
  const items = dataset.slice(start, start + perPage)

  return { items, total, page, perPage }
}
