import { describe, expect, it } from 'vitest'
import { canPlaySpeed, initialScore, isUnlocked, parseAnswer, scoreAnswer, starsFor, totals, type Attempt } from './engine'
import { topics } from './topics'
import { mergeAttempts } from './storage'

const topic = topics[0]
const [first, second] = topic.missions
const attempt: Attempt = {
  id: 'round-1', grade: 6, topicId: topic.id, missionId: first.id, mode: 'practice',
  completedAt: '2026-12-14T15:00:00.000Z', answered: 10, correct: 8, bestCombo: 4, xp: 100, stars: 2,
}

describe('practice progression', () => {
  it('awards stars at 60%, 80%, and 100%', () => {
    expect([5, 6, 7, 8, 9, 10].map(correct => starsFor(correct, 10))).toEqual([0, 1, 1, 2, 2, 3])
    expect(starsFor(0, 0)).toBe(0)
  })

  it('opens speed after practice and only advances with a star in the same grade', () => {
    expect(canPlaySpeed([], 6, topic, first)).toBe(false)
    expect(canPlaySpeed([{ ...attempt, stars: 0 }], 6, topic, first)).toBe(true)
    expect(isUnlocked([{ ...attempt, stars: 0 }], 6, topic, second)).toBe(false)
    expect(isUnlocked([attempt], 6, topic, second)).toBe(true)
    expect(isUnlocked([attempt], 7, topic, second)).toBe(false)
    expect(isUnlocked([{ ...attempt, mode: 'speed' }], 6, topic, second)).toBe(false)
  })

  it('caps the multiplier at 3 and resets the combo on a mistake', () => {
    const score = Array.from({ length: 12 }).reduce<typeof initialScore>(value => scoreAnswer(value, true), initialScore)
    expect(score).toMatchObject({ combo: 12, bestCombo: 12, correct: 12, xp: 270 })
    expect(scoreAnswer(score, false)).toMatchObject({ combo: 0, bestCombo: 12, answered: 13, xp: 270 })
  })

  it('accepts signed integers and rejects empty or invalid answers', () => {
    expect(parseAnswer(' −12 ')).toBe(-12)
    expect(parseAnswer('0')).toBe(0)
    for (const input of ['', '-', '2.3', '1e3', '1 2', '9007199254740992']) expect(parseAnswer(input)).toBeUndefined()
  })

  it('merges retries by id and counts only the best stars on replays', () => {
    const merged = mergeAttempts([attempt], [attempt, { ...attempt, id: 'round-2', stars: 3 }])
    expect(merged).toHaveLength(2)
    expect(totals(merged)).toEqual({ xp: 200, stars: 3, combo: 4 })
  })
})
