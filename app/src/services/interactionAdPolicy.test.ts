import { describe, expect, it } from 'vitest'
import { navigationAdPlacement } from './interactionAdPolicy'

const tarot = { name: 'tarot-home', path: '/tarot' }
const zodiac = { name: 'zodiac-home', path: '/zodiac' }
describe('navigation ad placement policy', () => {
  it.each([
    ['card-of-the-day', '/tarot/daily'], ['yes-no', '/tarot/yes-no'],
    ['love-tarot', '/tarot/love'], ['money-tarot', '/tarot/money'],
    ['yearly-tarot', '/tarot/yearly'], ['three-card-spread', '/tarot/3-card-spread'],
    ['tarot-library', '/tarot/library'], ['zodiac-origin-list', '/zodiac/origin'], ['horoscope', '/zodiac/horoscope']
  ])('covers selecting %s and returning Home', (name, path) => {
    const feature = { name, path }
    const home = path.startsWith('/tarot') ? tarot : zodiac
    expect(navigationAdPlacement(feature, home)).toBe('feature')
    expect(navigationAdPlacement(home, feature)).toBe('home')
    expect(navigationAdPlacement(feature, { path: '/', name: null })).toBeNull()
  })
  it('skips tab switches, profile completion, and returning to a feature list', () => {
    expect(navigationAdPlacement(zodiac, tarot)).toBeNull()
    expect(navigationAdPlacement(tarot, { name: 'profile-completion', path: '/profile/loading' })).toBeNull()
    expect(navigationAdPlacement({ name: 'tarot-library', path: '/tarot/library' }, { name: 'tarot-card-detail', path: '/tarot/library/the-fool' })).toBeNull()
    expect(navigationAdPlacement({ name: 'zodiac-origin-list', path: '/zodiac/origin' }, { name: 'zodiac-origin-detail', path: '/zodiac/origin/aries' })).toBeNull()
  })
})
