import { getQuery, type H3Event } from 'h3'
// Relative import keeps this helper usable by the plain-Node Vitest project.
import { parsePageQuery, parsePerPageQuery } from '../../shared/utils/pagination'

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  perPage: number
}

export function paginate<T>(event: H3Event, dataset: T[]): PaginatedResult<T> {
  const query = getQuery(event) as Record<string, unknown>
  const total = dataset.length

  const perPage = parsePerPageQuery(query.perPage, total)
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const page = Math.min(parsePageQuery(query.page), totalPages)

  const start = (page - 1) * perPage
  const items = dataset.slice(start, start + perPage)

  return { items, total, page, perPage }
}
