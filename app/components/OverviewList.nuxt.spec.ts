import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import OverviewList from '~/components/OverviewList.vue'

const receivedProps: Array<{ item: unknown, index: number }> = []

const TestItem = defineComponent({
  name: 'TestItem',
  props: {
    item: { type: null, required: true },
    index: { type: Number, required: true },
  },
  setup(props) {
    return () => h('span', { class: 'test-item' }, `${props.index}:${String(props.item)}`)
  },
})

function pageButtons(wrapper: Awaited<ReturnType<typeof mountOverview>>) {
  return wrapper.findAll('.overview-list__page-button').map(button => button.text())
}

function mountOverview(props: Record<string, unknown>) {
  return mountSuspended(OverviewList, {
    props: {
      items: [1, 2, 3],
      total: 3,
      itemComponent: TestItem,
      ...props,
    },
  })
}

describe('OverviewList', () => {
  it('renders each item through itemComponent with item and index props', async () => {
    receivedProps.length = 0

    const CapturingItem = defineComponent({
      name: 'CapturingItem',
      props: {
        item: { type: null, required: true },
        index: { type: Number, required: true },
      },
      setup(props) {
        receivedProps.push({ item: props.item, index: props.index })
        return () => h('span', { class: 'captured-item' }, String(props.item))
      },
    })

    const wrapper = await mountOverview({
      items: ['first', 'second'],
      total: 2,
      itemComponent: CapturingItem,
    })

    expect(wrapper.findAll('.captured-item').map(node => node.text())).toEqual(['first', 'second'])
    expect(receivedProps).toEqual([
      { item: 'first', index: 0 },
      { item: 'second', index: 1 },
    ])
  })

  it('renders only page 1 and hides prev/next when there is a single page', async () => {
    const wrapper = await mountOverview({
      items: ['a', 'b', 'c'],
      total: 3,
      perPage: 10,
    })

    expect(pageButtons(wrapper)).toEqual(['1'])
    expect(wrapper.find('.overview-list__nav-button').exists()).toBe(false)
    expect(wrapper.find('.overview-list__page-button').attributes('aria-current')).toBe('page')
    expect(wrapper.find('nav').attributes('aria-label')).toBe('Paginering')
  })

  it('shows the 1 2 3 window for three pages and navigates with prev/next', async () => {
    const wrapper = await mountOverview({
      items: [],
      total: 3,
      perPage: 1,
      page: 1,
    })

    expect(pageButtons(wrapper)).toEqual(['1', '2', '3'])
    expect(wrapper.findAll('.overview-list__ellipsis')).toHaveLength(0)

    const [previous, next] = wrapper.findAll('.overview-list__nav-button')
    expect(previous!.attributes('aria-label')).toBe('Vorige pagina')
    expect(next!.attributes('aria-label')).toBe('Volgende pagina')
    expect(previous!.attributes('disabled')).toBeDefined()
    expect(next!.attributes('disabled')).toBeUndefined()

    await next!.trigger('click')
    expect(wrapper.emitted('update:page')).toEqual([[2]])

    await wrapper.findAll('.overview-list__page-button')[2]!.trigger('click')
    expect(wrapper.emitted('update:page')).toEqual([[2], [3]])
  })

  it('disables next on the last page and navigates back with previous', async () => {
    const wrapper = await mountOverview({
      items: [],
      total: 25,
      perPage: 10,
      page: 3,
    })

    const [previous, next] = wrapper.findAll('.overview-list__nav-button')
    expect(previous!.attributes('disabled')).toBeUndefined()
    expect(next!.attributes('disabled')).toBeDefined()

    await previous!.trigger('click')
    expect(wrapper.emitted('update:page')).toEqual([[2]])
  })

  it('renders ellipsis windows for pages in the middle and near the end', async () => {
    const middle = await mountOverview({ items: [], total: 10, perPage: 1, page: 5 })
    expect(pageButtons(middle)).toEqual(['1', '4', '5', '6', '10'])
    expect(middle.findAll('.overview-list__ellipsis')).toHaveLength(2)

    const nearEnd = await mountOverview({ items: [], total: 10, perPage: 1, page: 9 })
    expect(pageButtons(nearEnd)).toEqual(['1', '2', '8', '9', '10'])
    expect(nearEnd.findAll('.overview-list__ellipsis')).toHaveLength(1)
    expect(nearEnd.find('.overview-list__page-button--active').text()).toBe('9')

    const farMiddle = await mountOverview({ items: [], total: 100, perPage: 1, page: 50 })
    expect(pageButtons(farMiddle)).toEqual(['1', '49', '50', '51', '100'])
    expect(farMiddle.findAll('.overview-list__ellipsis')).toHaveLength(2)
  })

  it('shows the near-start window and never renders adjacent ellipses', async () => {
    const nearStart = await mountOverview({ items: [], total: 8, perPage: 1, page: 3 })
    expect(pageButtons(nearStart)).toEqual(['1', '2', '3', '4', '5', '8'])
    expect(nearStart.findAll('.overview-list__ellipsis')).toHaveLength(1)

    const penultimate = await mountOverview({ items: [], total: 8, perPage: 1, page: 7 })
    expect(pageButtons(penultimate)).toEqual(['1', '2', '6', '7', '8'])
    expect(penultimate.findAll('.overview-list__ellipsis')).toHaveLength(1)

    const sixBeforeEnd = await mountOverview({ items: [], total: 8, perPage: 1, page: 6 })
    expect(pageButtons(sixBeforeEnd)).toEqual(['1', '5', '6', '7', '8'])
    expect(sixBeforeEnd.findAll('.overview-list__ellipsis')).toHaveLength(1)
  })

  it('clamps perPage against total', async () => {
    const wrapper = await mountOverview({
      items: [1, 2, 3],
      total: 3,
      perPage: 100,
    })

    expect(pageButtons(wrapper)).toEqual(['1'])
    expect(wrapper.find('.overview-list__nav-button').exists()).toBe(false)
  })

  it('sets aria-busy and disables pagination while loading', async () => {
    const wrapper = await mountOverview({
      items: [1],
      total: 25,
      perPage: 10,
      page: 2,
      loading: true,
    })

    expect(wrapper.find('.overview-list').attributes('aria-busy')).toBe('true')
    expect(wrapper.findAll('button').every(button => button.attributes('disabled') !== undefined)).toBe(true)

    await wrapper.findAll('.overview-list__nav-button')[1]!.trigger('click')
    await wrapper.findAll('.overview-list__page-button')[2]!.trigger('click')
    expect(wrapper.emitted('update:page')).toBeUndefined()

    await wrapper.setProps({ loading: false })
    expect(wrapper.find('.overview-list').attributes('aria-busy')).toBe('false')
    expect(wrapper.findAll('button').some(button => button.attributes('disabled') === undefined)).toBe(true)
  })

  it('emits a corrected page when the current page is out of range', async () => {
    const wrapper = await mountOverview({
      items: [],
      total: 5,
      perPage: 1,
      page: 99,
    })

    expect(wrapper.emitted('update:page')).toEqual([[5]])
    expect(wrapper.find('.overview-list__page-button--active').text()).toBe('5')
  })

  it('emits a corrected page when total or perPage shrinks', async () => {
    const wrapper = await mountOverview({
      items: [],
      total: 5,
      perPage: 1,
      page: 5,
    })

    expect(wrapper.emitted('update:page')).toBeUndefined()

    await wrapper.setProps({ total: 2 })
    expect(wrapper.emitted('update:page')).toEqual([[2]])

    const perPageWrapper = await mountOverview({
      items: [],
      total: 10,
      perPage: 1,
      page: 10,
    })

    await perPageWrapper.setProps({ perPage: 5 })
    expect(perPageWrapper.emitted('update:page')).toEqual([[2]])
  })

  it('shows the empty state only when total is zero', async () => {
    const wrapper = await mountOverview({ items: [], total: 0 })

    expect(wrapper.find('.overview-list__empty').text()).toBe('Geen resultaten gevonden')
    expect(wrapper.find('.overview-list__items').exists()).toBe(false)
    expect(pageButtons(wrapper)).toEqual(['1'])
    expect(wrapper.find('.overview-list__nav-button').exists()).toBe(false)
  })

  it('renders a custom empty slot', async () => {
    const wrapper = await mountSuspended(OverviewList, {
      props: {
        items: [],
        total: 0,
        itemComponent: TestItem,
      },
      slots: {
        empty: '<span class="custom-empty">Niets hier</span>',
      },
    })

    expect(wrapper.find('.custom-empty').text()).toBe('Niets hier')
  })

  it('suppresses the empty state for a transient empty item slice', async () => {
    const wrapper = await mountOverview({
      items: [],
      total: 6,
      perPage: 2,
      page: 99,
    })

    expect(wrapper.find('.overview-list__empty').exists()).toBe(false)
    expect(wrapper.find('.overview-list__items').exists()).toBe(true)
    expect(wrapper.emitted('update:page')).toEqual([[3]])
  })

  it('sanitizes invalid props without throwing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    try {
      const nonArrayItems = await mountOverview({
        items: 'not-an-array',
        total: 3,
      })
      expect(nonArrayItems.findAll('.test-item')).toHaveLength(0)
      expect(nonArrayItems.find('.overview-list__empty').exists()).toBe(false)

      const missingTotal = await mountOverview({
        items: ['only'],
        total: undefined,
      })
      expect(pageButtons(missingTotal)).toEqual(['1'])

      const badPerPage = await mountOverview({
        items: [],
        total: 20,
        perPage: Number.NaN,
      })
      expect(pageButtons(badPerPage)).toEqual(['1', '2'])

      const badPage = await mountOverview({
        items: [],
        total: 10,
        perPage: 1,
        page: Number.NaN,
      })
      expect(badPage.emitted('update:page')).toEqual([[1]])

      const fractionalPage = await mountOverview({
        items: [],
        total: 10,
        perPage: 1,
        page: 2.8,
      })
      expect(fractionalPage.emitted('update:page')).toEqual([[2]])

      const negativePage = await mountOverview({
        items: [],
        total: 10,
        perPage: 1,
        page: -2,
      })
      expect(negativePage.emitted('update:page')).toEqual([[1]])

      const totalBelowItems = await mountOverview({
        items: ['a', 'b'],
        total: 1,
      })
      expect(pageButtons(totalBelowItems)).toEqual(['1'])

      expect(warn).toHaveBeenCalled()
    }
    finally {
      warn.mockRestore()
    }
  })
})
