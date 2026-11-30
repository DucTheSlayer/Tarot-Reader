type AdRoute = { name?: string | symbol | null; path: string }
export type InteractionPlacement = 'two-taps' | 'feature' | 'home'

const featureNames = new Set([
  'card-of-the-day', 'yes-no', 'love-tarot', 'money-tarot',
  'yearly-tarot', 'three-card-spread', 'tarot-library',
  'zodiac-origin-list', 'horoscope'
])
const homeNames = new Set(['tarot-home', 'zodiac-home'])

export function isInteractionContentPath(path: string): boolean {
  return path === '/tarot' || path.startsWith('/tarot/') || path === '/zodiac' || path.startsWith('/zodiac/')
}

export function navigationAdPlacement(to: AdRoute, from: AdRoute): InteractionPlacement | null {
  // No ad on launch, onboarding completion, or a reload at a deep link.
  if (!from.name || to.path === from.path) return null
  if (homeNames.has(String(to.name)) && !homeNames.has(String(from.name)) &&
      (isInteractionContentPath(from.path) || from.name === 'settings-home')) return 'home'
  if (!isInteractionContentPath(from.path)) return null
  if (featureNames.has(String(to.name))) {
    // Returning from a card/sign detail to its list stays inside that feature.
    if (to.name === 'tarot-library' && from.path.startsWith('/tarot/library/')) return null
    if (to.name === 'zodiac-origin-list' && from.path.startsWith('/zodiac/origin/')) return null
    if (to.name !== from.name) return 'feature'
  }
  return null
}
