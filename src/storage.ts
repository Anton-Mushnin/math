import { create } from 'zustand'
import { grades, type Attempt, type Grade } from './engine'

const guestKey = 'math-trainer:v1:guest'
const accountKey = (id: string) => `math-trainer:v1:account:${id}`
export type Progress = {
  grade: Grade
  selection?: { grade: Grade; topicId: string; missionId: string }
  attempts: Attempt[]
  pending: string[]
}
const empty = (): Progress => ({ grade: 6, attempts: [], pending: [] })

function isAttempt(value: unknown): value is Attempt {
  if (!value || typeof value !== 'object') return false
  const row = value as Attempt
  return typeof row.id === 'string' && grades.includes(row.grade) &&
    typeof row.topicId === 'string' && typeof row.missionId === 'string' &&
    (row.mode === 'practice' || row.mode === 'speed') && Number.isFinite(Date.parse(row.completedAt)) &&
    [row.answered, row.correct, row.bestCombo, row.xp, row.stars].every(n => Number.isSafeInteger(n) && n >= 0)
}

export function mergeAttempts(...groups: Attempt[][]) {
  return [...new Map(groups.flat().map(attempt => [attempt.id, attempt])).values()]
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
}

export function readProgress(key: string): Progress {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Progress> | null
    if (!data) return empty()
    return {
      grade: data.grade && grades.includes(data.grade) ? data.grade : 6,
      selection: data.selection,
      attempts: Array.isArray(data.attempts) ? mergeAttempts(data.attempts.filter(isAttempt)) : [],
      pending: Array.isArray(data.pending) ? data.pending.filter(id => typeof id === 'string') : [],
    }
  } catch {
    return empty()
  }
}

function saveProgress(key: string, progress: Progress) {
  try {
    localStorage.setItem(key, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}

type Store = {
  userId: string | null
  progress: Progress
  storageError: boolean
  selectGrade: (grade: Grade) => void
  selectMission: (selection: NonNullable<Progress['selection']>) => void
  record: (attempt: Attempt) => void
  setUser: (id: string | null) => void
  applySync: (id: string, attempts: Attempt[], uploaded: string[]) => void
}
export const useProgress = create<Store>((set, get) => {
  function update(progress: Progress) {
    const { userId } = get()
    const storageError = !saveProgress(userId ? accountKey(userId) : guestKey, progress)
    set({ progress, storageError })
  }

  return {
    userId: null, progress: readProgress(guestKey), storageError: false,
    selectGrade: grade => update({ ...get().progress, grade }),
    selectMission: selection => update({ ...get().progress, selection }),
    record: attempt => {
      const { progress, userId } = get()
      if (progress.attempts.some(row => row.id === attempt.id)) return
      update({
        ...progress,
        attempts: mergeAttempts(progress.attempts, [attempt]),
        pending: userId ? [...progress.pending, attempt.id] : [],
      })
    },
    setUser: id => {
      const current = get()
      if (current.userId === id) return
      if (!id) {
        set({ userId: null, progress: readProgress(guestKey), storageError: false })
        return
      }
      const account = readProgress(accountKey(id))
      const guest = current.userId ? readProgress(guestKey) : current.progress
      const progress = {
        ...account,
        grade: guest.attempts.length || guest.selection ? guest.grade : account.grade,
        selection: guest.selection ?? account.selection,
        attempts: mergeAttempts(account.attempts, guest.attempts),
        pending: [...new Set([...account.pending, ...guest.attempts.map(attempt => attempt.id)])],
      }
      // Keep the guest copy until the account copy has been saved successfully.
      const saved = saveProgress(accountKey(id), progress)
      const guestCleared = saved && saveProgress(guestKey, empty())
      set({ userId: id, progress, storageError: !guestCleared })
    },
    applySync: (id, attempts, uploaded) => {
      const { userId, progress } = get()
      if (userId !== id) return
      update({
        ...progress,
        attempts: mergeAttempts(attempts, progress.attempts),
        pending: progress.pending.filter(attemptId => !uploaded.includes(attemptId)),
      })
    },
  }
})
