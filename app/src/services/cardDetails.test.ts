import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import 'vue'
import { createTarotCard } from '../test/fixtures'

const mocks = vi.hoisted(() => ({ show: vi.fn(), dispose: vi.fn(), create: vi.fn() }))
vi.mock('./advertising', () => ({ testAdsEnabled: false, recordStartupInterstitialClosed: vi.fn() }))
vi.mock('./fullscreenAds', () => ({ createFullscreenAdSession: mocks.create }))
function deferred<T>() { let resolve!: (value:T)=>void; const promise=new Promise<T>(done=>{resolve=done}); return {promise,resolve} }
beforeEach(() => {
  vi.resetModules(); vi.resetAllMocks()
  mocks.show.mockResolvedValue(false)
  mocks.dispose.mockResolvedValue(undefined)
  mocks.create.mockImplementation(() => ({ show:mocks.show, dispose:mocks.dispose }))
})
afterEach(() => vi.restoreAllMocks())
describe('card detail ad access', () => {
  it('keeps detail hidden until the requested fullscreen ad closes', async () => {
    const closed=deferred<boolean>()
    mocks.show.mockReturnValue(closed.promise)
    const detail=await import('./cardDetails')
    const card=createTarotCard()
    const flow=detail.openCardDetails(card)
    expect(detail.cardDetailCard.value).toBeNull()
    closed.resolve(true)
    await flow
    expect(detail.cardDetailCard.value?.id).toBe(card.id)
    expect(mocks.dispose).toHaveBeenCalledOnce()
    await detail.closeCardDetails()
  })
  it.each([false,'error'])('opens detail when inventory fails (%s)', async mode => {
    if(mode==='error')mocks.show.mockRejectedValue(new Error('SDK error'))
    vi.spyOn(console,'info').mockImplementation(()=>{})
    const detail=await import('./cardDetails')
    await detail.openCardDetails(createTarotCard())
    expect(detail.cardDetailCard.value).not.toBeNull()
  })
  it('does not duplicate the ad on rapid taps', async () => {
    const closed=deferred<boolean>();mocks.show.mockReturnValue(closed.promise)
    const detail=await import('./cardDetails')
    const flow=detail.openCardDetails(createTarotCard())
    await detail.openCardDetails(createTarotCard({deckOrder:1}))
    expect(mocks.create).toHaveBeenCalledOnce()
    closed.resolve(false);await flow
    expect(detail.cardDetailCard.value?.deckOrder).toBe(0)
  })
  it('cancels the pending request without opening an old detail after navigation', async () => {
    const closed=deferred<boolean>();mocks.show.mockReturnValue(closed.promise)
    const detail=await import('./cardDetails')
    const flow=detail.openCardDetails(createTarotCard())
    await detail.closeCardDetails()
    closed.resolve(true);await flow
    expect(detail.cardDetailCard.value).toBeNull()
    const state=await import('./readingAdState')
    expect(state.cardDetailAdPending.value).toBe(false)
  })
  it('creates a fresh session for every deliberate detail click, including a second card', async () => {
    const detail=await import('./cardDetails')
    await detail.openCardDetails(createTarotCard())
    await detail.closeCardDetails()
    await detail.openCardDetails(createTarotCard({deckOrder:1}))
    expect(mocks.create).toHaveBeenCalledTimes(2)
    expect(detail.cardDetailCard.value?.deckOrder).toBe(1)
  })
  it('only runs the contextual detail callback after ad completion', async () => {
    const closed=deferred<boolean>();mocks.show.mockReturnValue(closed.promise)
    const open=vi.fn()
    const detail=await import('./cardDetails')
    const flow=detail.openCardDetails(createTarotCard(),open)
    expect(open).not.toHaveBeenCalled()
    closed.resolve(false);await flow
    expect(open).toHaveBeenCalledOnce()
    expect(detail.cardDetailCard.value).toBeNull()
    const state=await import('./readingAdState')
    expect(state.cardDetailOpen.value).toBe(true)
  })
  it('runs a non-modal Zodiac detail only after its ad, without marking a modal open', async () => {
    const closed=deferred<boolean>()
    mocks.show.mockReturnValue(closed.promise)
    const state=await import('./readingAdState')
    const detail=await import('./cardDetails')
    const open=vi.fn()
    const flow=detail.openDetailAfterAd(open)
    expect(state.cardDetailAdPending.value).toBe(true)
    expect(detail.openDetailAfterAd(open)).resolves.toBeUndefined()
    expect(open).not.toHaveBeenCalled()
    closed.resolve(false)
    await flow
    expect(open).toHaveBeenCalledOnce()
    expect(state.cardDetailOpen.value).toBe(false)
    expect(state.cardDetailAdPending.value).toBe(false)
  })
  it('does not open a Zodiac detail after the ad step is cancelled', async () => {
    const closed=deferred<boolean>()
    mocks.show.mockReturnValue(closed.promise)
    const detail=await import('./cardDetails')
    const open=vi.fn()
    const flow=detail.openDetailAfterAd(open)
    await detail.closeCardDetails()
    closed.resolve(true)
    await flow
    expect(open).not.toHaveBeenCalled()
  })
})
