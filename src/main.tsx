import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/nunito-sans'
import './style.css'
import { ArrowRight, ChartNoAxesColumnIncreasing, Check, ChevronDown, Compass, Flame, Hexagon, Mail, Medal, Star, Timer, UserRound, Zap } from 'lucide-react'
import { StrictMode, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { accuracy, attemptsFor, bestAttempt, grades, missionStars, totals, type Grade } from './engine'
import { RoundRoute } from './Round'
import { useProgress } from './storage'
import { supabase, useAccount } from './supabase'
import { topics } from './topics'
import { Stars, World } from './World'

function Header() {
  const { grade, attempts } = useProgress(state => state.progress)
  const selectGrade = useProgress(state => state.selectGrade)
  const { xp, stars } = totals(attempts)
  return <header className="header">
    <div className="header-inner">
      <Link to="/" className="brand"><span className="brand-mark"><Hexagon size={23} /><span>+</span></span> Math Trainer</Link>
      <nav className="main-nav" aria-label="Main navigation">
        <NavLink to="/" end><Compass size={18} /> World</NavLink>
        <NavLink to="/progress"><ChartNoAxesColumnIncreasing size={18} /> Progress</NavLink>
        <NavLink to="/profile"><UserRound size={17} /> Profile</NavLink>
      </nav>
      <div className="header-actions">
        <span className="header-stat stars-total" aria-label={`${stars} stars`}><Star size={17} /> {stars}</span>
        <span className="header-stat xp-total"><Zap size={17} /> {xp} XP</span>
        <div className="grade-select">
          <select aria-label="Grade" value={grade} onChange={event => selectGrade(Number(event.target.value) as Grade)}>
            {grades.map(value => <option value={value} key={value}>Grade {value}</option>)}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </div>
      </div>
    </div>
  </header>
}

function ProgressPage() {
  const { attempts, grade } = useProgress(state => state.progress)
  const attemptsForGrade = attempts.filter(row => row.grade === grade)
  const { xp, stars, combo } = totals(attemptsForGrade)
  const achievements = [
    { title: 'First round', description: 'Finish a practice round.', earned: attemptsForGrade.some(row => row.mode === 'practice'), Icon: Medal },
    { title: 'Perfect round', description: 'Get all ten answers right in practice.', earned: attemptsForGrade.some(row => row.stars === 3), Icon: Star },
    { title: 'On a roll', description: 'Get five correct answers in a row.', earned: combo >= 5, Icon: Flame },
    { title: 'Against the clock', description: 'Answer a question in a speed challenge.', earned: attemptsForGrade.some(row => row.mode === 'speed' && row.answered > 0), Icon: Timer },
  ]
  return <>
    <div className="page-heading"><h1>Your progress<span className="title-period">.</span></h1><p>Grade {grade} achievements and personal bests.</p></div>
    <div className="progress-layout">
      <section className="panel progress-panel">
        <h2>Personal bests</h2>
        {attemptsForGrade.length === 0 ? <div className="empty"><Compass size={34} />
          <h3>Your first record starts here</h3><p>Play a mission to see your results.</p>
          <Link className="button primary" to="/">Explore world <ArrowRight size={17} /></Link>
        </div> : topics.filter(topic => topic.grades.includes(grade)).map(topic => (
          <div className="records" key={topic.id}>
            <h3>{topic.title}</h3>
            {topic.missions.map(mission => {
              const practice = bestAttempt(attemptsFor(attemptsForGrade, grade, topic.id, mission.id, 'practice'), 'practice')
              const speed = bestAttempt(attemptsFor(attemptsForGrade, grade, topic.id, mission.id, 'speed'), 'speed')
              return <div className="record" key={mission.id}>
                <strong>{mission.title}</strong>
                <span>{practice ? `${accuracy(practice)}% in practice` : 'Practice pending'}</span>
                <span>{speed ? `${speed.correct} correct in 60s` : 'Speed pending'}</span>
                <Stars count={missionStars(attemptsForGrade, grade, topic, mission.id)} />
              </div>
            })}
          </div>
        ))}
      </section>
      <section className="panel progress-panel">
        <h2>Grade {grade} totals</h2>
        <div className="summary-stats">
          <div><Star /><strong>{stars}</strong><span>Stars</span></div>
          <div><Zap /><strong>{xp}</strong><span>XP</span></div>
          <div><Flame /><strong>{combo}</strong><span>Best combo</span></div>
        </div>
        <h3>Achievements</h3>
        <ul className="achievements">{achievements.map(({ title, description, earned, Icon }) => <li key={title}>
          <span className={earned ? 'unlocked' : ''}><Icon size={20} /></span>
          <div><strong>{title}</strong><small>{description}</small></div>
          {earned && <Check size={18} aria-label="Earned" />}
        </li>)}</ul>
      </section>
    </div>
  </>
}

function Profile({ account }: { account: ReturnType<typeof useAccount> }) {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useProgress(state => state.progress.pending.length)
  const [notice, setNotice] = useState('')

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    const address = (sentTo || email).trim()
    try {
      const { error: sendError } = await supabase.auth.signInWithOtp({ email: address })
      if (sendError) throw sendError
      setSentTo(address)
      setNotice('Code sent. Check your email.')
    } catch {
      setError('Couldn’t send a code. Check the address or try again in a minute.')
    } finally {
      setBusy(false)
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setError('')
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({ email: sentTo, token: code.trim(), type: 'email' })
      if (verifyError) throw verifyError
      setSentTo('')
      setCode('')
      setNotice('')
    } catch {
      setError('This code is invalid or expired. Enter the latest code or request a new one.')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    setBusy(true)
    setError('')
    try {
      const { error: signOutError } = await supabase!.auth.signOut({ scope: 'local' })
      if (signOutError) throw signOutError
    } catch {
      setError('Couldn’t sign out. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="page-heading"><h1>Your profile<span className="title-period">.</span></h1><p>Manage how your progress is saved.</p></div>
    <section className="panel profile-panel">
      <span className="profile-icon"><UserRound size={28} /></span>
      {account.session ? <>
        <h2>{account.session.user.email ?? 'Signed in'}</h2>
        <p role="status">{account.status === 'syncing' ? 'Syncing progress…' : account.status === 'error'
          ? 'Sync paused. We’ll retry from this browser.' : pending ? `${pending} round${pending === 1 ? '' : 's'} waiting to sync.` :
          account.status === 'synced' ? 'Your progress is synced.' : 'Your progress is saved in this browser.'}</p>
        <div className="profile-actions">
          <button className="button primary" onClick={() => void account.sync()} disabled={account.status === 'syncing'}>Sync now</button>
          <button className="button secondary" onClick={() => void signOut()} disabled={busy}>Sign out</button>
        </div>
      </> : <>
        <h2>Playing as a guest</h2>
        <p>{supabase ? 'Sign in with an email code to sync your rounds across devices.' : 'Your progress is saved in this browser. Account sign-in is unavailable in this environment.'}</p>
        {supabase && account.ready && (sentTo ? <>
          <form onSubmit={verify}>
            <label htmlFor="code">Code sent to {sentTo}</label>
            <input id="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" required value={code} onChange={event => setCode(event.target.value)} />
            <button className="button primary" disabled={busy}>Sign in <ArrowRight size={17} /></button>
          </form>
          <form onSubmit={sendCode} className="profile-actions">
            <button className="button secondary" disabled={busy}>Send a new code</button>
            <button className="button secondary" type="button" onClick={() => { setSentTo(''); setCode(''); setError(''); setNotice('') }} disabled={busy}>Change email</button>
          </form>
        </> : <form onSubmit={sendCode}>
          <label htmlFor="email">Email address</label>
          <input type="email" id="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          <button className="button primary" disabled={busy}><Mail size={17} /> Send sign-in code</button>
        </form>)}
      </>}
      {!account.session && notice && <p role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  </>
}

function App() {
  const account = useAccount()
  const storageError = useProgress(state => state.storageError)
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header />
    <main id="main" className="main">
      {storageError && <p className="storage-warning" role="alert">Browser storage is unavailable. Progress may be lost when you close this page.</p>}
      <Routes>
        <Route index element={<World />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="profile" element={<Profile account={account} />} />
        <Route path="play/:grade/:topicId/:missionId/:mode" element={account.ready ? <RoundRoute /> : <p role="status">Loading progress…</p>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>)
