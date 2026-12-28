import { getQuery } from 'h3'
import { filterStores } from '#shared/utils/storeSearch'
import { paginate } from '../utils/paginate'
import { stores } from '../utils/storeDataset'

export default defineEventHandler((event) => {
  const query = getQuery(event)
  const filteredStores = filterStores(stores, query.q)
  return paginate(event, filteredStores)
})
