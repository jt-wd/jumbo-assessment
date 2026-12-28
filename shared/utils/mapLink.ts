export interface StoreCoordinates {
  latitude?: number
  longitude?: number
}

const MAP_SEARCH_URL = 'https://www.google.com/maps/search/'

export function buildStoreMapUrl(location: StoreCoordinates | undefined): string | null {
  const latitude = location?.latitude
  const longitude = location?.longitude

  if (
    typeof latitude !== 'number'
    || typeof longitude !== 'number'
    || !Number.isFinite(latitude)
    || !Number.isFinite(longitude)
    || latitude < -90
    || latitude > 90
    || longitude < -180
    || longitude > 180
  ) {
    return null
  }

  return `${MAP_SEARCH_URL}?api=1&query=${latitude},${longitude}`
}
