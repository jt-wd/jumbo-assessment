import { expect, test } from '@nuxt/test-utils/playwright'

test.describe('home page', () => {
  test('renders the landing page', async ({ page, goto }) => {
    await goto('/', { waitUntil: 'hydration' })

    await expect(page.getByRole('heading', { name: 'Get started' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Documentation' })).toBeVisible()
  })
})
