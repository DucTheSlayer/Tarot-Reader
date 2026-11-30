# Giao diện quảng cáo toàn màn hình dùng chung

`app/src/services/fullscreenAds.ts` cung cấp `createFullscreenAdSession()`. Một session tải tuần tự các `FullscreenAdUnit`, hiển thị nguồn đầu thành công, giải phóng khi đóng/thoát. `app/src/components/ads/FullscreenNativeAd.vue` hiển thị hai template Native video/ảnh; Interstitial dùng giao diện SDK. Bridge Android riêng với MREC/startup, không sửa SDK công ty.

## Dùng cho một vị trí khác

Màn mới tạo một session, cung cấp danh sách ID/thứ tự và mốc thời gian. Mount component khi `presentation.value` có dữ liệu, gọi `preload()` trong lúc chuẩn bị và `show()` tại điểm chuyển tiếp đã chọn; chờ kết quả trước khi đi tiếp. Ví dụ cấu trúc trong Vue:

```ts
const ad = createFullscreenAdSession({
  units: placementConfig.units,
  qa: adsQaEnabled,
  attemptTimeoutMs: 3000,
  maxLoadingMs: 12000,
  showTimeoutMs: 2000,
  onClosed: recordStartupInterstitialClosed // cập nhật cooldown chung
})
void ad.preload()
// Tại điểm chuyển tiếp, sau khi native của màn cũ đã dọn:
const shown = await ad.show()
// Đi tiếp dù shown là true hay false.
```

```vue
<FullscreenNativeAd v-if="ad.presentation.value" :session="ad" />
```

Màn gọi phải dùng một session cho một lượt, gọi `dispose()` khi rời route/unmount và chuyển sự kiện nền app vào `skipInBackground()`. Tham khảo `ProfileLoadingView.vue` và `profileCompletion.ts` cho một ví dụ đầy đủ. Profile có khoảng loading tối thiểu riêng 3 giây; controller dùng chung không bắt mọi vị trí phải thêm màn loading. Mỗi vị trí mới vẫn phải chốt điểm gọi, ID phù hợp và quy tắc tần suất/cooldown; không tự mở quảng cáo ở route mới.

## Vòng đời và giới hạn

- Native unit: `format: 'native'`, `provider: 'admob'`, `template: 'video' | 'image'`. Inter unit: `format: 'interstitial'`, `provider: 'admob' | 'appLovin'`. Mỗi unit có `name` và `adUnitId`.
- Một renderer có một owner. Session chồng lấn bỏ qua thay vì hủy ad của owner khác; chờ cleanup xong rồi tạo lượt mới. `TarotFullscreenInterstitial.reset()` mở lượt mới sau một lượt đã đóng, còn startup tiếp tục chỉ chạy một lần.
- Tải thành công kết thúc waterfall; show/layout lỗi không tải thêm nguồn khác. Callback quá hạn phải bị bỏ qua; dọn nguồn cũ trước nguồn mới. Hết ngân sách thì đi tiếp, không bật bù.
- Native có nút đóng 48×48px ngoài creative, luôn khả dụng; Back/Escape đóng. Tọa độ chuyển CSS pixel sang native pixel; không vừa vùng tối thiểu 256×320dp, asset không vừa, hoặc viewport đổi không hợp lệ thì đóng/dọn.
- `NativeAdView`/`MediaView` giữ media, headline, icon, advertiser, body, CTA, nhãn Ad và AdChoices. Không click/impression thủ công; không làm nền trống có thể bấm. Metadata `hasVideoContent` phản ánh creative thật, template/tên ID không ép nguồn phải trả video.
- `fullscreenAdActive` tạm ẩn banner trong thời gian hiện modal và chỉ trả lại sau cleanup nếu route hợp lệ. Callback `onClosed` chỉ chạy cho ad đã được hiển thị và đóng bình thường, để vị trí gọi cập nhật cooldown.
- QA tự thay từng định dạng bằng ID mẫu Google; production không gọi ID test dự phòng. Kiểm tra renderer bằng test ID trước, inventory thật kiểm tra riêng.

Tài liệu gốc: [Google Full-screen native](https://developers.google.com/admob/android/native/full-screen), [NativeAdView](https://developers.google.com/admob/android/native/advanced), [yêu cầu asset và nút đóng](https://support.google.com/admob/answer/6329638).
