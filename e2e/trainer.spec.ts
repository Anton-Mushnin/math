import { expect, test } from '@playwright/test'

test('plays, unlocks, persists, and switches grades', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Explore your world.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Factor Bridge, locked' })).toBeVisible()
  await page.getByLabel('Grade', { exact: true }).selectOption('7')
  await page.getByRole('link', { name: 'Start practice' }).click()
  await expect(page.getByText('Question 1 of 10')).toBeVisible()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByRole('alert')).toHaveText(/Enter a whole number/)
  for (let i = 0; i < 10; i++) {
    const expression = (await page.locator('.equation').innerText()).split(' ')
    const [left, operator, right] = expression
    const result = operator === '+' ? Number(left) + Number(right) : Number(left) - Number(right)
    if (isMobile) {
      for (const character of String(result)) await page.getByRole('button', { name: character === '-' ? 'Minus' : character, exact: true }).click()
      await page.getByRole('button', { name: 'Check answer' }).click()
    } else {
      await page.getByLabel('Your answer').fill(String(result))
      await page.getByLabel('Your answer').press('Enter')
    }
    await expect(page.getByText('Correct!', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: i === 9 ? 'See results' : 'Next question' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Practice complete!' })).toBeVisible()
  await expect(page.getByText('Factor Bridge unlocked')).toBeVisible()
  await expect(page.getByText('100%', { exact: true })).toBeVisible()

  await page.clock.install()
  await page.getByRole('link', { name: 'Speed challenge' }).click()
  await page.getByLabel('Your answer').fill('9999')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Here’s how to solve it')).toBeVisible()
  await page.clock.fastForward(61_000)
  await expect(page.getByRole('heading', { name: 'Time’s up!' })).toBeVisible()
  await page.getByRole('link', { name: 'Progress' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Grade 7 totals' })).toBeVisible()
  await expect(page.getByText('100% in practice')).toBeVisible()
  await expect(page.getByText('0 correct in 60s')).toBeVisible()
  await page.getByLabel('Grade', { exact: true }).selectOption('8')
  await expect(page.getByText('Your first record starts here')).toBeVisible()
})

test('leaving an unfinished round awards no progress', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Start practice' }).click()
  await page.getByLabel('Your answer').fill('5')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('link', { name: 'Exit round' }).click()
  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByText('Your first record starts here')).toBeVisible()
})
