import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import AppHeader from '~/components/AppHeader.vue'

describe('AppHeader', () => {
  it('switches between Dutch and English from the topbar language menu', async () => {
    const wrapper = await mountSuspended(AppHeader, { attachTo: document.body })
    const toggle = wrapper.find('.language-select__toggle')

    expect(toggle.text()).toContain('Nederlands')
    expect(toggle.attributes('aria-label')).toBe('Huidige keuze: Nederlands. Kies tussen Nederlands en Engels')
    expect(wrapper.find('.search-bar').exists()).toBe(false)
    expect(wrapper.find('#language-select-dropdown').isVisible()).toBe(false)

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(wrapper.findAll('.language-select__option').map(option => option.text())).toEqual([
      'Nederlands',
      'Engels',
    ])

    await wrapper.findAll('.language-select__option')[1]!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(toggle.text()).toContain('English')
    })
    expect(toggle.attributes('aria-label')).toBe('Current selection: English. Choose between Dutch and English')
    expect(wrapper.find('#language-select-dropdown').isVisible()).toBe(false)

    await toggle.trigger('click')
    await wrapper.findAll('.language-select__option')[0]!.trigger('click')
    await flushPromises()

    await vi.waitFor(() => {
      expect(toggle.text()).toContain('Nederlands')
    })
    wrapper.unmount()
  })

  it('closes the language menu on outside click and Escape', async () => {
    const wrapper = await mountSuspended(AppHeader, { attachTo: document.body })
    const toggle = wrapper.find('.language-select__toggle')

    await toggle.trigger('click')
    expect(wrapper.find('#language-select-dropdown').isVisible()).toBe(true)

    document.body.click()
    await flushPromises()
    expect(wrapper.find('#language-select-dropdown').isVisible()).toBe(false)

    await toggle.trigger('click')
    await toggle.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('#language-select-dropdown').isVisible()).toBe(false)
    expect(document.activeElement).toBe(toggle.element)

    wrapper.unmount()
  })
})
