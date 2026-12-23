import { createError, defineEventHandler } from 'h3'
import { z } from 'zod'
import storeData from '../../data/jumbo-store-data.json'
import { storeSchema } from '#shared/schemas/stores'
import { paginate } from '../utils/paginate'

const datasetResult = z.array(storeSchema).safeParse(storeData.stores)

if (!datasetResult.success) {
  throw createError({
    statusCode: 500,
    statusMessage: 'Invalid stores dataset',
    message: 'The stores dataset does not match the shared store schema.',
  })
}

const stores = datasetResult.data

export default defineEventHandler((event) => {
  return paginate(event, stores)
})
