export const grades = [6, 7, 8, 9] as const
export type Grade = typeof grades[number]
export type Mode = 'practice' | 'speed'
export type Question = {
  kind: 'integer'
  prompt: string
  answer: number
  explanation: string
}
export type Mission = {
  id: string
  title: string
  description: string
  prerequisite?: string
  generate: (grade: Grade) => Question
}
export type Topic = {
  id: string
  title: string
  description: string
  grades: readonly Grade[]
  demo?: boolean
  missions: readonly Mission[]
}
export type GameMode = { questionLimit?: number; durationMs?: number }
export const modes: Record<Mode, GameMode> = {
  practice: { questionLimit: 10 },
  speed: { durationMs: 60_000 },
}

export type Attempt = {
  id: string
  grade: Grade
  topicId: string
  missionId: string
  mode: Mode
  completedAt: string
  answered: number
  correct: number
  bestCombo: number
  xp: number
  stars: number
}
export type Score = Pick<Attempt, 'answered' | 'correct' | 'bestCombo' | 'xp' | 'stars'> & { combo: number }
export const initialScore: Score = { answered: 0, correct: 0, bestCombo: 0, xp: 0, stars: 0, combo: 0 }

export function parseAnswer(value: string): number | undefined {
  const input = value.trim().replace(/^−/, '-')
  if (!/^-?\d+$/.test(input)) return
  const number = Number(input)
  if (Number.isSafeInteger(number)) return number
}

export function starsFor(correct: number, total: number) {
  if (total <= 0) return 0
  if (correct === total) return 3
  if (correct * 100 >= total * 80) return 2
  if (correct * 100 >= total * 60) return 1
  return 0
}

export function multiplierFor(combo: number) {
  return Math.min(3, 1 + Math.floor(Math.max(0, combo - 1) / 3))
}

export function scoreAnswer(score: Score, correct: boolean): Score {
  const combo = correct ? score.combo + 1 : 0
  return {
    ...score,
    combo,
    answered: score.answered + 1,
    correct: score.correct + Number(correct),
    bestCombo: Math.max(score.bestCombo, combo),
    xp: score.xp + (correct ? 10 * multiplierFor(combo) : 0),
  }
}

export function accuracy(score: Pick<Score, 'correct' | 'answered'>) {
  return score.answered ? Math.round(100 * score.correct / score.answered) : 0
}

export function attemptsFor(attempts: Attempt[], grade: Grade, topicId: string, missionId: string, mode?: Mode) {
  return attempts.filter(attempt => attempt.grade === grade && attempt.topicId === topicId &&
    attempt.missionId === missionId && (mode === undefined || attempt.mode === mode))
}

export function missionStars(attempts: Attempt[], grade: Grade, topic: Topic, missionId: string) {
  return attemptsFor(attempts, grade, topic.id, missionId, 'practice').reduce((best, attempt) => Math.max(best, attempt.stars), 0)
}

export function isUnlocked(attempts: Attempt[], grade: Grade, topic: Topic, mission: Mission) {
  return !mission.prerequisite || missionStars(attempts, grade, topic, mission.prerequisite) > 0
}

export function canPlaySpeed(attempts: Attempt[], grade: Grade, topic: Topic, mission: Mission) {
  return attemptsFor(attempts, grade, topic.id, mission.id, 'practice').length > 0
}

export function bestAttempt(attempts: Attempt[], mode: Mode) {
  return attempts.reduce<Attempt | undefined>((best, attempt) => {
    if (!best) return attempt
    const primary = mode === 'speed' ? attempt.correct - best.correct : accuracy(attempt) - accuracy(best)
    return primary > 0 || (primary === 0 && attempt.xp > best.xp) ? attempt : best
  }, undefined)
}

export function totals(attempts: Attempt[]) {
  const stars = new Map<string, number>()
  let xp = 0
  let combo = 0
  for (const attempt of attempts) {
    const key = JSON.stringify([attempt.grade, attempt.topicId, attempt.missionId])
    stars.set(key, Math.max(stars.get(key) ?? 0, attempt.stars))
    xp += attempt.xp
    combo = Math.max(combo, attempt.bestCombo)
  }
  return { xp, combo, stars: [...stars.values()].reduce((sum, value) => sum + value, 0) }
}
