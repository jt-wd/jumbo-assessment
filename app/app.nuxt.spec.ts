import { flushPromises } from '@vue/test-utils'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '~/app.vue'

let unregisterEndpoint: (() => void) | null = null

afterEach(async () => {
  await flushPromises()
  unregisterEndpoint?.()
  unregisterEndpoint = null
})

describe('app', () => {
  it('renders the stores overview on the homepage', async () => {
    unregisterEndpoint = registerEndpoint('/api/stores', () => ({
      items: [
        {
          storeId: '1',
          name: 'Jumbo Test',
          complexNumber: 1,
        },
      ],
      total: 1,
      page: 1,
      perPage: 1,
    }))

    const wrapper = await mountSuspended(App, { route: '/' })

    expect(wrapper.find('header').exists()).toBe(true)
    expect(wrapper.find('footer').exists()).toBe(true)

    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(1)
    })
    expect(wrapper.find('.item-card').text()).toContain('"storeId": "1"')
  })
})
