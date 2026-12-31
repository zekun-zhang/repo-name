import type { Habit, HabitLog } from '../types'

type Props = {
  habits: Habit[]
  logs: HabitLog
  today: string
}

export function DailyProgress({ habits, logs, today }: Props) {
  const dailyHabits = habits.filter((h) => h.frequency === 'daily')
  if (dailyHabits.length === 0) return null

  const completed = dailyHabits.filter(
    (h) => (logs[h.id] ?? []).includes(today),
  ).length
  const total = dailyHabits.length
  const pct = Math.round((completed / total) * 100)

  const allDone = completed === total

  return (
    <div className="daily-progress">
      <div className="daily-progress-text">
        <span className="daily-progress-label">Today</span>
        <span className="daily-progress-count">
          {completed}/{total} habits
          {allDone && <span className="daily-progress-done"> — all done!</span>}
        </span>
      </div>
      <div className="daily-progress-bar">
        <div
          className={`daily-progress-fill${allDone ? ' daily-progress-complete' : ''}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
