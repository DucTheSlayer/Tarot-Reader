<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { onAndroidBack } from '../../services/androidBack'
import { getPendingProfileCompletion, releaseProfileCompletion } from '../../services/profileCompletion'
import FullscreenNativeAd from '../../components/ads/FullscreenNativeAd.vue'

const { t } = useI18n()
const router = useRouter()
const session = getPendingProfileCompletion()
let disposed = false

// This is a short forward transition after saving, not a new history step.
const removeBackHandler = onAndroidBack(() => {})
function visibilityChanged() {
  if (document.visibilityState === 'hidden') session?.skipInBackground()
}

onMounted(async () => {
  document.addEventListener('visibilitychange', visibilityChanged)
  if (document.visibilityState === 'hidden') session?.skipInBackground()
  await session?.run()
  if (!disposed) await router.replace('/tarot')
})

onBeforeRouteLeave(async () => {
  disposed = true
  if (session) await releaseProfileCompletion(session)
})
onBeforeUnmount(() => {
  disposed = true
  removeBackHandler()
  document.removeEventListener('visibilitychange', visibilityChanged)
  if (session) void releaseProfileCompletion(session)
})
</script>

<template>
  <FullscreenNativeAd v-if="session?.ad.presentation.value" :session="session.ad" />
  <main v-else class="profile-loading" aria-labelledby="profile-loading-title">
    <div class="profile-loading__stars" aria-hidden="true" />
    <div class="profile-loading__content" role="status" aria-live="polite">
      <div class="profile-loading__orbit" aria-hidden="true">
        <span class="profile-loading__ring" />
        <span class="profile-loading__ring profile-loading__ring--inner" />
        <span class="profile-loading__spark profile-loading__spark--one">✦</span>
        <span class="profile-loading__spark profile-loading__spark--two">✧</span>
        <span class="profile-loading__card">✦</span>
      </div>
      <p class="profile-loading__eyebrow">Tarot Zodiac Pocket Zone</p>
      <h1 id="profile-loading-title">{{ t('profile.settingUpTitle') }}</h1>
      <p class="profile-loading__description">{{ t('profile.settingUpBody') }}</p>
      <div class="profile-loading__track" aria-hidden="true"><span /></div>
    </div>
    <p class="profile-loading__privacy">{{ t('profile.localOnly') }}</p>
  </main>
</template>

<style scoped>
.profile-loading { position: relative; display: flex; flex: 1; height: 100%; min-height: 0; width: 100%; padding: max(28px, env(safe-area-inset-top)) 24px max(24px, env(safe-area-inset-bottom)); flex-direction: column; justify-content: center; align-items: center; overflow: auto; isolation: isolate; text-align: center; background: radial-gradient(ellipse at 50% 32%, #50316b70, transparent 55%), linear-gradient(165deg, #231535, #100c21 85%); }
.profile-loading__stars { position: absolute; z-index: -1; inset: 0; opacity: .45; background-image: radial-gradient(circle at 15% 17%, #f8e4ac 0 1px, transparent 1.5px), radial-gradient(circle at 72% 36%, #cda5f3 0 1px, transparent 1.5px); background-size: 170px 190px, 210px 230px; }
.profile-loading__content { width: min(100%, 360px); margin: auto 0; padding: 24px 0; }
.profile-loading__orbit { position: relative; display: grid; width: clamp(156px, 48vw, 212px); aspect-ratio: 1; margin: 0 auto 36px; place-items: center; }
.profile-loading__ring { position: absolute; inset: 0; border: 1px solid #c9a0e92e; border-top-color: #e5c67c; border-radius: 50%; animation: orbit 9s linear infinite; }
.profile-loading__ring--inner { inset: 16px; border-style: dashed; border-top-color: #c9a0e96b; animation-direction: reverse; animation-duration: 18s; }
.profile-loading__card { display: grid; width: 78px; height: 110px; border: 1px solid #c9a66f; border-radius: 14px; place-items: center; color: #edce89; font-size: 44px; background: linear-gradient(145deg, #483050, #261c3b); box-shadow: 0 0 42px #bd87e32e, inset 0 0 0 6px #23182c, inset 0 0 0 7px #b99c665e; transform: rotate(-8deg); }
.profile-loading__spark { position: absolute; color: #e5c67c; }
.profile-loading__spark--one { top: 16%; right: 3%; font-size: 24px; }
.profile-loading__spark--two { bottom: 12%; left: 0; font-size: 20px; }
.profile-loading__eyebrow { margin-bottom: 12px; color: #c3adc9; font-size: 11px; letter-spacing: .11em; text-transform: uppercase; }
h1 { color: #fff4de; font-size: clamp(26px, 7vw, 34px); font-weight: 550; line-height: 1.3; text-wrap: balance; }
.profile-loading__description { max-width: 290px; margin: 16px auto 0; color: #bcaecb; font-size: 14px; line-height: 1.7; }
.profile-loading__track { height: 4px; width: 160px; margin: 32px auto 0; overflow: hidden; border-radius: 8px; background: #b790d92b; }
.profile-loading__track span { display: block; height: 100%; width: 45%; border-radius: inherit; background: linear-gradient(90deg, #9b70c7, #e3c57f); animation: preparing 1.6s ease-in-out infinite alternate; }
.profile-loading__privacy { flex-shrink: 0; max-width: 300px; color: #95849e; font-size: 11px; line-height: 1.6; }
@keyframes orbit { to { transform: rotate(360deg); } }
@keyframes preparing { from { transform: translateX(-80%); } to { transform: translateX(210%); } }
@media (max-height: 580px) { .profile-loading__orbit { width: 132px; margin-bottom: 22px; } .profile-loading__card { width: 62px; height: 88px; font-size: 36px; } .profile-loading__content { padding-block: 12px; } .profile-loading__track { margin-top: 22px; } }
@media (prefers-reduced-motion: reduce) { .profile-loading__ring, .profile-loading__track span { animation: none; } .profile-loading__track span { width: 100%; } }
</style>
