import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import { searchConfig } from '#shared/config/search'
import StoreSearch from '~/components/StoreSearch.vue'

const suggestions = [
  {
    storeId: '3126',
    name: 'Jumbo Eindhoven Nederlandplein',
    address: {
      street: 'Nederlandplein',
      houseNumber: '103',
      postalCode: '5628AJ',
      city: 'EINDHOVEN',
    },
  },
  {
    storeId: '3127',
    name: 'Jumbo Eindhoven Boschdijk',
    address: {
      street: 'Boschdijk',
      houseNumber: '200',
      postalCode: '5611AA',
      city: 'EINDHOVEN',
    },
  },
]

const mountedWrappers = new Set<{ unmount: () => void }>()

afterEach(() => {
  for (const wrapper of mountedWrappers) {
    wrapper.unmount()
  }
  mountedWrappers.clear()
})

async function mountSearch(props: Record<string, unknown> = {}) {
  const wrapper = await mountSuspended(StoreSearch, {
    props: {
      modelValue: '',
      suggestions: [],
      ...props,
    },
    attachTo: document.body,
  })
  mountedWrappers.add(wrapper)
  return wrapper
}

describe('StoreSearch', () => {
  it('renders an accessible combobox input with a clear button only when there is text', async () => {
    const wrapper = await mountSearch()

    const input = wrapper.find('input')
    expect(input.attributes('role')).toBe('combobox')
    expect(input.attributes('aria-label')).toBe('Winkel zoeken')
    expect(input.attributes('placeholder')).toBe('Zoek op winkel, stad of postcode')
    expect(input.attributes('aria-expanded')).toBe('false')
    expect(input.attributes('aria-controls')).toBe('store-search-listbox')
    expect(input.attributes('autocomplete')).toBe('off')
    expect(wrapper.find('.store-search__clear').exists()).toBe(false)

    await wrapper.setProps({ modelValue: 'eindhoven' })
    const clear = wrapper.find('.store-search__clear')
    expect(clear.exists()).toBe(true)
    expect(clear.attributes('aria-label')).toBe('Zoekopdracht wissen')
  })

  it('emits update:modelValue and clear events', async () => {
    const wrapper = await mountSearch({ modelValue: 'eind' })
    const input = wrapper.find('input')

    await input.setValue('eindhoven')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['eindhoven'])

    await wrapper.find('.store-search__clear').trigger('click')
    expect(wrapper.emitted('clear')).toHaveLength(1)
  })

  it('does not show suggestions below the minimum query length', async () => {
    const wrapper = await mountSearch({ modelValue: 'ei', suggestions })
    const input = wrapper.find('input')

    await input.trigger('focus')
    await input.trigger('input')

    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)
    expect(input.attributes('aria-expanded')).toBe('false')
  })

  it('shows suggestions from the minimum length with name and address', async () => {
    const wrapper = await mountSearch({ modelValue: 'eind', suggestions })
    const input = wrapper.find('input')

    await input.trigger('focus')

    const dropdown = wrapper.find('.store-search__dropdown')
    expect(dropdown.exists()).toBe(true)
    expect(input.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('#store-search-listbox').attributes('role')).toBe('listbox')
    const options = wrapper.findAll('[role="option"]')
    expect(options).toHaveLength(2)
    expect(options[0]!.text()).toContain('Jumbo Eindhoven Nederlandplein')
    expect(options[0]!.text()).toContain('Nederlandplein 103')
    expect(options[0]!.text()).toContain('5628 AJ EINDHOVEN')
  })

  it('supports keyboard navigation, selection, and Escape', async () => {
    const wrapper = await mountSearch({ modelValue: 'eind', suggestions })
    const input = wrapper.find('input')
    await input.trigger('focus')

    expect(input.attributes('aria-activedescendant')).toBeUndefined()

    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-activedescendant')).toBe('store-search-option-0')
    expect(wrapper.findAll('[role="option"]')[0]!.attributes('aria-selected')).toBe('true')

    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-activedescendant')).toBe('store-search-option-1')

    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-activedescendant')).toBe('store-search-option-0')

    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(input.attributes('aria-activedescendant')).toBe('store-search-option-1')

    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('select')).toEqual([[suggestions[1]]])
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)
    expect(input.attributes('aria-expanded')).toBe('false')

    await input.trigger('focus')
    await input.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)
  })

  it('selects a suggestion on click and closes the dropdown', async () => {
    const wrapper = await mountSearch({ modelValue: 'eind', suggestions })
    await wrapper.find('input').trigger('focus')

    await wrapper.findAll('[role="option"]')[0]!.trigger('click')

    expect(wrapper.emitted('select')).toEqual([[suggestions[0]]])
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)
  })

  it('shows a non-selectable no-results row when no stores match', async () => {
    const wrapper = await mountSearch({ modelValue: 'xyz', suggestions: [] })
    const input = wrapper.find('input')

    await input.trigger('focus')

    const dropdown = wrapper.find('.store-search__dropdown')
    expect(dropdown.exists()).toBe(true)
    expect(wrapper.findAll('[role="option"]')).toHaveLength(0)
    expect(dropdown.find('[role="status"]').text()).toBe('Geen winkels gevonden')
    expect(wrapper.find('#store-search-listbox').exists()).toBe(true)
  })

  it('closes the dropdown on outside click', async () => {
    const wrapper = await mountSearch({ modelValue: 'eind', suggestions })
    await wrapper.find('input').trigger('focus')
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(true)

    document.body.click()
    await flushPromises()

    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)
  })

  it('hides the dropdown while suggestions are loading and after an error', async () => {
    const wrapper = await mountSearch({
      modelValue: 'eind',
      suggestions,
      suggestionsStatus: 'loading',
    })
    const input = wrapper.find('input')

    await input.trigger('focus')
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)

    await wrapper.setProps({ suggestionsStatus: 'error' })
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(false)

    await wrapper.setProps({ suggestionsStatus: 'loaded' })
    expect(wrapper.find('.store-search__dropdown').exists()).toBe(true)
  })

  it('caps the input value and exposes the configured maxlength', async () => {
    const wrapper = await mountSearch()
    const input = wrapper.find('input')

    expect(input.attributes('maxlength')).toBe(String(searchConfig.maxQueryLength))

    const longValue = 'a'.repeat(searchConfig.maxQueryLength + 5)
    await input.setValue(longValue)

    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([
      'a'.repeat(searchConfig.maxQueryLength),
    ])
  })
})
