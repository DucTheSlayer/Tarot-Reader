import { profileCompletionAdsConfig } from '../../config'
import { testAdsEnabled, recordStartupInterstitialClosed } from './advertising'
import { createFullscreenAdSession } from './fullscreenAds'

export function createProfileCompletion() {
  const ad = createFullscreenAdSession({ ...profileCompletionAdsConfig, qa: testAdsEnabled, onClosed: recordStartupInterstitialClosed })
  let flow: Promise<boolean> | null = null
  function preload() { void ad.preload() }
  function run(): Promise<boolean> {
    if (flow) return flow
    flow = (async () => {
      preload()
      await new Promise<void>(resolve => {
        const done = () => { clearTimeout(timer); ad.signal.removeEventListener('abort', done); resolve() }
        const timer = setTimeout(done, profileCompletionAdsConfig.loadingMs)
        ad.signal.addEventListener('abort', done, { once: true })
        if (ad.signal.aborted) done()
      })
      return ad.show()
    })()
    return flow
  }
  return { ad, preload, run, dispose: ad.dispose, skipInBackground: ad.skipInBackground }
}

type ProfileCompletion = ReturnType<typeof createProfileCompletion>
let pending: ProfileCompletion | null = null
export function beginProfileCompletion(): void {
  if (pending) return
  pending = createProfileCompletion()
  pending.preload()
}
export function getPendingProfileCompletion(): ProfileCompletion | null { return pending }
export async function releaseProfileCompletion(session: ProfileCompletion): Promise<void> {
  await session.dispose()
  if (pending === session) pending = null
}
