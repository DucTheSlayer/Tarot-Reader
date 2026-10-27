<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Capacitor } from '@capacitor/core'
import ChevronIcon from '../../components/common/ChevronIcon.vue'
import ProfileNativeAd from '../../components/ads/ProfileNativeAd.vue'
import { onAndroidBack } from '../../services/androidBack'
import { beginProfileCompletion } from '../../services/profileCompletion'
import { isValidBirthDate, isValidBirthTime, localDate, PROFILE_STEPS, readProfile, saveProfile, type Gender } from '../../data/profile'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const editing = computed(() => route.name === 'settings-profile')
const profile = reactive(readProfile())
const page = ref(0)
const step = computed(() => PROFILE_STEPS[page.value]!)
const leaving = ref(false)
const error = ref('')
const heading = ref<HTMLElement | null>(null)
const onboardingAd = ref<InstanceType<typeof ProfileNativeAd> | null>(null)
const nativeSupported = Capacitor.getPlatform() === 'android'
const adPaused = ref(false)
const adReserved = ref(false)
const genders: Gender[] = ['female', 'male', 'other', 'undisclosed']
const today = localDate()
const hasValue = computed(() => profile[step.value].trim().length > 0)

let keyboardHeight = 0
let keyboardOpened = false
function pauseAd() {
  if (adPaused.value) return
  keyboardHeight = window.visualViewport?.height ?? innerHeight
  keyboardOpened = false
  adPaused.value = true
}

function checkKeyboard() {
  const height = window.visualViewport?.height ?? innerHeight
  if (adPaused.value && height < keyboardHeight - 80) keyboardOpened = true
  if (keyboardOpened && height >= keyboardHeight - 40) adPaused.value = false
}

onMounted(() => window.visualViewport?.addEventListener('resize', checkKeyboard))
onBeforeUnmount(() => window.visualViewport?.removeEventListener('resize', checkKeyboard))

function validStep(): boolean {
  const value = profile[step.value]
  if (step.value === 'birthDate' && value && !isValidBirthDate(value)) error.value = 'invalidDate'
  else if (step.value === 'birthTime' && value && !isValidBirthTime(value)) error.value = 'invalidTime'
  else error.value = ''
  return !error.value
}

async function moveTo(index: number) {
  leaving.value = true
  adPaused.value = true
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  page.value = index
  error.value = ''
  await nextTick()
  heading.value?.focus({ preventScroll: true })
  adPaused.value = false
  leaving.value = false
}

async function next(skip = false) {
  if (leaving.value) return
  if (!skip && !validStep()) return
  if (skip) profile[step.value] = ''
  if (page.value < PROFILE_STEPS.length - 1) {
    await moveTo(page.value + 1)
    return
  }
  leaving.value = true
  await onboardingAd.value?.dispose()
  saveProfile(profile)
  if (!editing.value) beginProfileCompletion()
  await router.replace(editing.value ? '/settings' : '/profile/loading')
}

async function back() {
  if (leaving.value) return
  if (page.value > 0) await moveTo(page.value - 1)
  else if (editing.value) await router.replace('/settings')
}

const removeBackHandler = onAndroidBack(back)
onBeforeUnmount(removeBackHandler)
onBeforeRouteLeave(async () => { await onboardingAd.value?.dispose() })
</script>

<template>
  <main class="onboarding profile-screen" :class="{ 'profile-screen--with-ad': nativeSupported && adReserved && !adPaused }">
    <div class="onboarding__pages">
      <header class="profile-topbar">
        <button v-if="page > 0 || editing" type="button" :disabled="leaving" :aria-label="t('common.back')" @click="back"><ChevronIcon /></button>
        <span>{{ t('profile.title') }}</span>
        <span class="profile-topbar__count">{{ page + 1 }} / {{ PROFILE_STEPS.length }}</span>
      </header>

      <form class="profile-form" novalidate @submit.prevent="next()">
        <div :key="step" class="profile-form__body">
          <span class="profile-form__star" aria-hidden="true">✦</span>
          <h1 ref="heading" tabindex="-1">{{ t(`profile.${step}Title`) }}</h1>
          <p class="profile-form__description">{{ t(`profile.${step}Body`) }}</p>

          <div class="profile-fields">
            <label v-if="step === 'name'" class="profile-field">
              <span>{{ t('profile.nameLabel') }}</span>
              <input v-model="profile.name" type="text" name="name" autocomplete="given-name" enterkeyhint="next" maxlength="80" :placeholder="t('profile.namePlaceholder')" :disabled="leaving" @focus="pauseAd" @blur="adPaused = false" />
            </label>
            <label v-else-if="step === 'birthDate'" class="profile-field">
              <span>{{ t('profile.birthDateLabel') }}</span>
              <input v-model="profile.birthDate" type="date" name="birthDate" autocomplete="bday" min="1900-01-01" :max="today" :disabled="leaving" :aria-invalid="!!error" :aria-describedby="error ? 'profile-error' : undefined" @input="error = ''" @focus="pauseAd" @blur="adPaused = false" @change="adPaused = false" />
            </label>
            <label v-else-if="step === 'birthTime'" class="profile-field">
              <span>{{ t('profile.birthTimeLabel') }}</span>
              <input v-model="profile.birthTime" type="time" name="birthTime" :disabled="leaving" :aria-invalid="!!error" :aria-describedby="error ? 'profile-error' : undefined" @input="error = ''" @focus="pauseAd" @blur="adPaused = false" @change="adPaused = false" />
            </label>
            <fieldset v-else class="profile-genders" :disabled="leaving">
              <legend>{{ t('profile.genderLabel') }}</legend>
              <label v-for="gender in genders" :key="gender" :class="{ selected: profile.gender === gender }">
                <input v-model="profile.gender" type="radio" name="gender" :value="gender" />
                <span>{{ t(`profile.${gender}`) }}</span>
                <span class="profile-genders__check" aria-hidden="true">{{ profile.gender === gender ? '✓' : '○' }}</span>
              </label>
            </fieldset>
          </div>
          <p v-if="error" id="profile-error" class="profile-error" role="alert">{{ t(`profile.${error}`) }}</p>
        </div>

        <footer class="profile-form__footer">
          <button type="button" class="profile-skip" :disabled="leaving" @click="next(true)">{{ t(step === 'birthTime' ? 'profile.unknownTime' : 'profile.skip') }}</button>
          <p class="profile-privacy">{{ t('profile.localOnly') }}</p>
          <div class="profile-controls">
            <div class="profile-progress" role="progressbar" :aria-label="t('profile.title')" :aria-valuenow="page + 1" :aria-valuemin="0" :aria-valuemax="4">
              <i v-for="index in 4" :key="index" :class="{ active: index <= page + 1 }" />
            </div>
            <button type="submit" class="profile-next" :disabled="leaving || !hasValue">
              {{ t(page === 3 ? 'profile.save' : 'profile.next') }} <ChevronIcon direction="right" />
            </button>
          </div>
        </footer>
      </form>
    </div>
    <ProfileNativeAd v-if="nativeSupported" ref="onboardingAd" compact :paused="adPaused" @reserved-change="adReserved = $event" />
  </main>
</template>

<style scoped>
.profile-screen { position: relative; display: flex; height: 100%; min-height: 0; flex-direction: column; overflow: hidden; color: #f8f2ff; background: radial-gradient(ellipse at 20% 0%, #42255f 0, transparent 48%), linear-gradient(165deg, #1b1234, #0d0a1c 80%); }
.profile-screen::before { position: absolute; inset: 0; pointer-events: none; content: ''; opacity: .45; background-image: radial-gradient(circle at 15% 17%, #f8e4ac 0 1px, transparent 1.5px), radial-gradient(circle at 72% 36%, #cda5f3 0 1px, transparent 1.5px); background-size: 170px 190px, 210px 230px; }
.onboarding__pages { position: relative; display: flex; flex: 1; min-height: 0; flex-direction: column; padding: max(12px, env(safe-area-inset-top, 0px)) 24px 12px; overflow: hidden; }
.profile-topbar { display: flex; min-height: 44px; flex-shrink: 0; align-items: center; gap: 12px; color: #c9b8de; font-size: 13px; }
.profile-topbar button { display: grid; width: 44px; height: 44px; padding: 10px; place-items: center; border: 1px solid #69517e; border-radius: 50%; background: #241834; color: #e9ce86; }
.profile-topbar__count { margin-left: auto; font-variant-numeric: tabular-nums; }
.profile-form { display: flex; flex: 1; min-height: 0; width: min(100%, 420px); margin: 0 auto; flex-direction: column; }
.profile-form__body { display: flex; flex: 1; min-height: 0; padding: clamp(12px, 6vh, 56px) 4px 4px; overflow-y: auto; flex-direction: column; align-items: center; text-align: center; }
.profile-form__body > * { flex-shrink: 0; }
.profile-form__star { margin-bottom: 12px; color: #e3c679; font-size: 24px; text-shadow: 0 0 22px #a67dba; }
h1 { max-width: 100%; font-size: clamp(24px, 6.5vw, 32px); line-height: 1.25; text-wrap: balance; }
h1:focus { outline: none; }
.profile-form__description { max-width: 330px; margin-top: 12px; color: #b4a7c7; font-size: 14px; line-height: 1.6; }
.profile-fields { width: 100%; margin: auto 0; padding: 24px 0 12px; }
.profile-field { display: flex; gap: 10px; flex-direction: column; text-align: left; font-size: 13px; color: #d0c0df; }
.profile-field input { width: 100%; min-width: 0; min-height: 56px; padding: 12px 16px; border: 1px solid #6d527e; border-radius: 14px; background: #1c142b; color: #fff5dc; color-scheme: dark; font-size: 18px; }
.profile-field input::placeholder { color: #85778e; }
.profile-genders { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 0; padding: 0; border: 0; text-align: left; }
.profile-genders legend { margin-bottom: 10px; color: #d0c0df; font-size: 13px; }
.profile-genders label { position: relative; display: flex; min-height: 54px; align-items: center; gap: 8px; padding: 12px; border: 1px solid #503e63; border-radius: 14px; background: #21172f; font-size: 14px; cursor: pointer; }
.profile-genders label.selected { border-color: #d9bb73; background: #44304e; color: #f8df9f; }
.profile-genders input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.profile-genders__check { margin-left: auto; }
.profile-skip { display: block; min-height: 44px; margin: 0 auto 4px; padding: 8px; border: 0; background: transparent; color: #b9a7c9; font-size: 13px; cursor: pointer; }
.profile-form__footer { flex-shrink: 0; padding: 4px 0 max(4px, env(safe-area-inset-bottom, 0px)); }
.profile-privacy { color: #9c8aaa; font-size: 11px; text-align: center; }
.profile-controls { display: flex; min-height: 56px; align-items: center; justify-content: space-between; gap: 20px; }
.profile-progress { display: flex; flex: 1; max-width: 140px; gap: 5px; }
.profile-progress i { flex: 1; height: 3px; border-radius: 4px; background: #493951; }
.profile-progress i.active { background: #d7b762; box-shadow: 0 0 8px #b8884a40; }
.profile-next { display: flex; min-height: 48px; align-items: center; justify-content: flex-end; gap: 8px; padding: 8px 0 8px 12px; border: 0; background: transparent; color: #e8c879; font-size: 15px; font-weight: 600; cursor: pointer; }
.profile-next svg { width: 18px; height: 18px; flex-shrink: 0; }
button:disabled { opacity: .4; cursor: default; }
button:focus-visible, input:focus-visible, .profile-genders label:focus-within { outline: 2px solid #ecd396; outline-offset: 3px; }
.profile-error { color: #ffb9bc; font-size: 13px; }
.profile-screen--with-ad .profile-form__body { padding-top: 8px; }
.profile-screen--with-ad .profile-form__star { margin-bottom: 6px; font-size: 18px; }
.profile-screen--with-ad .profile-form__description { margin-top: 8px; font-size: 13px; }
.profile-screen--with-ad .profile-fields { padding-top: 16px; }
@media (max-width: 350px) { .onboarding__pages { padding-inline: 18px; } .profile-genders { gap: 8px; } }
@media (max-height: 650px) { .profile-form__star { display: none; } .profile-form__body { padding-top: 8px; } .profile-form__description { font-size: 12px; line-height: 1.45; } .profile-fields { padding-top: 14px; } .profile-skip { margin-bottom: 0; } .profile-topbar { min-height: 36px; } .profile-screen--with-ad .profile-privacy { display: none; } .profile-controls { min-height: 48px; } }
</style>
