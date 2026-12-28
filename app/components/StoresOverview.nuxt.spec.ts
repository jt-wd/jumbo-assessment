import { flushPromises } from '@vue/test-utils'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError, getQuery, type H3Event } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'
import StoresOverview from '~/components/StoresOverview.vue'
import { paginate } from '../../server/utils/paginate'
import { filterStores } from '../../shared/utils/storeSearch'

type Handler = (event: H3Event) => unknown

let unregisterEndpoints: Array<() => void> = []
const activeWrappers = new Set<{ unmount: () => void }>()

function unregisterAllEndpoints() {
  for (const unregister of unregisterEndpoints) {
    unregister()
  }
  unregisterEndpoints = []
}

afterEach(async () => {
  for (const wrapper of activeWrappers) {
    wrapper.unmount()
  }
  activeWrappers.clear()
  await flushPromises()
  clearNuxtData()
  unregisterAllEndpoints()
})

function mockStoresEndpoint(handler: Handler) {
  unregisterEndpoints.push(registerEndpoint('/api/stores', handler))
}

function mockSuggestionsEndpoint(handler: Handler) {
  unregisterEndpoints.push(registerEndpoint('/api/stores/suggestions', handler))
}

async function mountOverview(route = '/') {
  const wrapper = await mountSuspended(StoresOverview, { route, attachTo: document.body })
  activeWrappers.add(wrapper)
  return wrapper
}

function dispose(wrapper: { unmount: () => void }) {
  activeWrappers.delete(wrapper)
  wrapper.unmount()
  unregisterAllEndpoints()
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

    return paginate(event, filterStores(dataset, query.q))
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

  it('corrects an out-of-range URL without refetching the last page', async () => {
    const requests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(requests))

    const wrapper = await mountOverview('/?page=999&foo=bar')

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar', page: '135' })
    })
    await vi.waitFor(() => {
      expect(wrapper.find('.overview-list__page-button--active').text()).toBe('135')
    })
    await flushPromises()
    expect(requests).toEqual([{ page: '999', perPage: '6' }])
    expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 805')
  })

  it('keeps the search field visible during loading and error states', async () => {
    let resolveResponse: ((value: unknown) => void) | undefined
    const pendingResponse = new Promise((resolve) => {
      resolveResponse = resolve
    })

    mockStoresEndpoint(async () => pendingResponse)
    const wrapper = await mountOverview('/')

    expect(wrapper.find('.store-search__input').exists()).toBe(true)
    expect(wrapper.find('.stores-overview__skeleton').exists()).toBe(true)

    resolveResponse?.({ items: [], total: -1, page: 1, perPage: 6 })
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.find('.stores-overview__error').exists()).toBe(true)
    })
    expect(wrapper.find('.store-search__input').exists()).toBe(true)
  })

  it('filters from the URL query and sends q to the stores endpoint', async () => {
    const requests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(requests, 25))

    const wrapper = await mountOverview('/?q=Jumbo%20Store%202')

    await vi.waitFor(() => {
      expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 2')
    })
    expect(requests[0]).toMatchObject({ page: '1', perPage: '6', q: 'Jumbo Store 2' })
    expect(wrapper.find('.store-search__input').element).toHaveProperty('value', 'Jumbo Store 2')
  })

  it('debounces typing into the URL, filters the overview, and drops the page', async () => {
    const requests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(requests))
    const wrapper = await mountOverview('/?page=2&foo=bar')

    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })

    await wrapper.find('.store-search__input').setValue('Jumbo Store 1')

    expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ page: '2', foo: 'bar' })

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar', q: 'Jumbo Store 1' })
    }, { timeout: 2000 })
    await vi.waitFor(() => {
      expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 1')
    })
    expect(wrapper.find('.overview-list__page-button--active').text()).toBe('1')
    expect(requests.at(-1)).toMatchObject({ q: 'Jumbo Store 1', page: '1', perPage: '6' })
  })

  it('requests suggestions from three characters and applies a selected suggestion name', async () => {
    const storesRequests: Array<Record<string, unknown>> = []
    const suggestionRequests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(storesRequests))
    mockSuggestionsEndpoint((event) => {
      suggestionRequests.push(getQuery(event) as Record<string, unknown>)
      return {
        suggestions: [
          {
            storeId: '1',
            name: 'Jumbo Store 1',
            address: { street: 'Teststraat', houseNumber: '1', postalCode: '1234AB', city: 'TESTSTAD' },
          },
        ],
      }
    })

    const wrapper = await mountOverview('/')
    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })

    const input = wrapper.find('.store-search__input')
    await input.setValue('ei')
    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ q: 'ei' })
    })
    await flushPromises()
    expect(suggestionRequests).toHaveLength(0)

    await input.setValue('ein')
    await vi.waitFor(() => {
      expect(suggestionRequests).toEqual([{ q: 'ein' }])
    }, { timeout: 2000 })

    await vi.waitFor(() => {
      expect(wrapper.findAll('[role="option"]')).toHaveLength(1)
    })
    expect(wrapper.find('[role="option"]').text()).toContain('Jumbo Store 1')

    await wrapper.find('[role="option"]').trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ q: 'Jumbo Store 1' })
    })
    expect(wrapper.find('.store-search__input').element).toHaveProperty('value', 'Jumbo Store 1')
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)
    await vi.waitFor(() => {
      expect(wrapper.find('.item-card__name').text()).toBe('Jumbo Store 1')
    })
    expect(storesRequests.at(-1)).toMatchObject({ q: 'Jumbo Store 1' })
  })

  it('normalizes URL query values and self-heals with replace', async () => {
    const requests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler(requests))

    const blank = await mountOverview('/?q=%20%20&foo=bar')
    await vi.waitFor(() => {
      expect(routerFrom(blank).currentRoute.value.query).toEqual({ foo: 'bar' })
    })
    expect(requests.every(request => request.q === undefined)).toBe(true)
    dispose(blank)
    clearNuxtData()
    await flushPromises()

    mockStoresEndpoint(storesHandler())
    const spaced = await mountOverview('/?q=%20Jumbo%20%20Store%201%20&foo=bar')
    await vi.waitFor(() => {
      expect(routerFrom(spaced).currentRoute.value.query).toEqual({ foo: 'bar', q: 'Jumbo Store 1' })
    })
    expect(spaced.find('.store-search__input').element).toHaveProperty('value', 'Jumbo Store 1')
    dispose(spaced)
    clearNuxtData()
    await flushPromises()

    mockStoresEndpoint(storesHandler())
    const repeated = await mountOverview('/?q=Jumbo%20Store%201&q=Jumbo%20Store%202&foo=bar')
    await vi.waitFor(() => {
      expect(routerFrom(repeated).currentRoute.value.query).toEqual({ foo: 'bar', q: 'Jumbo Store 1' })
    })
  })

  it('shows an escaped query-aware empty state and clear search resets to the unfiltered overview', async () => {
    mockStoresEndpoint(storesHandler())
    const wrapper = await mountOverview('/?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E')

    await vi.waitFor(() => {
      expect(wrapper.find('.overview-list__empty').exists()).toBe(true)
    })
    const empty = wrapper.find('.overview-list__empty')
    expect(empty.text()).toContain("Geen winkels gevonden voor '<script>alert(1)</script>'")
    expect(empty.find('script').exists()).toBe(false)

    await wrapper.find('.stores-overview__clear-search').trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({})
    })
    expect(wrapper.find('.store-search__input').element).toHaveProperty('value', '')
    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })
    expect(wrapper.find('.overview-list__empty').exists()).toBe(false)
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(wrapper.find('.store-search__input').element)
    })
  })

  it('clears the query and page from the URL with the in-field clear button', async () => {
    mockStoresEndpoint(storesHandler())
    const wrapper = await mountOverview('/?q=Jumbo%20Store%201&page=2&foo=bar')

    await vi.waitFor(() => {
      expect(wrapper.find('.store-search__input').element).toHaveProperty('value', 'Jumbo Store 1')
    })

    await wrapper.find('.store-search__clear').trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(routerFrom(wrapper).currentRoute.value.query).toEqual({ foo: 'bar' })
    })
    expect(wrapper.find('.store-search__input').element).toHaveProperty('value', '')
  })

  it('treats an invalid suggestions payload as a failed request without showing results', async () => {
    const suggestionRequests: Array<Record<string, unknown>> = []
    mockStoresEndpoint(storesHandler())
    mockSuggestionsEndpoint((event) => {
      suggestionRequests.push(getQuery(event) as Record<string, unknown>)
      return { suggestions: [{ invalid: true }] }
    })
    const wrapper = await mountOverview('/?q=Jumb')

    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })
    await vi.waitFor(() => {
      expect(suggestionRequests).toEqual([{ q: 'Jumb' }])
    })
    await flushPromises()

    await wrapper.find('.store-search__input').trigger('focus')
    await flushPromises()

    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)
    expect(wrapper.findAll('[role="option"]')).toHaveLength(0)
  })

  it('does not show a no-results row while the suggestions request is still loading', async () => {
    let resolveSuggestions: ((value: unknown) => void) | undefined
    mockStoresEndpoint(storesHandler())
    mockSuggestionsEndpoint(() => new Promise((resolve) => {
      resolveSuggestions = resolve
    }))
    const wrapper = await mountOverview('/')

    await vi.waitFor(() => {
      expect(wrapper.findAll('.item-card')).toHaveLength(6)
    })

    await wrapper.find('.store-search__input').setValue('Jumb')

    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)

    await vi.waitFor(() => {
      expect(resolveSuggestions).toBeDefined()
    }, { timeout: 2000 })
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)

    resolveSuggestions?.({ suggestions: [] })
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.find('.store-search__dropdown').exists()).toBe(true)
    })
    expect(wrapper.find('.store-search__no-results').text()).toBe('Geen winkels gevonden')
  })
})
