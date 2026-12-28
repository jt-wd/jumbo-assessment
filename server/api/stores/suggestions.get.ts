import { getQuery } from 'h3'
import { suggestStores } from '#shared/utils/storeSearch'
import { stores } from '../../utils/storeDataset'

export default defineEventHandler((event) => {
  const query = getQuery(event)
  return { suggestions: suggestStores(stores, query.q) }
})
