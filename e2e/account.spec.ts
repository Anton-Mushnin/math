import { expect, test, type BrowserContext } from '@playwright/test'

type Row = { id: string; user_id: string }
const origin = 'https://math-trainer-test.supabase.example'
const accountId = '00000000-0000-0000-0000-000000000001'
const guestAttempt = {
  id: '11111111-1111-1111-1111-111111111111', grade: 6, topicId: 'arithmetic-demo',
  missionId: 'number-trail', mode: 'practice', answered: 10, correct: 10,
  bestCombo: 10, xp: 190, stars: 3, completedAt: '2026-12-14T15:00:00.000Z',
}

test('imports guest progress after sign-in, retries failed sync, and loads records on another device', async ({ page, context, browser }) => {
  const remote = new Map<string, Row>()
  let failAfterFirstWrite = true

  async function mockSupabase(target: BrowserContext) {
    await target.route(`${origin}/**`, async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.pathname === '/auth/v1/otp') {
        return route.fulfill({ json: {} })
      }
      if (url.pathname === '/auth/v1/verify') {
        const { email } = req.postDataJSON()
        return route.fulfill({ json: {
          access_token: 'test-access-token', refresh_token: 'test-refresh-token', expires_in: 3600,
          token_type: 'bearer', user: { id: accountId, email, aud: 'authenticated' },
        } })
      }
      if (url.pathname === '/rest/v1/attempts' && req.method() === 'POST') {
        for (const row of req.postDataJSON() as Row[]) {
          if (row.user_id !== accountId) throw new Error('Unexpected account on attempt')
          remote.set(row.id, row)
        }
        if (failAfterFirstWrite) {
          failAfterFirstWrite = false
          return route.fulfill({ status: 503, json: { message: 'Temporary test failure' } })
        }
        return route.fulfill({ status: 201 })
      }
      if (url.pathname === '/rest/v1/attempts') {
        return route.fulfill({ json: [...remote.values()] })
      }
      return route.fulfill({ status: 404, json: { message: 'Unexpected test request' } })
    })
  }

  async function signIn(target: typeof page) {
    await target.getByLabel('Email address').fill('team@example.com')
    await target.getByRole('button', { name: 'Send sign-in code' }).click()
    await target.getByLabel('Code sent to team@example.com').fill('123456')
    await target.getByRole('button', { name: 'Sign in', exact: true }).click()
  }

  await mockSupabase(context)
  await page.addInitScript(attempt => {
    localStorage.setItem('math-trainer:v1:guest', JSON.stringify({ grade: 6, attempts: [attempt], pending: [] }))
  }, guestAttempt)
  await page.goto('/profile')
  await signIn(page)
  await expect(page.getByRole('status')).toContainText('Sync paused.')
  await page.getByRole('button', { name: 'Sync now' }).click()
  await expect(page.getByRole('status')).toHaveText('Your progress is synced.')
  expect(remote.size).toBe(1)

  const otherContext = await browser.newContext()
  try {
    await mockSupabase(otherContext)
    const otherPage = await otherContext.newPage()
    await otherPage.goto('/profile')
    await signIn(otherPage)
    await expect(otherPage.getByRole('status')).toHaveText('Your progress is synced.')
    await otherPage.getByRole('link', { name: 'Progress' }).click()
    await expect(otherPage.getByText('100% in practice')).toBeVisible()
    expect(remote.size).toBe(1)
  } finally {
    await otherContext.close()
  }
})
