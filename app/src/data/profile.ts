export const PROFILE_STORAGE_KEY = 'tarot:profile'
export const PROFILE_SETUP_KEY = 'tarot:profile-completed'
export const PROFILE_STEPS = ['name', 'birthDate', 'birthTime', 'gender'] as const
export type ProfileStep = typeof PROFILE_STEPS[number]
export type Gender = '' | 'female' | 'male' | 'other' | 'undisclosed'
export interface Profile {
  name: string
  birthDate: string
  birthTime: string
  gender: Gender
}

let sessionProfile: Profile | undefined
let completedInSession = false
export const emptyProfile = (): Profile => ({ name: '', birthDate: '', birthTime: '', gender: '' })

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function isValidBirthDate(value: string, today = localDate()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > today) return false
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function isValidBirthTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

function sanitize(value: Partial<Profile>): Profile {
  return {
    name: typeof value.name === 'string' ? value.name.trim().slice(0, 80) : '',
    birthDate: typeof value.birthDate === 'string' && isValidBirthDate(value.birthDate) ? value.birthDate : '',
    birthTime: typeof value.birthTime === 'string' && isValidBirthTime(value.birthTime) ? value.birthTime : '',
    gender: ['female', 'male', 'other', 'undisclosed'].includes(value.gender ?? '') ? value.gender as Gender : ''
  }
}

export function readProfile(): Profile {
  if (sessionProfile) return { ...sessionProfile }
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(PROFILE_STORAGE_KEY) ?? 'null')
    return value && typeof value === 'object' && !Array.isArray(value) ? sanitize(value) : emptyProfile()
  } catch {
    return emptyProfile()
  }
}

export function hasCompletedProfile(): boolean {
  if (completedInSession) return true
  try { return window.localStorage.getItem(PROFILE_SETUP_KEY) === 'true' } catch { return false }
}

export function saveProfile(value: Profile): void {
  sessionProfile = sanitize(value)
  completedInSession = true
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(sessionProfile))
    window.localStorage.setItem(PROFILE_SETUP_KEY, 'true')
  } catch {
    // Keep the profile usable for this session when storage is blocked.
  }
}
