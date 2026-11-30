import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let values: Map<string, string>
beforeEach(() => {
  vi.resetModules()
  values = new Map()
  vi.stubGlobal('window', { localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value)
  } })
})
afterEach(() => vi.unstubAllGlobals())

describe('local profile', () => {
  it('persists all four fields across sessions and returns independent copies', async () => {
    const first = await import('./profile')
    expect(first.hasCompletedProfile()).toBe(false)
    first.saveProfile({ name: '  Ánh  ', birthDate: '2000-02-29', birthTime: '23:59', gender: 'female' })
    const copy = first.readProfile()
    copy.name = 'Changed'
    vi.resetModules()
    const next = await import('./profile')
    expect(next.hasCompletedProfile()).toBe(true)
    expect(next.readProfile()).toEqual({ name: 'Ánh', birthDate: '2000-02-29', birthTime: '23:59', gender: 'female' })
  })

  it('allows every field to be skipped and completes setup once', async () => {
    const profile = await import('./profile')
    profile.saveProfile(profile.emptyProfile())
    vi.resetModules()
    const next = await import('./profile')
    expect(next.hasCompletedProfile()).toBe(true)
    expect(next.readProfile()).toEqual(next.emptyProfile())
  })

  it('retains the profile in session when storage is blocked', async () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('Blocked') } })
    const profile = await import('./profile')
    profile.saveProfile({ ...profile.emptyProfile(), name: 'Minh' })
    expect(profile.hasCompletedProfile()).toBe(true)
    expect(profile.readProfile().name).toBe('Minh')
  })

  it('recovers from malformed or invalid saved data', async () => {
    const profile = await import('./profile')
    for (const value of ['{', 'null', '[]', '{"name":17,"birthDate":"2025-02-29","birthTime":"24:00","gender":"invalid"}']) {
      values.set(profile.PROFILE_STORAGE_KEY, value)
      expect(profile.readProfile()).toEqual(profile.emptyProfile())
    }
  })

  it('validates calendar dates and 24-hour times without UTC date shifts', async () => {
    const profile = await import('./profile')
    expect(profile.localDate(new Date(2000, 1, 29, 0, 1))).toBe('2000-02-29')
    for (const date of ['2000-02-29', '1900-01-01', '2026-10-23']) expect(profile.isValidBirthDate(date, '2026-10-23')).toBe(true)
    for (const date of ['1900-02-29', '2025-02-29', '2020-04-31', '2026-10-24', '1899-12-31', '2020-00-01', '2020-1-01']) expect(profile.isValidBirthDate(date, '2026-10-23')).toBe(false)
    for (const time of ['00:00', '12:00', '23:59']) expect(profile.isValidBirthTime(time)).toBe(true)
    for (const time of ['24:00', '12:60', '9:30', '']) expect(profile.isValidBirthTime(time)).toBe(false)
  })
})
