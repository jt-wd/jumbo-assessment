export function firstQueryValue(value: unknown): string | undefined {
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

export function parsePageQuery(value: unknown): number {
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

export function parsePerPageQuery(value: unknown, datasetSize: number): number {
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

export function isCanonicalPageQuery(raw: unknown, page: number): boolean {
  return page <= 1 ? raw === undefined : raw === String(page)
}
