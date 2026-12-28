import { expect, test } from '@nuxt/test-utils/playwright'

test.describe('language switch', () => {
  test('switches between Dutch and English from the topbar and remembers the choice', async ({ page, goto }) => {
    await goto('/', { waitUntil: 'hydration' })

    const toggle = page.locator('.top-bar .language-select__toggle')
    const searchInput = page.getByRole('searchbox')

    await expect(toggle).toBeVisible()
    await expect(toggle).toContainText('Nederlands')

    await toggle.click()
    const menu = page.locator('#language-select-dropdown')
    await expect(menu).toBeVisible()
    await menu.getByRole('button', { name: 'Engels', exact: true }).click()

    await expect(toggle).toContainText('English')
    await expect(searchInput).toHaveAttribute('placeholder', 'Which groceries are you looking for?')
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toBeVisible()
    await expect(page).toHaveTitle('Jumbo stores')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    await page.reload()

    await expect(toggle).toContainText('English')
    await expect(searchInput).toHaveAttribute('placeholder', 'Which groceries are you looking for?')

    await toggle.click()
    await page.locator('#language-select-dropdown').getByRole('button', { name: 'Dutch', exact: true }).click()

    await expect(toggle).toContainText('Nederlands')
    await expect(searchInput).toHaveAttribute('placeholder', 'Welke boodschappen zoek je?')
    await expect(page).toHaveTitle('Jumbo winkels')
    await expect(page.locator('html')).toHaveAttribute('lang', 'nl')
  })
})
