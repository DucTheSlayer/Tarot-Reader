import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import vi from '../locales/vi.json'
import { LOCALE_STORAGE_KEY, readLocale, resolveLocale, saveLocale } from './localePreference'
import { normalizeSupportedLocale } from './locales'

describe('language preference', () => {
  it('keeps the saved language choice', () => {
    expect(resolveLocale('en')).toBe('en')
    expect(resolveLocale('vi')).toBe('vi')
    expect(resolveLocale('zh-CN')).toBe('zh-CN')
    expect(resolveLocale('fr-FR')).toBe('fr')
  })
  it('defaults to English without a valid saved choice', () => {
    expect(resolveLocale(null)).toBe('en')
    expect(resolveLocale('invalid')).toBe('en')
    expect(resolveLocale('ru-RU')).toBe('en')
    expect(resolveLocale('zh-TW')).toBe('en')
    expect(readLocale(undefined)).toBe('en')
    expect(readLocale({ getItem: () => null })).toBe('en')
  })
  it('normalizes supported language codes', () => {
    expect(normalizeSupportedLocale('fr-FR')).toBe('fr')
    expect(normalizeSupportedLocale('es-MX')).toBe('es-419')
    expect(normalizeSupportedLocale('pt-PT')).toBe('pt-BR')
    expect(normalizeSupportedLocale('zh-Hant-TW')).toBe('zh-TW')
    expect(normalizeSupportedLocale('zh')).toBe('zh-CN')
    expect(normalizeSupportedLocale('zh_Hans_CN')).toBe('zh-CN')
    expect(normalizeSupportedLocale('zh-SG')).toBe('zh-CN')
  })
  it('persists and restores the selected language', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value) }
    }
    saveLocale(storage, 'vi')
    expect(values.get(LOCALE_STORAGE_KEY)).toBe('vi')
    expect(readLocale(storage)).toBe('vi')
  })
  it('still works when browser storage is blocked', () => {
    const storage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') }
    }
    expect(readLocale(storage)).toBe('en')
    expect(() => saveLocale(storage, 'en')).not.toThrow()
  })
  it('has matching nonempty translation keys in both languages', () => {
    function keys(value: Record<string, unknown>, prefix = ''): string[] {
      return Object.entries(value).flatMap(([key, item]) => {
        if (typeof item === 'string') {
          expect(item.trim().length).toBeGreaterThan(0)
          return [`${prefix}${key}`]
        }
        return keys(item as Record<string, unknown>, `${prefix}${key}.`)
      }).sort()
    }
    expect(keys(vi)).toEqual(keys(en))
  })
})
