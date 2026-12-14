// @vitest-environment jsdom
import { expect, it } from 'vitest'
import type { Attempt } from './engine'
import { useProgress } from './storage'

const guest: Attempt = {
  id: 'guest-round', grade: 6, topicId: 'arithmetic-demo', missionId: 'number-trail', mode: 'practice',
  completedAt: '2026-12-14T16:00:00Z', answered: 10, correct: 6, bestCombo: 3, xp: 60, stars: 1,
}

it('keeps guest imports idempotent, preserves newly queued results and isolates account caches', () => {
  const state = useProgress.getState
  state().record(guest)
  state().setUser('a')
  expect(state().progress.pending).toEqual([guest.id])
  expect(state().progress.attempts).toEqual([guest])

  const later = { ...guest, id: 'another-round' }
  state().record(later)
  state().applySync('a', [guest], [guest.id])
  expect(state().progress.pending).toEqual([later.id])
  expect(state().progress.attempts).toHaveLength(2)

  state().setUser(null)
  expect(state().progress.attempts).toEqual([])
  state().setUser('b')
  state().applySync('a', [guest], [])
  expect(state().progress.attempts).toEqual([])

  state().setUser('a')
  expect(state().progress.attempts).toHaveLength(2)
  expect(state().progress.pending).toEqual([later.id])
})
