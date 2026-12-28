import { expect, test } from '@nuxt/test-utils/playwright'

const storeName = 'Jumbo Eindhoven Nederlandplein'

test.describe('store search', () => {
  test('filters the overview from typing, updates the URL, and clears', async ({ page, goto }) => {
    await goto('/', { waitUntil: 'hydration' })

    const search = page.getByRole('combobox', { name: 'Winkel zoeken' })
    const cards = page.locator('article.item-card')

    await search.fill('eindhoven')

    await expect(page).toHaveURL('/?q=eindhoven')
    await expect(cards).toHaveCount(6)
    await expect(cards.first()).toContainText(storeName)

    const pagination = page.getByRole('navigation', { name: 'Paginering' })
    await expect(pagination.locator('[aria-current="page"]')).toHaveText('1')
    await expect(pagination.getByRole('button', { name: 'Ga naar pagina 3' })).toBeVisible()
    await expect(pagination.getByRole('button', { name: 'Ga naar pagina 4' })).toHaveCount(0)

    await search.fill('eindhoven plein')
    await expect(page).toHaveURL('/?q=eindhoven+plein')
    await expect(cards).toHaveCount(6)
    await expect(cards.first()).toContainText(storeName)
    await expect(pagination.getByRole('button', { name: 'Ga naar pagina 2' })).toHaveCount(0)

    await page.locator('.store-search__clear').click()
    await expect(page).toHaveURL('/')
    await expect(search).toHaveValue('')
    await expect(cards).toHaveCount(6)
    await expect(pagination.getByRole('button', { name: 'Ga naar pagina 135' })).toBeVisible()
  })

  test('shows autocomplete suggestions from three characters and applies a selection', async ({ page, goto }) => {
    const suggestionRequests: string[] = []
    page.on('request', (request) => {
      if (request.url().includes('/api/stores/suggestions')) {
        suggestionRequests.push(request.url())
      }
    })

    await goto('/', { waitUntil: 'hydration' })

    const search = page.getByRole('combobox', { name: 'Winkel zoeken' })
    await search.fill('ei')
    await expect(page).toHaveURL('/?q=ei')
    await page.waitForTimeout(400)
    expect(suggestionRequests).toHaveLength(0)
    await expect(page.locator('.store-search__dropdown')).toHaveCount(0)

    await search.fill('eind')
    await expect(page).toHaveURL('/?q=eind')

    const options = page.getByRole('option')
    await expect(options).toHaveCount(5)
    await expect(options.first()).toContainText(storeName)
    await expect(options.first()).toContainText('Nederlandplein 103, 5628 AJ EINDHOVEN')
    expect(suggestionRequests).toHaveLength(1)

    await options.first().click()

    await expect(search).toHaveValue(storeName)
    await expect(page).toHaveURL(url => new URL(url).searchParams.get('q') === storeName)
    await expect(page.locator('.store-search__dropdown')).toHaveCount(0)
    await expect(page.locator('article.item-card')).toHaveCount(1)
    await expect(page.locator('article.item-card').first()).toContainText(storeName)
  })

  test('supports keyboard selection and shows a no-results row', async ({ page, goto }) => {
    await goto('/?q=eind', { waitUntil: 'hydration' })

    const search = page.getByRole('combobox', { name: 'Winkel zoeken' })
    await search.focus()

    const options = page.getByRole('option')
    await expect(options).toHaveCount(5)

    await search.press('ArrowDown')
    await search.press('ArrowDown')
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
    await search.press('Enter')

    await expect(search).toHaveValue('Jumbo Eindhoven Gerretsonplein')
    await expect(page.locator('.store-search__dropdown')).toHaveCount(0)
    await expect(page.locator('article.item-card')).toHaveCount(1)

    await search.fill('xyzzy')
    await expect(page).toHaveURL('/?q=xyzzy')
    await expect(page.locator('.store-search__dropdown')).toBeVisible()
    await expect(page.getByRole('option')).toHaveCount(0)
    await expect(page.locator('.store-search__no-results')).toHaveText('Geen winkels gevonden')
    await expect(page.locator('.overview-list__empty')).toContainText("Geen winkels gevonden voor 'xyzzy'")
  })

  test('deep-links the query, keeps it across pagination, and restores it via browser history', async ({ page, goto }) => {
    await goto('/?q=eindhoven', { waitUntil: 'hydration' })

    const cards = page.locator('article.item-card')
    const pagination = page.getByRole('navigation', { name: 'Paginering' })

    await expect(page.getByRole('combobox', { name: 'Winkel zoeken' })).toHaveValue('eindhoven')
    await expect(cards).toHaveCount(6)
    await expect(cards.first()).toContainText(storeName)

    await pagination.getByRole('button', { name: 'Volgende pagina' }).click()
    await expect(page).toHaveURL('/?q=eindhoven&page=2')
    await expect(cards.first()).toContainText('Jumbo Eindhoven Victoriapark')

    await page.goBack()
    await expect(page).toHaveURL('/?q=eindhoven')
    await expect(cards.first()).toContainText(storeName)
    await expect(pagination.locator('[aria-current="page"]')).toHaveText('1')

    await page.goForward()
    await expect(page).toHaveURL('/?q=eindhoven&page=2')
    await expect(cards.first()).toContainText('Jumbo Eindhoven Victoriapark')
  })

  test('escapes query text in the empty state and clears search to page 1', async ({ page, goto }) => {
    await goto('/?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E&page=2&foo=bar', { waitUntil: 'hydration' })

    const empty = page.locator('.overview-list__empty')
    await expect(empty).toBeVisible()
    await expect(empty).toContainText("Geen winkels gevonden voor '<script>alert(1)</script>'")
    await expect(empty.locator('script')).toHaveCount(0)

    await empty.getByRole('button', { name: 'Zoekopdracht wissen' }).click()

    await expect(page).toHaveURL('/?foo=bar')
    await expect(page.locator('article.item-card')).toHaveCount(6)
    await expect(page.getByRole('navigation', { name: 'Paginering' }).locator('[aria-current="page"]')).toHaveText('1')
    await expect(page.getByRole('combobox', { name: 'Winkel zoeken' })).toHaveValue('')
  })

  test('shows query-aware english copy after switching language', async ({ page, goto }) => {
    await goto('/?q=xyzzy', { waitUntil: 'hydration' })

    await page.locator('.top-bar .language-select__toggle').click()
    await page.locator('#language-select-dropdown').getByRole('button', { name: 'Engels', exact: true }).click()

    const search = page.getByRole('combobox', { name: 'Search stores' })
    await expect(search).toHaveAttribute('placeholder', 'Search by store, city, or postal code')
    await expect(page.locator('.overview-list__empty')).toContainText("No stores found for 'xyzzy'")
    await expect(page.getByRole('button', { name: 'Clear search' }).first()).toBeVisible()
  })
})
