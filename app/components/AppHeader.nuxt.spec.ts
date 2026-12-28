import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import AppHeader from '~/components/AppHeader.vue'

describe('AppHeader', () => {
  it('switches between Dutch and English from the topbar language menu', async () => {
    const wrapper = await mountSuspended(AppHeader)
    const toggle = wrapper.find('.language-select__toggle')
    const searchInput = wrapper.find('.search-bar__input')

    expect(toggle.text()).toContain('Nederlands')
    expect(toggle.attributes('aria-label')).toBe('Huidige keuze: Nederlands. Kies tussen Nederlands en Engels')
    expect(searchInput.attributes('placeholder')).toBe('Welke boodschappen zoek je?')
    expect(wrapper.find('#language-select-dropdown').exists()).toBe(false)

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.findAll('.language-select__option').map(option => option.text())).toEqual([
      'Nederlands',
      'Engels',
    ])

    await wrapper.findAll('.language-select__option')[1]!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(searchInput.attributes('placeholder')).toBe('Which groceries are you looking for?')
    })
    expect(toggle.text()).toContain('English')
    expect(toggle.attributes('aria-label')).toBe('Current selection: English. Choose between Dutch and English')
    expect(wrapper.find('#language-select-dropdown').exists()).toBe(false)

    await toggle.trigger('click')
    await wrapper.findAll('.language-select__option')[0]!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(searchInput.attributes('placeholder')).toBe('Welke boodschappen zoek je?')
    })
    expect(toggle.text()).toContain('Nederlands')
  })

  it('closes the language menu on outside click and Escape', async () => {
    const wrapper = await mountSuspended(AppHeader, { attachTo: document.body })
    const toggle = wrapper.find('.language-select__toggle')

    await toggle.trigger('click')
    expect(wrapper.find('#language-select-dropdown').exists()).toBe(true)

    document.body.click()
    await flushPromises()
    expect(wrapper.find('#language-select-dropdown').exists()).toBe(false)

    await toggle.trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.find('#language-select-dropdown').exists()).toBe(false)
    expect(document.activeElement).toBe(toggle.element)

    wrapper.unmount()
  })
})
