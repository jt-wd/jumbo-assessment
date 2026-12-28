import { z } from 'zod'

const availabilitySchema = z.looseObject({
  startsOn: z.string().optional(),
  endsOn: z.string().optional(),
})

const commerceChannelSchema = z.looseObject({
  available: z.boolean().optional(),
  availability: availabilitySchema.optional(),
})

const facilitiesSchema = z.looseObject({
  cookingStudio: z.boolean().optional(),
  dryCleaning: z.boolean().optional(),
  flowers: z.boolean().optional(),
  kitchen: z.boolean().optional(),
  liquorService: z.boolean().optional(),
  locationType: z.string().optional(),
  parking: z.string().optional(),
  pharmacy: z.boolean().optional(),
  photoService: z.boolean().optional(),
  pickUpType: z.string().optional(),
  postOffice: z.boolean().optional(),
  selfCheckout: z.boolean().optional(),
  selfScan: z.boolean().optional(),
  wifi: z.boolean().optional(),
})

const commerceSchema = z.looseObject({
  inStore: commerceChannelSchema.optional(),
  homeDelivery: commerceChannelSchema.optional(),
  collection: commerceChannelSchema.optional(),
})

const addressSchema = z.looseObject({
  street: z.string().optional(),
  houseNumber: z.string().optional(),
  postalCode: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  countryCode: z.string().optional(),
})

const locationSchema = z.looseObject({
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  address: addressSchema.optional(),
})

const openingHoursDaySchema = z.looseObject({
  opensAt: z.string().optional(),
  closesAt: z.string().optional(),
})

const openingHoursSchema = z.looseObject({
  monday: openingHoursDaySchema.optional(),
  tuesday: openingHoursDaySchema.optional(),
  wednesday: openingHoursDaySchema.optional(),
  thursday: openingHoursDaySchema.optional(),
  friday: openingHoursDaySchema.optional(),
  saturday: openingHoursDaySchema.optional(),
  sunday: openingHoursDaySchema.optional(),
})

export const storeSchema = z.looseObject({
  storeId: z.string(),
  name: z.string(),
  complexNumber: z.number(),
  websiteURL: z.string().optional(),
  facilities: facilitiesSchema.optional(),
  commerce: commerceSchema.optional(),
  location: locationSchema.optional(),
  openingHours: openingHoursSchema.optional(),
})

export const storesResponseSchema = z
  .object({
    items: z.array(storeSchema),
    total: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    perPage: z.number().int().min(1).max(100),
  })
  .superRefine((value, ctx) => {
    const maxPerPage = Math.max(1, Math.min(100, value.total))
    if (value.perPage > maxPerPage) {
      ctx.addIssue({
        code: 'custom',
        path: ['perPage'],
        message: `perPage must be at most ${maxPerPage} for total ${value.total}`,
      })
    }
  })

const suggestionAddressSchema = z.object({
  street: z.string().optional(),
  houseNumber: z.string().optional(),
  postalCode: z.string().optional(),
  city: z.string().optional(),
})

export const storeSuggestionSchema = z.object({
  storeId: z.string(),
  name: z.string(),
  address: suggestionAddressSchema.optional(),
})

export const storeSuggestionsResponseSchema = z.object({
  suggestions: z.array(storeSuggestionSchema),
})

export type Store = z.infer<typeof storeSchema>
export type StoresResponse = z.infer<typeof storesResponseSchema>
export type StoreSuggestion = z.infer<typeof storeSuggestionSchema>
export type StoreSuggestionsResponse = z.infer<typeof storeSuggestionsResponseSchema>
