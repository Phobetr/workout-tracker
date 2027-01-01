import type { Programme, Session, Week } from './programme'
import type { Progress } from './schedule'

interface UndoProps {
  programme: Programme
  progress: Progress
  onUndo: () => void
}

/** What was last finished or skipped, which may be in an earlier week. */
export function UndoLine({ programme, progress, onUndo }: UndoProps) {
  const id = progress.lastId
  const last = programme.weeks.flatMap((w) => w.sessions).find((s) => s.id === id)
  const status = last && progress.statuses[last.id]
  if (!last || !status) return null
  return (
    <div className="tip row">
      <p role="status">
        {last.name} {status}
      </p>
      <button className="link" onClick={onUndo}>
        Undo
      </button>
    </div>
  )
}

interface ListProps {
  week: Week
  progress: Progress
  nextId: string
  onChoose: (id: string) => void
}

export function WeekList({ week, progress, nextId, onChoose }: ListProps) {
  return (
    <ul className="list">
      {week.sessions.map((session) => (
        <li key={session.id}>
          <Item session={session} status={progress.statuses[session.id]} next={session.id === nextId} onChoose={onChoose} />
        </li>
      ))}
    </ul>
  )
}

interface ItemProps {
  session: Session
  status: 'done' | 'skipped' | undefined
  next: boolean
  onChoose: (id: string) => void
}

function Item({ session, status, next, onChoose }: ItemProps) {
  const fixed = session.kind === 'rest' ? 'Rest' : status === 'done' ? 'Done' : null
  if (fixed) {
    return (
      <div>
        <b>{session.name}</b> <span className="tag quiet">{fixed}</span>
      </div>
    )
  }
  return (
    <button onClick={() => onChoose(session.id)}>
      <b>{session.name}</b>{' '}
      {status === 'skipped' ? (
        <span className="tag quiet">Skipped</span>
      ) : (
        next && <span className="tag">Next</span>
      )}
    </button>
  )
}
