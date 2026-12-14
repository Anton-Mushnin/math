import { ArrowLeft, ArrowRight, Check, Delete, Flame, RotateCcw, Timer, X, Zap } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import {
  accuracy, attemptsFor, bestAttempt, canPlaySpeed, grades, initialScore, isUnlocked, missionStars,
  modes, multiplierFor, parseAnswer, scoreAnswer, starsFor, type Attempt, type Grade, type Mission,
  type Mode, type Topic,
} from './engine'
import { useProgress } from './storage'
import { topics } from './topics'
import { Stars } from './World'

const makePath = (grade: Grade, topic: Topic, mission: Mission, mode: Mode) =>
  `/play/${grade}/${topic.id}/${mission.id}/${mode}`

export function RoundRoute() {
  const params = useParams()
  const location = useLocation()
  const progress = useProgress(state => state.progress)
  const grade = grades.find(value => String(value) === params.grade)
  const topic = topics.find(item => item.id === params.topicId && grade && item.grades.includes(grade))
  const mission = topic?.missions.find(item => item.id === params.missionId)
  const mode = params.mode
  if (!grade || !topic || !mission || (mode !== 'speed' && mode !== 'practice')) return <Navigate to="/" replace />
  if (!isUnlocked(progress.attempts, grade, topic, mission) ||
    (mode === 'speed' && !canPlaySpeed(progress.attempts, grade, topic, mission))) return <Navigate to="/" replace />
  return <Round key={location.key} grade={grade} topic={topic} mission={mission} mode={mode} />
}

function Round({ grade, topic, mission, mode }: {
  grade: Grade; topic: Topic; mission: Mission; mode: Mode
}) {
  const rules = modes[mode]
  const reducedMotion = useReducedMotion()
  const [deadline] = useState(() => rules.durationMs ? Date.now() + rules.durationMs : null)
  const [time, setTime] = useState(() => rules.durationMs ?? 0)
  const [question, setQuestion] = useState(() => mission.generate(grade))
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  const [score, setScore] = useState(initialScore)
  const [result, setResult] = useState<Attempt>()
  const [priorBest] = useState(() => bestAttempt(attemptsFor(useProgress.getState().progress.attempts, grade, topic.id, mission.id, mode), mode))
  const finished = useRef(false)
  const latestScore = useRef(initialScore)
  const field = useRef<HTMLInputElement>(null)
  const advanceButton = useRef<HTMLButtonElement>(null)
  const resultsHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const store = useProgress.getState()
    store.selectGrade(grade)
    store.selectMission({ grade, topicId: topic.id, missionId: mission.id })
  }, [grade, topic.id, mission.id])

  useEffect(() => {
    if (result) resultsHeading.current?.focus()
    else if (feedback === null) field.current?.focus()
    else advanceButton.current?.focus()
  }, [feedback, result])

  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    const final = latestScore.current
    const attempt: Attempt = {
      id: crypto.randomUUID(), grade, topicId: topic.id, missionId: mission.id, mode,
      completedAt: new Date().toISOString(), answered: final.answered, correct: final.correct,
      xp: final.xp, bestCombo: final.bestCombo, stars: mode === 'practice' ? starsFor(final.correct, final.answered) : 0,
    }
    useProgress.getState().record(attempt)
    setResult(attempt)
  }, [grade, topic.id, mission.id, mode])

  useEffect(() => {
    if (!deadline || result) return
    const tick = () => {
      const remaining = Math.max(0, deadline - Date.now())
      setTime(remaining)
      if (!remaining) finish()
    }
    const interval = window.setInterval(tick, 100)
    window.addEventListener('focus', tick)
    tick()
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', tick)
    }
  }, [deadline, finish, result])

  function check(event: FormEvent) {
    event.preventDefault()
    if (finished.current || feedback !== null) return
    if (deadline && Date.now() >= deadline) return finish()
    const parsed = parseAnswer(answer)
    if (parsed === undefined) {
      setError('Enter a whole number, such as 12 or −5.')
      field.current?.focus()
      return
    }
    const correct = parsed === question.answer
    latestScore.current = scoreAnswer(latestScore.current, correct)
    setScore(latestScore.current)
    setFeedback(correct)
  }

  function advance() {
    if (finished.current) return
    if ((deadline && Date.now() >= deadline) || (rules.questionLimit && score.answered >= rules.questionLimit)) return finish()
    let next = mission.generate(grade)
    for (let tries = 0; next.prompt === question.prompt && tries < 4; tries++) next = mission.generate(grade)
    setQuestion(next)
    setAnswer('')
    setError('')
    setFeedback(null)
  }

  if (result) {
    const isRecord = result.correct > 0 && bestAttempt(priorBest ? [priorBest, result] : [result], mode)?.id === result.id
    const attempts = useProgress.getState().progress.attempts
    const next = topic.missions.find(item => item.prerequisite === mission.id && isUnlocked(attempts, grade, topic, item) &&
      !missionStars(attempts, grade, topic, item.id))
    return <div className="round-layout">
      <Link className="back-link" to="/"><ArrowLeft size={17} /> Back to world</Link>
      <motion.section className="panel result" initial={reducedMotion ? false : { opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }}>
        <div className="result-decoration">{mode === 'practice' ? <Stars count={result.stars} /> : <Timer size={38} />}</div>
        <h1 ref={resultsHeading} tabIndex={-1}>{mode === 'speed' ? 'Time’s up!' : 'Practice complete!'}</h1>
        <p>{mission.title}{isRecord ? ' · New personal best' : ''}</p>
        {next && mode === 'practice' && <div className="unlock"><Check size={17} /> {next.title} unlocked</div>}
        {mode === 'practice' && result.stars === 0 && <p>Get at least 6 of 10 correct to earn a star.</p>}
        <div className="result-stats">
          <div><strong>{accuracy(result)}%</strong><span>Accuracy</span></div>
          <div><strong>{result.correct}/{result.answered}</strong><span>Correct</span></div>
          <div><strong>{result.bestCombo}</strong><span>Best combo</span></div>
          <div><strong>+{result.xp}</strong><span>XP earned</span></div>
        </div>
        <div className="result-actions">
          {next && mode === 'practice' && <Link className="button primary" to={makePath(grade, topic, next, 'practice')}>Next mission <ArrowRight size={17} /></Link>}
          <Link className={`button ${next && mode === 'practice' ? 'secondary' : 'primary'}`} to={makePath(grade, topic, mission, mode)}><RotateCcw size={17} /> Play again</Link>
          {mode === 'practice' && <Link className="button secondary" to={makePath(grade, topic, mission, 'speed')}><Timer size={17} /> Speed challenge</Link>}
        </div>
      </motion.section>
    </div>
  }

  const questionNumber = score.answered + Number(feedback === null)
  const seconds = Math.ceil(time / 1000)
  return <div className="round-layout">
    <div className="round-top">
      <Link className="back-link" to="/"><ArrowLeft size={17} /> Exit round</Link>
      <div className="round-meta">
        <span><Flame size={17} /> {score.combo} combo{score.combo > 3 ? ` ×${multiplierFor(score.combo)}` : ''}</span>
        <span><Zap size={16} /> {score.xp} XP</span>
      </div>
    </div>
    <section className="panel round-card">
      <div className="round-header">
        <h1>{mission.title}</h1>
        {mode === 'speed' ? <span className={`timer ${seconds <= 10 ? 'urgent' : ''}`}><Timer size={18} /> <span aria-label={`${seconds} seconds remaining`}>{seconds}s</span></span>
          : <span>Question {questionNumber} of {rules.questionLimit}</span>}
      </div>
      <div className="mission-bar"><span style={{ width: `${100 * (deadline ? time / rules.durationMs! : score.answered / rules.questionLimit!)}%` }} /></div>
      <div className="equation" aria-label={`Solve ${question.prompt}`}>{question.prompt}</div>
      <form onSubmit={check} className="answer-form">
        <label htmlFor="answer" className="sr-only">Your answer</label>
        <input id="answer" ref={field} type="text" autoComplete="off" inputMode="none" maxLength={18}
          placeholder="Your answer" value={answer} readOnly={feedback !== null} aria-invalid={!!error}
          aria-describedby={error ? 'answer-error' : undefined}
          onChange={event => { setAnswer(event.target.value); setError('') }} />
        {error && <p id="answer-error" className="error" role="alert">{error}</p>}
        {feedback === null ? <>
          <div className="keypad" aria-label="Number keypad">
            {['1','2','3','4','5','6','7','8','9','−','0','Backspace'].map(key => <button type="button"
              key={key} aria-label={key === '−' ? 'Minus' : key} onClick={() => {
                setError('')
                setAnswer(value => {
                  if (key === 'Backspace') return value.slice(0, -1)
                  if (key === '−') return /^[-−]/.test(value) ? value.slice(1) : `-${value}`.slice(0, 18)
                  return `${value}${key}`.slice(0, 18)
                })
              }}>{key === 'Backspace' ? <Delete size={20} /> : key}</button>)}
          </div>
          <button className="button primary" type="submit">Check answer <ArrowRight size={17} /></button>
        </> : <>
          <div className={`feedback ${feedback ? 'correct' : 'incorrect'}`} role="status">
            {feedback ? <Check size={21} /> : <X size={21} />}
            <div><strong>{feedback ? 'Correct!' : 'Here’s how to solve it'}</strong><span>{question.explanation}</span></div>
          </div>
          <button ref={advanceButton} className="button primary" type="button" onClick={advance}>
            {score.answered === rules.questionLimit ? 'See results' : 'Next question'} <ArrowRight size={17} />
          </button>
        </>}
      </form>
    </section>
  </div>
}
