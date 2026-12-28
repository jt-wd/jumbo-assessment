export type PageSlot = number | 'ellipsis'

export interface OverviewPaginationInput {
  items: unknown
  total: unknown
  perPage: unknown
  page: unknown
}

export interface SanitizedOverviewPagination<T> {
  items: T[]
  total: number
  perPage: number
  totalPages: number
  currentPage: number
  pageSlots: PageSlot[]
  warnings: string[]
}

function insertEllipses(pages: number[]): PageSlot[] {
  const slots: PageSlot[] = []

  for (let index = 0; index < pages.length; index++) {
    const page = pages[index]!
    const previousPage = pages[index - 1]

    if (previousPage !== undefined && page - previousPage > 1) {
      slots.push('ellipsis')
    }

    slots.push(page)
  }

  return slots
}

export function buildPageSlots(totalPages: number, currentPage: number): PageSlot[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 4, 5, 'ellipsis', totalPages]
  }

  if (currentPage >= totalPages - 1) {
    return [1, 2, 'ellipsis', totalPages - 2, totalPages - 1, totalPages]
  }

  const selected = new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages])
  const sorted = [...selected]
    .filter(page => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b)

  return insertEllipses(sorted)
}

export function sanitizeOverviewPagination<T>(input: OverviewPaginationInput): SanitizedOverviewPagination<T> {
  const warnings: string[] = []

  const items = Array.isArray(input.items) ? input.items as T[] : []
  if (!Array.isArray(input.items)) {
    warnings.push(`"items" must be an array; received ${typeof input.items}. Falling back to an empty list.`)
  }

  const itemCount = items.length
  let total = itemCount
  const rawTotal = input.total

  if (typeof rawTotal !== 'number' || !Number.isFinite(rawTotal) || rawTotal < 0) {
    warnings.push(`"total" must be a non-negative finite number; received ${String(rawTotal)}. Falling back to items.length (${itemCount}).`)
  }
  else {
    total = Math.floor(rawTotal)
    if (total !== rawTotal) {
      warnings.push(`"total" must be an integer; received ${rawTotal}. Using ${total}.`)
    }

    if (total < itemCount) {
      warnings.push(`"total" (${total}) is smaller than items.length (${itemCount}). Using ${itemCount}.`)
      total = itemCount
    }
  }

  let perPage = 10
  const rawPerPage = input.perPage

  if (typeof rawPerPage !== 'number' || !Number.isFinite(rawPerPage)) {
    warnings.push(`"perPage" must be a finite number; received ${String(rawPerPage)}. Falling back to 10.`)
  }
  else {
    if (rawPerPage < 1 || !Number.isInteger(rawPerPage)) {
      warnings.push(`"perPage" must be a positive integer; received ${rawPerPage}.`)
    }
    perPage = Math.floor(rawPerPage)
  }

  const perPageUpperBound = Math.max(1, Math.min(100, total))
  perPage = Math.min(Math.max(1, perPage), perPageUpperBound)

  const totalPages = Math.max(1, Math.ceil(total / perPage))

  let normalizedPage = 1
  const rawPage = input.page

  if (typeof rawPage !== 'number' || !Number.isFinite(rawPage)) {
    warnings.push(`"page" must be a finite number; received ${String(rawPage)}. Falling back to 1.`)
  }
  else {
    if (rawPage < 1 || !Number.isInteger(rawPage)) {
      warnings.push(`"page" must be a positive integer; received ${rawPage}.`)
    }
    normalizedPage = Math.max(1, Math.floor(rawPage))
  }

  const currentPage = Math.min(normalizedPage, totalPages)

  return {
    items,
    total,
    perPage,
    totalPages,
    currentPage,
    pageSlots: buildPageSlots(totalPages, currentPage),
    warnings,
  }
}
