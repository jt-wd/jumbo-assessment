import { flushPromises } from '@vue/test-utils'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError, getQuery, type H3Event } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'
import StoresOverview from '~/components/StoresOverview.vue'
import { paginate } from '../../server/utils/paginate'

type Handler = (event: H3Event) => unknown

let unregisterEndpoint: (() => void) | null = null
const activeWrappers = new Set<{ unmount: () => void }>()

afterEach(async () => {
  for (const wrapper of activeWrappers) {
    wrapper.unmount()
  }
  activeWrappers.clear()
  await flushPromises()
  clearNuxtData()
  unregisterEndpoint?.()
  unregisterEndpoint = null
})

function mockStoresEndpoint(handler: Handler) {
  unregisterEndpoint = registerEndpoint('/api/stores', handler)
}

async function mountOverview(route = '/') {
  const wrapper = await mountSuspended(StoresOverview, { route })
  activeWrappers.add(wrapper)
  return wrapper
}

function dispose(wrapper: { unmount: () => void }) {
  activeWrappers.delete(wrapper)
  wrapper.unmount()
  unregisterEndpoint?.()
  unregisterEndpoint = null
}

function createStore(id: number) {
  return {
    storeId: String(id),
    name: `Jumbo Store ${id}`,
    complexNumber: id,
  }
}

function createResponse(page = 1, perPage = 6, total = 806) {
  return {
    items: Array.from({ length: Math.min(perPage, Math.max(0, total - (page - 1) * perPage)) }, (_, index) =>
      createStore((page - 1) * perPage + index + 1),
    ),
    total,
    page,
    perPage: Math.min(perPage, Math.max(1, Math.min(100, total))),
  }
}

function storesHandler(requests: Array<Record<string, unknown>> = [], total = 806): Handler {
  const dataset = Array.from({ length: total }, (_, index) => createStore(index + 1))

  return (event) => {
    const query = getQuery(event) as Record<string, unknown>
    requests.push(query)

    return paginate(event, dataset)
  }
}

function routerFrom(wrapper: { vm: unknown }) {
  return (wrapper.vm as { $router: Router }).$router
}

describe('StoresOverview', () => {
  it('renders a validated response through OverviewList and StoreCard', async () => {
    const requests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(requests))

    const wrapper = await mountOverview('/')

    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })
    expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 1')
    expect(wrapper.findAll('.overview-list__page-button').map(button => button.text())).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '135',
    ])
    expect(wrapper.find('.overview-list__page-button--active').text()).toBe('1')
    expect(requests[0]).toMatchObject({ page: '1', perPage: '6' })
  })

  it('shows six skeleton cards with a loading status on initial load and no pager', async () => {
    let resolveResponse: ((value: unknown) => void) | undefined
    const pendingResponse = new Promise((resolve) => {
      resolveResponse = resolve
    })

    mockStoresEndpoint(async () => pendingResponse)

    const wrapper = await mountOverview('/')

    expect(wrapper.find('[role="status"]').text()).toBe('Laden…')
    expect(wrapper.findAll('.stores-overview__skeleton')).toHaveLength(6)
    expect(wrapper.find('nav').exists()).toBe(false)
    expect(wrapper.find('.item-card').exists()).toBe(false)

    resolveResponse?.(createResponse())
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })
    expect(wrapper.find('.stores-overview__skeleton').exists()).toBe(false)
  })

  it('shows an error panel for an invalid payload and retries via refresh', async () => {
    const validHandler = storesHandler()
    let calls = 0
    mockStoresEndpoint((event) => {
      calls++
      if (calls === 1) {
        return { items: [], total: -1, page: 1, perPage: 6 }
      }
      return validHandler(event)
    })

    const wrapper = await mountOverview('/?page=2')

    await vi.waitFor(() => {
      expect(wrapper.find('.stores-overview__error').exists()).toBe(true)
    })
    expect(wrapper.find('.stores-overview__error').text()).toContain('Opnieuw proberen')
    expect(wrapper.find('.stores-overview__error').text()).toContain('Er is iets misgegaan')
    expect(wrapper.find('.item-card').exists()).toBe(false)

    await wrapper.find('.stores-overview__retry').trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })
    expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 7')
  })

  it('replaces content with an error panel and keeps the attempted page when a request errors', async () => {
    const validHandler = storesHandler()
    let calls = 0
    mockStoresEndpoint((event) => {
      calls++
      if (calls === 1) {
        return validHandler(event)
      }
      throw createError({ statusCode: 500, statusMessage: 'Server kapot' })
    })

    const wrapper = await mountOverview('/')
    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })

    await wrapper.findAll('.overview-list__nav-button')[1]!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.find('.stores-overview__error').exists()).toBe(true)
    })
    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query.page).toBe('2')
    })
  })

  it('keeps the current items visible and passes loading while changing pages', async () => {
    let resolveSecondPage: ((value: unknown) => void) | undefined
    let calls = 0

    mockStoresEndpoint(async () => {
      calls++
      if (calls === 1) {
        return createResponse(1, 6, 806)
      }

      return new Promise((resolve) => {
        resolveSecondPage = resolve
      })
    })

    const wrapper = await mountOverview('/')
    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })
    const firstCardText = wrapper.find('.item-card').text()

    await wrapper.findAll('.overview-list__nav-button')[1]!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.find('.overview-list').attributes('aria-busy')).toBe('true')
    })
    expect(wrapper.find('.item-card').text()).toBe(firstCardText)
    expect(wrapper.findAll('button').every(button => button.attributes('disabled') !== undefined)).toBe(true)

    await vi.waitFor(() => {
      expect(resolveSecondPage).toBeDefined()
    })
    resolveSecondPage?.(createResponse(2, 6, 806))
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.find('.overview-list').attributes('aria-busy')).toBe('false')
    })
    expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 7')
  })

  it('syncs page changes to the URL with push, omits page=1 and preserves other query params', async () => {
    const requests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(requests))

    const wrapper = await mountOverview('/?foo=bar')
    await vi.waitFor(() => {
      expect(wrapper.findAll('.overview-list__nav-button')).toHaveLength(2)
    })
    expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar' })

    await wrapper.findAll('.overview-list__nav-button')[1]!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar', page: '2' })
    })
    await vi.waitFor(() => {
      expect(wrapper.find('.overview-list__page-button--active').text()).toBe('2')
    })
    expect(requests.at(-1)).toMatchObject({ page: '2', perPage: '6' })

    await wrapper.findAll('.overview-list__page-button')[0]!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar' })
    })
  })

  it('scrolls the overview into view below the sticky header', async () => {
    mockStoresEndpoint(storesHandler())
    const wrapper = await mountOverview('/')
    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })

    const header = document.createElement('header')
    header.className = 'app-header'
    Object.defineProperty(header, 'getBoundingClientRect', {
      value: () => ({ height: 100 }),
    })
    document.body.appendChild(header)

    try {
      const section = wrapper.find('.stores-overview').element as HTMLElement
      const scrollIntoView = vi.fn()
      section.scrollIntoView = scrollIntoView

      await wrapper.findAll('.overview-list__nav-button')[1]!.trigger('click')
      await flushPromises()

      await vi.waitFor(() => {
        expect(scrollIntoView).toHaveBeenCalled()
      })
      expect(section.style.scrollMarginTop).toBe('calc(var(--space-8) + 100px)')
    }
    finally {
      header.remove()
    }
  })

  it('deep-links to a page from the URL and follows external route changes', async () => {
    const requests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(requests))

    const wrapper = await mountOverview('/?page=2')

    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })
    expect(wrapper.findAll('.overview-list__page-button--active').at(0)?.text()).toBe('2')
    expect(requests[0]).toMatchObject({ page: '2', perPage: '6' })
    expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 7')

    await routerFrom(wrapper).push({ query: { page: '3' } })
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.find('.overview-list__page-button--active').text()).toBe('3')
    })
    await vi.waitFor(() => {
      expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 13')
    })
    expect(requests.at(-1)).toMatchObject({ page: '3', perPage: '6' })
  })

  it('normalizes invalid URL page values and self-heals with replace', async () => {
    mockStoresEndpoint(storesHandler())

    const wrapper = await mountOverview('/?page=abc&foo=bar')

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar' })
    })
    expect(wrapper.find('.overview-list__page-button--active').text()).toBe('1')
  })

  it('normalizes fractional, zero, negative and repeated page query values', async () => {
    const cases = ['1.5', '0', '-2', '1']

    for (const value of cases) {
      mockStoresEndpoint(storesHandler())
      const wrapper = await mountOverview(`/?page=${value}&foo=bar`)

      await vi.waitFor(() => {
        expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar' })
      })
      dispose(wrapper)
      clearNuxtData()
      await flushPromises()
    }

    mockStoresEndpoint(storesHandler())
    const repeated = await mountOverview('/?page=1&page=2&foo=bar')

    await vi.waitFor(() => {
      expect(routerFrom(repeated).currentRoute.value.query).toEqual({ foo: 'bar' })
    })
  })

  it('clamps an out-of-range high page to the last valid page and corrects the URL', async () => {
    const requests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(requests))

    const wrapper = await mountOverview('/?page=999&foo=bar')

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar', page: '135' })
    })
    await vi.waitFor(() => {
      expect(wrapper.find('.overview-list__page-button--active').text()).toBe('135')
    })
    expect(requests.some(request => request.page === '135')).toBe(true)
  })
})
