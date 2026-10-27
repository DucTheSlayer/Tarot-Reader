import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import type { Router } from 'vue-router'

type BackHandler = () => void | Promise<void>
const screenHandlers: BackHandler[] = []

// Screens with internal steps (onboarding) handle Back before route history.
export function onAndroidBack(handler: BackHandler): () => void {
  screenHandlers.push(handler)
  return () => {
    const index = screenHandlers.lastIndexOf(handler)
    if (index !== -1) screenHandlers.splice(index, 1)
  }
}

function parentPath(path: string): string {
  if (path.startsWith('/settings/')) return '/settings'
  if (path.startsWith('/zodiac/origin/')) return '/zodiac/origin'
  if (path.startsWith('/zodiac/')) return '/zodiac'
  if (path.startsWith('/tarot/library/')) return '/tarot/library'
  return '/tarot'
}

export async function installAndroidBack(router: Router): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return
  await App.addListener('backButton', async () => {
    try {
      const screenHandler = screenHandlers.at(-1)
      if (screenHandler) {
        await screenHandler()
        return
      }
      const path = router.currentRoute.value.path
      if (path === '/tarot') {
        await App.minimizeApp()
      } else if (path === '/zodiac' || path === '/settings') {
        await router.replace('/tarot')
      } else {
        const previous = router.options.history.state.back
        if (typeof previous === 'string' && previous.startsWith('/') && previous !== '/welcome') {
          router.back()
        } else {
          await router.replace(parentPath(path))
        }
      }
    } catch (error) {
      console.error('Android back navigation failed.', error)
    }
  })
}
