import { expect, test } from '@nuxt/test-utils/playwright'

test.describe('language switch', () => {
  test('switches between Dutch and English from the topbar and remembers the choice', async ({ page, goto }) => {
    await goto('/', { waitUntil: 'hydration' })

    const toggle = page.locator('.top-bar .language-select__toggle')
    const searchInput = page.getByRole('combobox')

    await expect(toggle).toBeVisible()
    await expect(toggle).toContainText('Nederlands')

    await toggle.click()
    const menu = page.locator('#language-select-dropdown')
    await expect(menu).toBeVisible()
    await menu.getByRole('button', { name: 'Engels', exact: true }).click()

    await expect(toggle).toContainText('English')
    await expect(searchInput).toHaveAttribute('placeholder', 'Search by store, city, or postal code')
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toBeVisible()
    await expect(page).toHaveTitle('Jumbo stores')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    await page.reload()

    await expect(toggle).toContainText('English')
    await expect(searchInput).toHaveAttribute('placeholder', 'Search by store, city, or postal code')

    await toggle.click()
    await page.locator('#language-select-dropdown').getByRole('button', { name: 'Dutch', exact: true }).click()

    await expect(toggle).toContainText('Nederlands')
    await expect(searchInput).toHaveAttribute('placeholder', 'Zoek op winkel, stad of postcode')
    await expect(page).toHaveTitle('Jumbo winkels')
    await expect(page.locator('html')).toHaveAttribute('lang', 'nl')
  })

  test('is visible and keyboard operable on a narrow viewport', async ({ page, goto }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await goto('/', { waitUntil: 'hydration' })

    const toggle = page.getByRole('button', { name: /Huidige keuze|Current selection/ })
    const options = page.locator('#language-select-dropdown')
    const dutch = options.getByRole('button', { name: 'Nederlands' })
    const english = options.getByRole('button', { name: 'Engels' })

    await expect(toggle).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(toggle).toBeFocused()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.press('Enter')
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')

    await page.keyboard.press('Tab')
    await expect(dutch).toBeFocused()
    await expect(dutch).toHaveAttribute('aria-current', 'true')
    await page.keyboard.press('ArrowDown')
    await expect(english).toBeFocused()
    await page.keyboard.press('Home')
    await expect(dutch).toBeFocused()
    await page.keyboard.press('End')
    await expect(english).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: /Jumbo logo/ })).toBeFocused()
    await expect(options).toBeHidden()

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('ArrowUp')
    await expect(english).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(options).toBeHidden()
    await expect(toggle).toBeFocused()

    await page.keyboard.press('ArrowDown')
    await expect(dutch).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(english).toBeFocused()
    await page.keyboard.press('Space')
    await expect(options).toBeHidden()
    await expect(toggle).toBeFocused()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })
})
