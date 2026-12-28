import { z } from 'zod'
import storeData from '~~/data/jumbo-store-data.json'
import { storeSchema } from '#shared/schemas/stores'

const datasetResult = z.array(storeSchema).safeParse(storeData.stores)

if (!datasetResult.success) {
  throw createError({
    statusCode: 500,
    statusMessage: 'Invalid stores dataset',
    message: 'The stores dataset does not match the shared store schema.',
  })
}

export const stores = datasetResult.data
