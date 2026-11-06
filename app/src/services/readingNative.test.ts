import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest'
import 'vue'
import { readingAdsConfig } from '../../config'
const mocks=vi.hoisted(()=>({platform:'android',qa:false,init:vi.fn(),native:{load:vi.fn(),show:vi.fn(),destroy:vi.fn(),setVisible:vi.fn(),updateBounds:vi.fn()}}))
vi.mock('@capacitor/core',()=>({Capacitor:{getPlatform:()=>mocks.platform},registerPlugin:(name:string)=>{if(name!=='TarotReadingNative')throw Error('Incorrect slot');return mocks.native}}))
vi.mock('./advertising',()=>({get testAdsEnabled(){return mocks.qa},initializeAdProvider:mocks.init}))
const bounds={x:30,y:400,width:300,height:200,viewportWidth:360}
function deferred<T>(){let resolve!:(value:T)=>void;let reject!:(error:unknown)=>void;const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no});return{promise,resolve,reject}}
beforeEach(()=>{
 vi.resetModules();vi.resetAllMocks();vi.useFakeTimers();vi.spyOn(console,'info').mockImplementation(()=>{})
 mocks.platform='android';mocks.qa=false;mocks.init.mockResolvedValue(true)
 Object.values(mocks.native).forEach(method=>method.mockResolvedValue(undefined))
})
afterEach(()=>{vi.clearAllTimers();vi.useRealTimers();vi.restoreAllMocks()})
describe('small native retained for a reading',()=>{
 it('loads once and preserves the same creative across read steps, details and viewport changes',async()=>{
  const {createReadingNativeAd}=await import('./readingNative');const ad=createReadingNativeAd()
  expect(await ad.start()).toBe(true);expect(await ad.start()).toBe(true)
  expect(await ad.show(bounds)).toBe(true)
  await ad.setVisible(false);await ad.updateBounds({...bounds,y:350});await ad.setVisible(true)
  expect(mocks.native.load).toHaveBeenCalledExactlyOnceWith({provider:'admob',adUnitId:readingAdsConfig.nativeUnits[0].adUnitId,theme:'profile',timeoutMs:6000})
  expect(mocks.native.destroy).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
  await ad.dispose()
 })
 it('only tries Native image after the video source misses',async()=>{
  mocks.native.load.mockRejectedValueOnce(new Error('No fill'))
  const {createReadingNativeAd}=await import('./readingNative');const ad=createReadingNativeAd()
  expect(await ad.start()).toBe(true)
  expect(mocks.native.load.mock.calls.map(([unit])=>unit.adUnitId)).toEqual(readingAdsConfig.nativeUnits.slice(0,2).map(unit=>unit.adUnitId))
  expect(ad.slotHeight.value).toBe(200)
  expect(mocks.native.destroy.mock.invocationCallOrder[0]).toBeLessThan(mocks.native.load.mock.invocationCallOrder[1]!)
  await ad.dispose()
 })
 it('does not retry continuously after every source misses',async()=>{
  mocks.native.load.mockRejectedValue(new Error('No fill'))
  const {createReadingNativeAd}=await import('./readingNative');const ad=createReadingNativeAd()
  expect(await ad.start()).toBe(false)
  await vi.advanceTimersByTimeAsync(60_000);expect(await ad.start()).toBe(false)
  expect(mocks.native.load).toHaveBeenCalledTimes(3);await ad.dispose()
 })
 it('falls back to MAX MREC in a 300x250 slot when both AdMob natives miss',async()=>{
  mocks.native.load.mockRejectedValueOnce(new Error('403')).mockRejectedValueOnce(new Error('403'))
  const {createReadingNativeAd}=await import('./readingNative');const ad=createReadingNativeAd()
  expect(await ad.start()).toBe(true)
  expect(mocks.init.mock.calls.map(([provider])=>provider)).toEqual(['admob','admob','appLovin'])
  expect(mocks.native.load.mock.calls[2]![0]).toEqual({provider:'appLovin',adUnitId:'34f6c522d7ed927a',theme:'profile',timeoutMs:12000})
  expect(ad.slotHeight.value).toBe(250)
  await ad.dispose()
 })
 it('cancels old work before letting a new route acquire the same native renderer',async()=>{
  const pending=deferred<never>();mocks.native.load.mockReturnValueOnce(pending.promise)
  const {createReadingNativeAd}=await import('./readingNative')
  const first=createReadingNativeAd();const loading=first.start()
  await vi.advanceTimersByTimeAsync(0)
  const second=createReadingNativeAd();const next=second.start()
  expect(mocks.native.load).toHaveBeenCalledTimes(1)
  await first.dispose();expect(await loading).toBe(false);expect(await next).toBe(true)
  expect(mocks.native.destroy.mock.invocationCallOrder.at(-1)).toBeLessThan(mocks.native.load.mock.invocationCallOrder[1]!)
  pending.reject(new Error('Late callback'));await vi.advanceTimersByTimeAsync(0)
  expect(second.ready.value).toBe(true);expect(mocks.native.load).toHaveBeenCalledTimes(2)
  await second.dispose()
 })
 it('never creates a late ad request when leaving during SDK initialization',async()=>{
  const pending=deferred<boolean>();mocks.init.mockReturnValue(pending.promise)
  const {createReadingNativeAd}=await import('./readingNative');const ad=createReadingNativeAd();const load=ad.start()
  await vi.advanceTimersByTimeAsync(0);await ad.dispose();expect(await load).toBe(false)
  pending.resolve(true);await vi.advanceTimersByTimeAsync(0)
  expect(mocks.native.load).not.toHaveBeenCalled()
 })
 it('bounds SDK loads and first draw instead of holding an empty frame',async()=>{
  mocks.native.show.mockReturnValue(new Promise(()=>{}))
  const {createReadingNativeAd}=await import('./readingNative');const ad=createReadingNativeAd();await ad.start()
  const show=ad.show(bounds);await vi.advanceTimersByTimeAsync(readingAdsConfig.showTimeoutMs)
  expect(await show).toBe(false);expect(ad.ready.value).toBe(false)
 })
 it('hides temporarily invalid bounds without refetching the ad',async()=>{
  mocks.native.updateBounds.mockRejectedValueOnce(new Error('Bounds unavailable'))
  const {createReadingNativeAd}=await import('./readingNative');const ad=createReadingNativeAd();await ad.start();await ad.show(bounds)
  expect(await ad.updateBounds({...bounds,y:5000})).toBe(false)
  expect(mocks.native.setVisible).toHaveBeenCalledWith({visible:false})
  expect(ad.ready.value).toBe(true);await ad.dispose()
 })
 it('uses sample native video in QA and does not call native on web',async()=>{
  mocks.qa=true
  const {createReadingNativeAd}=await import('./readingNative');const ad=createReadingNativeAd();await ad.start()
  expect(mocks.native.load.mock.calls[0]?.[0].adUnitId).toBe('ca-app-pub-3940256099942544/1044960115');await ad.dispose()
  mocks.native.load.mockClear();mocks.platform='web'
  const web=createReadingNativeAd();expect(await web.start()).toBe(false);expect(mocks.native.load).not.toHaveBeenCalled()
 })
})
