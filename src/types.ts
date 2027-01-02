export type Frequency = 'daily' | 'weekly'

export type Habit = {
  id: string
  name: string
  frequency: Frequency
  color: string
  createdAt: string
  archived: boolean
  anchor?: string
}

export type HabitLog = {
  [habitId: string]: string[]
}
