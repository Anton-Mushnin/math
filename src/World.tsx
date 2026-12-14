import { ArrowRight, Check, Compass, Flag, LockKeyhole, Play, Star, Timer } from 'lucide-react'
import { Link } from 'react-router-dom'
import { canPlaySpeed, isUnlocked, missionStars, type Attempt, type Grade, type Topic } from './engine'
import { useProgress } from './storage'
import { topics } from './topics'

const positions = [[171, 304], [390, 224], [608, 126]]
const palettes = [
  ['#d9cfff', '#8b72e8', '#ac95fc'],
  ['#dbe4ff', '#7686d5', '#a0adf1'],
  ['#e6d9ff', '#9275cc', '#ba9ce5'],
]

function Tile({ x, y, size, colors, depth = 40 }: {
  x: number; y: number; size: number; colors: string[]; depth?: number
}) {
  const h = size * .47
  return <g transform={`translate(${x} ${y})`}>
    <path d={`M-${size} 0 0 ${h} 0 ${h + depth} -${size} ${depth}Z`} fill={colors[1]} />
    <path d={`M${size} 0 0 ${h} 0 ${h + depth} ${size} ${depth}Z`} fill={colors[2]} />
    <path d={`M-${size} 0 0 -${h} ${size} 0 0 ${h}Z`} fill={colors[0]} />
    <path d={`M-${size} 0 0 ${h} ${size} 0`} stroke="white" strokeOpacity=".5" fill="none" />
  </g>
}

function Landscape({ stars }: { stars: number[] }) {
  const lit = ['#bbf4e9', '#53aaad', '#82d4ca']
  return <svg className="landscape" viewBox="0 0 780 460" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="diamond-grid" width="88" height="44" patternUnits="userSpaceOnUse">
        <path d="M0 22 44 0l44 22-44 22Z" stroke="#a699da" strokeOpacity=".28" fill="none" />
      </pattern>
      <radialGradient id="land-glow"><stop stopColor="#f1eaff"/><stop offset="1" stopColor="#e5ddfa"/></radialGradient>
      <pattern id="hatch" width="8" height="8" patternTransform="rotate(27)" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#7863bc" strokeOpacity=".23" strokeWidth="2" />
      </pattern>
      <filter id="island-shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
    </defs>
    <path d="M0 0h780v460H0z" fill="url(#land-glow)" />
    <path d="M0 0h780v460H0z" fill="url(#diamond-grid)" />
    <g fill="#a28bde" opacity=".34" filter="url(#island-shadow)">
      <ellipse cx="171" cy="403" rx="111" ry="27" />
      <ellipse cx="390" cy="320" rx="102" ry="23" />
      <ellipse cx="608" cy="222" rx="111" ry="23" />
    </g>
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M256 299 293 280 318 292 360 269 M479 213 515 195 534 205 585 179" stroke="white" strokeWidth="15" />
      <path d="M256 299 293 280 318 292 360 269" stroke={stars[0] ? '#23877e' : '#957ce2'} strokeWidth="4" strokeDasharray="4 9" />
      <path d="M479 213 515 195 534 205 585 179" stroke={stars[1] ? '#23877e' : '#957ce2'} strokeWidth="4" strokeDasharray="4 9" />
    </g>
    <Tile x={78} y={193} size={25} colors={palettes[0]} depth={17} />
    <Tile x={688} y={283} size={35} colors={palettes[2]} depth={22} />
    <Tile x={503} y={361} size={32} colors={palettes[1]} depth={25} />
    <Tile x={304} y={119} size={22} colors={palettes[2]} depth={15} />
    {positions.map(([x, y], i) => <g key={x}>
      <Tile x={x} y={y + 29} size={i === 1 ? 104 : 115} colors={stars[i] ? lit : palettes[i]} depth={38} />
      <Tile x={x} y={y + 21} size={i === 1 ? 84 : 95} colors={stars[i] ? ['#e0fff6', '#8cdbcc', '#a9ece2'] : ['#f8f4ff', '#bdacf3', '#d0c1ff']} depth={13} />
      <path transform={`translate(${x} ${y + 22})`} d="M-66 0 0-31 66 0 0 31Z" fill="url(#hatch)" stroke="#baa8e9" strokeOpacity=".6" />
      <Tile x={x - 48} y={y + 14} size={13} colors={stars[i] ? lit : palettes[i]} depth={13} />
      <Tile x={x + 48} y={y + 26} size={12} colors={stars[i] ? lit : palettes[i]} depth={12} />
    </g>)}
    <g fill="none" stroke="#9278da" strokeWidth="2" opacity=".8">
      <path d="M128 98v20m-10-10h20M688 357v18m-9-9h18M418 85v14m-7-7h14M320 393v12m-6-6h12" />
      <path d="m736 151 8 10-8 10-8-10Z M72 366l6 8-6 8-6-8Z" />
    </g>
    <g fill="#fff"><circle cx="202" cy="176" r="4"/><circle cx="541" cy="78" r="3"/><circle cx="625" cy="314" r="4"/><circle cx="357" cy="369" r="3"/></g>
  </svg>
}

export function Stars({ count, className = '' }: { count: number; className?: string }) {
  return <span className={`stars ${className}`} aria-label={`${count} of 3 stars`} role="img">
    {[1, 2, 3].map(value => <Star key={value} className={value <= count ? 'earned' : ''} aria-hidden="true" />)}
  </span>
}

export function MapPanel({ topic, grade, attempts, active, onSelect }: {
  topic: Topic; grade: Grade; attempts: Attempt[]; active: string; onSelect: (id: string) => void
}) {
  const stars = topic.missions.map(mission => missionStars(attempts, grade, topic, mission.id))
  const useLandscape = topic.demo && topic.missions.length === positions.length
  return <section className="map-frame" aria-label={`${topic.title} map`}>
    {useLandscape && <Landscape stars={stars} />}
    <div className="map-label"><Compass size={16} /><strong>{topic.title}</strong>{topic.demo && <small>Demo world</small>}</div>
    <div className={useLandscape ? 'map-nodes' : 'map-generic'}>
      {topic.missions.map((mission, i) => {
        const locked = !isUnlocked(attempts, grade, topic, mission)
        const [x, y] = positions[i] ?? [0, 0]
        const Icon = locked ? LockKeyhole : stars[i] ? Check : Play
        return <button key={mission.id} className={`map-node ${locked ? 'locked' : stars[i] ? 'cleared' : ''}`}
          style={useLandscape ? { left: `${100 * x / 780}%`, top: `${100 * y / 460}%` } : {}}
          aria-pressed={active === mission.id}
          aria-label={`${mission.title}${locked ? ', locked' : ''}`}
          onClick={() => onSelect(mission.id)}>
          <span className="node-icon"><Icon size={19} fill={Icon === Play ? 'currentColor' : 'none'} /></span>
          <span className="node-name">{mission.title}</span>
        </button>
      })}
    </div>
    <div className="map-legend"><span className="legend-dot" /> Available <span className="legend-dot done" /> Completed</div>
  </section>
}

export function World() {
  const { grade, attempts, selection } = useProgress(state => state.progress)
  const select = useProgress(state => state.selectMission)
  const available = topics.filter(topic => topic.grades.includes(grade) && topic.missions.length > 0)
  const topic = available.find(item => selection?.grade === grade && selection.topicId === item.id) ?? available[0]
  if (!topic) return <section className="panel empty"><Compass /><h1>No worlds for Grade {grade} yet</h1><p>Choose a different grade to play.</p></section>

  const mission = topic.missions.find(item => selection?.grade === grade && selection.missionId === item.id) ??
    topic.missions.find(item => isUnlocked(attempts, grade, topic, item) && !missionStars(attempts, grade, topic, item.id)) ?? topic.missions[0]
  const unlocked = isUnlocked(attempts, grade, topic, mission)
  const speed = canPlaySpeed(attempts, grade, topic, mission)
  const completed = topic.missions.filter(item => missionStars(attempts, grade, topic, item.id) > 0).length
  const path = `/play/${grade}/${topic.id}/${mission.id}`

  return <>
    <div className="page-heading world-heading">
      <div><h1>Explore your world<span className="title-period">.</span></h1>
        <p>{topic.description}</p></div>
      <div className="world-grade"><Flag size={16} /> Grade {grade} world</div>
    </div>
    {available.length > 1 && <div className="topic-tabs" aria-label="Topics">{available.map(item =>
      <button key={item.id} aria-pressed={item.id === topic.id} onClick={() => select({ grade, topicId: item.id, missionId: item.missions[0].id })}>{item.title}</button>
    )}</div>}
    <div className="world-layout">
      <MapPanel topic={topic} grade={grade} attempts={attempts} active={mission.id} onSelect={missionId => select({ grade, topicId: topic.id, missionId })} />
      <aside className="panel mission-panel" aria-label="Mission details">
        <div className="mission-heading"><h2>Missions</h2><span>{completed}/{topic.missions.length} complete</span></div>
        <div className="mission-bar" aria-hidden="true"><span style={{ width: `${completed / topic.missions.length * 100}%` }} /></div>
        <div className="mission-list">
          {topic.missions.map((item, i) => {
            const stars = missionStars(attempts, grade, topic, item.id)
            const locked = !isUnlocked(attempts, grade, topic, item)
            return <button key={item.id} className={`mission-row ${item.id === mission.id ? 'selected' : ''}`}
              aria-pressed={item.id === mission.id} onClick={() => select({ grade, topicId: topic.id, missionId: item.id })}>
              <span className={`mission-index ${stars ? 'complete' : ''}`}>{stars ? <Check size={15} /> : locked ? <LockKeyhole size={14} /> : i + 1}</span>
              <span><strong>{item.title}</strong><small>{locked ? 'Locked' : stars ? 'Completed' : 'Ready to play'}</small></span>
              {stars > 0 && <Stars count={stars} />}
            </button>
          })}
        </div>
        <div className="mission-action">
          <h3>{mission.title}</h3>
          <p>{unlocked ? mission.description : `Earn a star in ${topic.missions.find(item => item.id === mission.prerequisite)?.title ?? 'the previous mission'} to unlock this mission.`}</p>
          {unlocked ? <Link className="button primary" to={`${path}/practice`}>Start practice <ArrowRight size={18} /></Link> :
            <span className="button disabled"><LockKeyhole size={16} /> Mission locked</span>}
          {speed && <Link className="button secondary" to={`${path}/speed`}><Timer size={17} /> Speed challenge</Link>}
        </div>
      </aside>
    </div>
    <div className="world-note"><Star size={18} /><p><strong>One star opens the next mission.</strong> Earn stars in practice and come back to beat your best.</p></div>
  </>
}

