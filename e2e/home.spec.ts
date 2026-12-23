import { expect, test } from '@nuxt/test-utils/playwright'

const pageOneFirstStoreId = '3126'
const pageTwoFirstStoreId = '4826'
const pageThreeFirstStoreId = '4699'
const lastPageFirstStoreId = '3725'

test.describe('home page', () => {
  test('renders the first page of six stores out of 806', async ({ page, goto }) => {
    await goto('/', { waitUntil: 'hydration' })

    const cards = page.locator('article.item-card')
    await expect(cards).toHaveCount(6)
    await expect(cards.first()).toContainText(`"storeId": "${pageOneFirstStoreId}"`)

    const pagination = page.getByRole('navigation', { name: 'Paginering' })
    await expect(pagination).toBeVisible()
    await expect(pagination.locator('[aria-current="page"]')).toHaveText('1')
    await expect(pagination.getByRole('button', { name: 'Vorige pagina' })).toBeDisabled()
    await expect(pagination.getByRole('button', { name: 'Volgende pagina' })).toBeEnabled()
    await expect(pagination.getByRole('button', { name: 'Ga naar pagina 135' })).toBeVisible()
  })

  test('navigates with next, previous, numbered pages and browser history', async ({ page, goto }) => {
    await goto('/', { waitUntil: 'hydration' })

    const cards = page.locator('article.item-card')
    const pagination = page.getByRole('navigation', { name: 'Paginering' })

    await pagination.getByRole('button', { name: 'Volgende pagina' }).click()
    await expect(page).toHaveURL('/?page=2')
    await expect(pagination.locator('[aria-current="page"]')).toHaveText('2')
    await expect(cards).toHaveCount(6)
    await expect(cards.first()).toContainText(`"storeId": "${pageTwoFirstStoreId}"`)

    await pagination.getByRole('button', { name: 'Ga naar pagina 3' }).click()
    await expect(page).toHaveURL('/?page=3')
    await expect(pagination.locator('[aria-current="page"]')).toHaveText('3')
    await expect(cards.first()).toContainText(`"storeId": "${pageThreeFirstStoreId}"`)

    await pagination.getByRole('button', { name: 'Vorige pagina' }).click()
    await expect(page).toHaveURL('/?page=2')
    await expect(cards.first()).toContainText(`"storeId": "${pageTwoFirstStoreId}"`)

    await page.goBack()
    await expect(page).toHaveURL('/?page=3')
    await expect(cards.first()).toContainText(`"storeId": "${pageThreeFirstStoreId}"`)

    await page.goForward()
    await expect(page).toHaveURL('/?page=2')
    await expect(cards.first()).toContainText(`"storeId": "${pageTwoFirstStoreId}"`)
  })

  test('deep-links to a page from the URL', async ({ page, goto }) => {
    await goto('/?page=2', { waitUntil: 'hydration' })

    const cards = page.locator('article.item-card')
    await expect(cards).toHaveCount(6)
    await expect(cards.first()).toContainText(`"storeId": "${pageTwoFirstStoreId}"`)
    await expect(page.getByRole('navigation', { name: 'Paginering' }).locator('[aria-current="page"]')).toHaveText('2')
  })

  test('corrects invalid URL page values and removes page=1', async ({ page, goto }) => {
    await goto('/?page=abc&foo=bar', { waitUntil: 'hydration' })

    await expect(page).toHaveURL('/?foo=bar')
    await expect(page.getByRole('navigation', { name: 'Paginering' }).locator('[aria-current="page"]')).toHaveText('1')
    await expect(page.locator('article.item-card').first()).toContainText(`"storeId": "${pageOneFirstStoreId}"`)

    await goto('/?page=1', { waitUntil: 'hydration' })

    await expect(page).toHaveURL('/')
    await expect(page.getByRole('navigation', { name: 'Paginering' }).locator('[aria-current="page"]')).toHaveText('1')
  })

  test('clamps an out-of-range high page to the last page and corrects the URL', async ({ page, goto }) => {
    await goto('/?page=999', { waitUntil: 'hydration' })

    await expect(page).toHaveURL('/?page=135')

    const cards = page.locator('article.item-card')
    await expect(cards).toHaveCount(2)
    await expect(cards.first()).toContainText(`"storeId": "${lastPageFirstStoreId}"`)

    const pagination = page.getByRole('navigation', { name: 'Paginering' })
    await expect(pagination.locator('[aria-current="page"]')).toHaveText('135')
    await expect(pagination.getByRole('button', { name: 'Volgende pagina' })).toBeDisabled()
    await expect(pagination.getByRole('button', { name: 'Vorige pagina' })).toBeEnabled()
  })
})
