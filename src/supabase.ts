import { createClient, type Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Attempt } from './engine'
import { useProgress } from './storage'

type AttemptRow = {
  id: string
  user_id: string
  grade: Attempt['grade']
  topic_id: string
  mission_id: string
  mode: Attempt['mode']
  completed_at: string
  answered: number
  correct: number
  best_combo: number
  xp: number
  stars: number
}

function toRow(userId: string, attempt: Attempt): AttemptRow {
  const { id, grade, topicId, missionId, mode, completedAt, answered, correct, bestCombo, xp, stars } = attempt
  return { id, user_id: userId, grade, topic_id: topicId, mission_id: missionId, mode, completed_at: completedAt, answered, correct, best_combo: bestCombo, xp, stars }
}

function fromRow(row: AttemptRow): Attempt {
  const { id, grade, topic_id, mission_id, mode, completed_at, answered, correct, best_combo, xp, stars } = row
  return { id, grade, topicId: topic_id, missionId: mission_id, mode, completedAt: new Date(completed_at).toISOString(), answered, correct, bestCombo: best_combo, xp, stars }
}

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
export const supabase = url && /^https?:\/\//.test(url) && key ? createClient(url, key) : null

async function uploadAndRead(userId: string, attempts: Attempt[]) {
  const client = supabase!
  for (let index = 0; index < attempts.length; index += 200) {
    const rows = attempts.slice(index, index + 200).map(attempt => toRow(userId, attempt))
    const { error } = await client.from('attempts').upsert(rows, { onConflict: 'user_id,id', ignoreDuplicates: true })
    if (error) throw error
  }
  const history: Attempt[] = []
  const size = 500
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client.from('attempts').select('*').eq('user_id', userId)
      .order('id').range(offset, offset + size - 1).returns<AttemptRow[]>()
    if (error) throw error
    history.push(...data.map(fromRow))
    if (data.length < size) return history
  }
}

export function useAccount() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!supabase)
  const [status, setStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle')
  const pending = useProgress(state => state.progress.pending)
  const syncing = useRef(false)
  const synchronizedUser = useRef<string | null>(null)

  useEffect(() => {
    const { data } = supabase?.auth.onAuthStateChange((_event, nextSession) => {
      useProgress.getState().setUser(nextSession?.user.id ?? null)
      setSession(nextSession)
      setReady(true)
    }) ?? {}
    return () => data?.subscription.unsubscribe()
  }, [])

  const id = session?.user.id
  const sync = useCallback(async () => {
    const state = useProgress.getState()
    if (!supabase || !id || state.userId !== id || syncing.current) return
    synchronizedUser.current = id
    syncing.current = true
    setStatus('syncing')
    const queued = new Set(state.progress.pending)
    try {
      const history = await uploadAndRead(id, state.progress.attempts.filter(attempt => queued.has(attempt.id)))
      useProgress.getState().applySync(id, history, [...queued])
      setStatus(useProgress.getState().userId === id ? 'synced' : 'idle')
    } catch {
      setStatus(useProgress.getState().userId === id ? 'error' : 'idle')
    } finally {
      syncing.current = false
    }
  }, [id])

  useEffect(() => {
    if (id && (pending.length || synchronizedUser.current !== id)) void sync()
  }, [id, pending, sync])

  useEffect(() => {
    if (!id) return
    const refresh = () => { if (!document.hidden) void sync() }
    const interval = window.setInterval(refresh, 20_000)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [id, sync])

  return { ready, session, status: id ? status : 'idle', sync }
}
