export interface StoreAddress {
  street?: string
  houseNumber?: string
  postalCode?: string
  city?: string
}

export function formatPostalCode(postalCode: string): string {
  const trimmed = postalCode.trim()
  const match = /^(\d{4})\s*([a-z]{2})$/i.exec(trimmed)
  return match ? `${match[1]} ${match[2]!.toUpperCase()}` : trimmed
}

export function formatStoreAddressLines(address: StoreAddress | undefined): string[] {
  if (!address) {
    return []
  }

  const streetLine = [address.street?.trim(), address.houseNumber?.trim()]
    .filter(Boolean)
    .join(' ')
  const cityLine = [
    address.postalCode ? formatPostalCode(address.postalCode) : '',
    address.city?.trim(),
  ]
    .filter(Boolean)
    .join(' ')

  return [streetLine, cityLine].filter(Boolean)
}
