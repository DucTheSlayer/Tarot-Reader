# Kế hoạch quảng cáo — Ads Plan

Phạm vi: quảng cáo Android của Tarot Zodiac Pocket Zone (`com.zl.ob.tarot.zodiac.pocket`). Giữ nguyên ID hiện có, gồm MREC_MAX `34f6c522d7ed927a`.

## SDK 3.0.0 và cờ test ads

Bảng cấu hình, lịch tải nền và kịch bản từng màn để duyệt: [Cấu hình ads SDK 3.0.0](sdk-3-ads-config.md). Preload nền dùng chung `WhenStartupStage`: banner 2,5 giây; inter dự phòng/rewarded 5 giây. Native loading và inter startup giữ luồng riêng.

- Đã cài lại gói nội bộ `3.0.0` mới theo [sdk-import-3.0.0.md](../sdk-import-3.0.0.md). Package và lockfile ghim version, không phụ thuộc đường dẫn `.tgz`. Registry dùng scope `alf` chữ thường và xác thực bằng biến môi trường `ALF_NPM_TOKEN`.
- App chuẩn bị controller/localization trước mount, sau đó gọi `initSDK` dùng chung đúng một lần và `Screen.setRouter`. Bỏ các lệnh init Ads/Analytics thủ công và các setting setup flow đã bị xóa. Chọn `legacy: false`, `startupAnchor: 'firstScreen'`, `nativeShowGapMs: 300`, `screenSettleMs: 150`, `afterFullscreenMs: 1000`, `maxConcurrentLoads: 2`, `refillDelayMs: 800`.
- `MarkFirstScreenShown` được gọi một lần sau hai frame của màn nội dung đầu tiên, khi native loading và inter startup đã hoàn tất. Banner/inter dự phòng/rewarded nền tính lịch từ mốc này; native loading và inter startup có luồng riêng nên không phải chờ mốc. Vue Router báo các chuyển màn thành công qua `Ads.NotifyScreenChange(nextTick())`.
- Màn chọn ngôn ngữ, giới thiệu và Profile riêng của Tarot vẫn giữ nguyên. Mã locale vùng của app được ánh xạ sang mã ngôn ngữ SDK và đồng bộ lựa chọn đã lưu; không đăng ký thêm setup flow hay i18n plugin thứ hai vào Vue.
- Bộ lập lịch SDK áp dụng cho lời gọi qua `AdController`. Các bridge native riêng của app vẫn do các service hiện có quản lý timeout, quyền sở hữu, cleanup và hiển thị; không tạo thêm pool hoặc lớp tải trùng lặp.

- `app/config.ts` hiện đặt `settings.testAds: false` để demo quảng cáo thật. Đây là nguồn cấu hình duy nhất cho chế độ quảng cáo của cả SDK và các bridge do app tự quản lý.
- `testAdsEnabled` trong service chỉ đọc lại `settings.testAds`, fallback sang `settings.dev` khi chưa khai báo, đúng quy tắc SDK; không phải một công tắc riêng. Các vị trí loading, giới thiệu, Profile, đọc bài, chi tiết, inter/rewarded/banner dùng cùng giá trị này để chọn inventory mẫu khi gọi bridge trực tiếp.
- `settings.dev` và `adsQaEnabled` của app chỉ điều khiển chế độ phát triển/màn QA. Bật test ads không tự mở màn QA hay đổi môi trường production. `VITE_ADS_QA` vẫn là tùy chọn build QA có sẵn.
- Muốn trở lại quảng cáo thật, đặt `settings.testAds: false` rồi build và sync lại; không cần sửa ID thật hay tạo thêm flag SDK/app.

## Rà soát kịch bản — cập nhật 06/11/2026

Ưu tiên phần này khi khác các ghi chép bên dưới.

- **Mở app (inter 15s):** Inter startup không còn bị bỏ ngay khi chưa tải xong. Sau khi loading dọn native, nếu Inter còn đang tải thì giữ màn loading tới tối đa **15 giây tính từ lúc mở app** (`startupInterstitialConfig.waitMs`). Tải xong trong hạn thì hiện; no fill, lỗi, hết hạn hoặc app vào nền thì vào app ngay. Ad tải muộn sau hạn không bật lại.
- **Màn rút lá bài (6 tính năng Tarot):** native nhỏ 300×200 hiện từ màn chọn/rút bài và giữ nguyên creative sang màn kết quả. Native tạm ẩn trong lúc animation bay lá toàn màn hình (Love, Money, Yes/No, Yearly) và lúc lật lá Daily, rồi hiện lại. 3 lá: hiện cả ở bước câu hỏi/chọn 9 lá; Rút lại tạo session mới. Khi có native, phần rút bài được thu gọn khoảng cách.
- **Zodiac:** Nguồn gốc 12 cung, Chi tiết cung và Tử vi có native nhỏ ở dưới. Chọn một cung (mở chi tiết nguồn gốc hoặc mở lời tử vi) đi qua cùng bước quảng cáo trước chi tiết như Tarot: `Native_video → Native_image → Inter_image → MAX`; no fill vẫn mở nội dung. Đổi kỳ Ngày/Tuần/Năm không gọi thêm ad.
- **Thời gian nghỉ chung:** quảng cáo 2 chạm, chọn tính năng và về Home bị bỏ qua nếu chưa qua **30 giây** kể từ khi bất kỳ quảng cáo toàn màn hình nào đóng (startup, sau Profile, trước chi tiết, rewarded, inter điểm ngắt). Thao tác vẫn tiếp tục bình thường. Quảng cáo trước chi tiết và rewarded không bị chặn bởi thời gian nghỉ này. Chỉnh tại `interactionAdsConfig.cooldownMs`.
- **Giữ nguyên:** thứ tự ngôn ngữ → giới thiệu; Profile dùng chung một native qua 4 bước.
- **Native đọc bài/rút bài thêm MAX dự phòng:** `Native_video → Native_image → MAX MREC 34f6c522d7ed927a`. MAX có 12 giây tải và dùng khung 300×250 (AdMob vẫn 300×200). Lý do: log thiết bị ngày 06/11/2026 cho thấy mọi request AdMob (native loading, native đọc bài, banner) đều bị trả `HTTP 403`, nên phần đọc bài chỉ còn banner. Lỗi 403 ở mọi ID là vấn đề tài khoản/app AdMob, cần kiểm tra dashboard; MAX chỉ là dự phòng.
- Nút **Đọc lá bài** dùng icon sách và mũi tên SVG thay cho ký tự "↗". Native đọc bài ghi log lý do khi không hiện (`Reading native miss`, `Reading native hidden`).
- Kiểm chứng: `npm run verify` đạt 285 unit test, kiểm tra dữ liệu/bản dịch và production build. Chưa chạy trên thiết bị Android cho các thay đổi này.

## Đối chiếu hướng dẫn native của công ty — 06/11/2026

Đối chiếu với [native-ad-slot-guide.md](native-ad-slot-guide.md) (SDK 3.0.0).

- **Đã đạt:** ô native đọc bài/rút bài và Zodiac nằm ngoài vùng cuộn; vị trí không cập nhật theo sự kiện scroll; ẩn khi có quảng cáo toàn màn hình, chi tiết lá bài hoặc sheet Yearly; mỗi màn một ô; SDK tự vẽ ad (không render HTML); router báo `NotifyScreenChange`; banner ẩn khi native hiện.
- **Khác hướng dẫn:** native dùng bridge riêng, không dùng `NativePool`/`ShowAdMobNativeAd`; vì vậy không có preload pool và không theo nhịp `nativeShowGapMs`/`afterFullscreenMs` của SDK. Các bridge riêng **không gửi sự kiện doanh thu `paid`**, nên doanh thu native/inter do app tự quản lý không vào Firebase/AppsFlyer qua SDK.
- **Lý do chưa chuyển hẳn:** `NativePool` chỉ nạp AdMob native. Hiện mọi request AdMob trả 403, nguồn có quảng cáo duy nhất là MAX MREC của bridge riêng. Template SDK (`small`/`medium`/`mrec`, chỉ đổi màu) cũng chưa có bố cục 300×200 compact và native toàn màn hình đang dùng.
- **Doanh thu MAX của bridge riêng (đã bổ sung 06/11/2026):** `TarotAdRevenue.logMax` ghi Firebase `ad_impression` (USD, `ad_platform=appLovin`, nguồn mạng, định dạng, ad unit, `ad_placement`) giống `ALFAppLovinMAXPlugin` của SDK. Placement: `loading_native`, `onboarding_native`, `profile_native`, `reading_native`, `startup_inter`, `fullscreen_inter`. AdMob trong bridge riêng do Google Mobile Ads tự ghi `ad_impression` lên Firebase như vị trí SDK (cần liên kết AdMob với Firebase). Chưa gửi doanh thu sang AppsFlyer vì SDK cũng chưa làm việc này. Log thiết bị: tag `TarotAdRevenue`.
- **Hướng đề xuất:** sau khi AdMob hết 403, chuyển ô đọc bài/rút bài và Zodiac sang `NativeAdSlot` của hướng dẫn (pool AdMob, template `medium`/`mrec`), giữ MAX MREC của bridge riêng làm tầng cuối khi pool trả `null`. Loading, onboarding, Profile và native toàn màn hình giữ bridge riêng tới khi SDK có template tương đương. Song song, bổ sung gửi doanh thu `paid` cho các bridge riêng.

## Kịch bản hiện hành — cập nhật 27/10/2026

Quy tắc hiện hành ưu tiên phần này khi khác với ghi chép triển khai cũ bên dưới. Chi tiết bố cục và tiêu chí kiểm tra nằm tại [Kế hoạch chỉ hiện khung khi quảng cáo sẵn sàng](ads-ready-layout-plan.md); bản ghi trước thay đổi UX nằm tại [Lịch sử quảng cáo](ads-history.md).

- Loading, chọn ngôn ngữ, giới thiệu và Profile tải quảng cáo ẩn. Đang tải hoặc tất cả nguồn lỗi thì không có ô rỗng, viền, placeholder hoặc chiều cao dành cho ads.
- Chỉ mở khung sau khi có creative và đo được vị trí hợp lệ: Native/MREC loading và onboarding 300×250, Native Profile 300×200, MAX MREC luôn 300×250.
- Giữ waterfall tuần tự `MREC_Meta → MREC_Native → MREC_MAX`. Tải thành công thì dừng chuỗi, kể cả khi không thể hiển thị creative đó. Production không dùng ID test làm dự phòng.
- Loading (cập nhật 03/11/2026): khi dữ liệu sẵn sàng, chờ inventory tối đa 20 giây thay vì hủy ngay. Khởi tạo mỗi provider có ngân sách riêng 10 giây, dùng lại kết quả cho các ID cùng provider; không trừ thời gian khởi tạo vào lượt tải. AdMob native có 8 giây/ID, MAX MREC có 12 giây; truyền cùng timeout xuống native bridge. Khi đã nhận creative, dừng giới hạn chờ inventory và dành riêng tối đa 2 giây để gắn/vẽ, rồi giữ 5 giây từ lượt vẽ đầu tiên. Hết ngân sách, no-fill toàn bộ hoặc vào nền/lỗi thì dọn và đi tiếp. Inter startup chỉ thử sau khi bước này đã dọn xong.
- Sau khi native loading được dọn và dữ liệu sẵn sàng, thử Inter startup đã cache đúng một lần. Chưa sẵn sàng thì đi tiếp, không bật bù; nội dung màn kế tiếp chỉ mount sau khi Inter đóng. App Open không tự chạy ở startup.
- Ngôn ngữ và giới thiệu có session riêng; ba slide giới thiệu giữ chung một creative. Profile giữ cùng session qua bốn bước và Back. Khi đang nhập hoặc viewport thiếu chỗ, ẩn creative và thu khung; kiểm tra lại vị trí trước khi hiện lại.
- Banner chỉ dành chiều cao sau khi SDK tải xong và lệnh hiển thị thành công; giữ backoff 30/60/120 giây khi lỗi. Các route Profile không hiện banner.
- Inter trong nội dung giữ cooldown 60 giây; Rewarded do người dùng chủ động chọn và chỉ nhận thưởng từ callback SDK.

### Sau Profile — loading thiết lập hồ sơ và quảng cáo toàn màn hình

Yêu cầu cập nhật ngày 27/10/2026. Luồng lần đầu: `Profile (bốn bước) → Đang thiết lập hồ sơ → một quảng cáo từ chuỗi Native_video → Native_image → Inter_image → MAX dự phòng → đóng quảng cáo → Tarot Home`. Chỉ gọi nguồn kế tiếp khi nguồn trước tải lỗi/no fill/timeout; một lượt chỉ hiện một quảng cáo.

| Nguồn | ID | Cách gọi |
| --- | --- | --- |
| 1. Native_video | `ca-app-pub-8467610367562059/8313347043` | Google Native, template fullscreen video tối, media phía trên |
| 2. Native_image | `ca-app-pub-8467610367562059/6065050085` | Google Native, template fullscreen ảnh sáng, thông tin phía trên media |
| 3. Inter_image | `ca-app-pub-8467610367562059/5888907413` | Google Interstitial |
| 4. Inter MAX hiện có | `ce264f1335f42a81` | AppLovin MAX Interstitial |

- Lưu hồ sơ và chờ dọn native Profile trước khi mở `/profile/loading`. Bỏ qua toàn bộ các trường vẫn hoàn tất luồng này. Chỉnh sửa hồ sơ trong Cài đặt tiếp tục quay về Cài đặt, không chạy loading/Inter mới.
- Loading hiển thị tiêu đề “Đang thiết lập hồ sơ”, chuyển động chờ, không có phần trăm giả hoặc ô native/banner. Nội dung có bản dịch cho 11 ngôn ngữ đang phát hành; tôn trọng giảm chuyển động.
- Loading tối thiểu **3 giây**, mỗi nguồn tối đa **3 giây** gồm khởi tạo SDK, tổng thời gian tải tối đa **12 giây** từ lúc bắt đầu. Các mốc nằm trong `profileCompletionAdsConfig`. Nguồn lỗi được dọn xong trước khi thử nguồn tiếp theo; tải thành công thì dừng chuỗi. Không có ad hoặc show lỗi thì vào Home; không bật bù sau khi đã rời luồng.
- Native đã tải mở màn riêng, có nút đóng 48×48px ngay từ đầu, Back/Escape cũng đóng; không bắt xem hết video hoặc bấm CTA. AdChoices và CTA nằm trong native view, tách nút đóng bằng thanh công cụ/khoảng cách. Media dùng `MediaView`, không kéo giãn/crop creative. Media thực tế có thể là ảnh hoặc video tùy response, tên ID không bảo đảm loại creative.
- Gắn Native tối đa **2 giây** để xác nhận lượt vẽ đầu tiên. Không vừa màn hoặc asset không vừa thì dọn lượt đó, đi tiếp; không tải thêm ad sau khi đã có creative. Interstitial do SDK hiển thị và quyết định nút đóng; chờ callback đóng/lỗi rồi mới vào Home.
- Màn và controller dùng lại được qua `FullscreenNativeAd.vue` và `createFullscreenAdSession()` trong `fullscreenAds.ts`; xem [cách tích hợp vị trí khác](fullscreen-ads.md). Native có hai template dùng chung `FullscreenNativeAdLayout`, bridge `TarotFullscreenNative` riêng với MREC. `TarotFullscreenInterstitial` có reset session riêng, không dùng lại cờ startup đã tiêu thụ. Controller có một chủ sở hữu để tránh hai vị trí hủy ad của nhau.
- Banner tự ẩn khi fullscreen đang mở và chỉ khôi phục sau cleanup nếu route cho phép. Khi đóng một ad đã hiện, cập nhật cooldown chung 60 giây cho Inter trong nội dung.
- Rời màn hoặc app vào nền lúc loading/Native: hủy timer/request/view, không phát bù. Nếu chính Inter đã mở làm activity pause thì vẫn chờ Inter đóng.
- Tải lại app hoặc mở trực tiếp `/profile/loading` không chạy lại vị trí ads: route chỉ hợp lệ khi vừa hoàn tất Profile trong phiên hiện tại. Hồ sơ đã lưu vẫn được giữ.
- QA dùng Google Native Video, Native Image và Interstitial test ID đúng định dạng; production chỉ dùng bốn ID nêu trên. Waterfall MREC 300×250 hiện có giữ nguyên.
- Xác minh bản bốn nguồn: 221 unit test và 17 ca UI với App shell/router thật, bridge quảng cáo giả lập đạt. Bao gồm hai template trên 320×480/320×568/360×640/393×873, Việt/Đức/Hindi/Nhật/Thái; đủ bốn nhánh; mọi nguồn miss; close trước lượt vẽ; timeout; nút Back qua Android back controller/Escape; nền app; rời route; màn ngang thiếu chỗ. Test controller kiểm tra callback muộn, cleanup tuần tự, lease và tái sử dụng renderer cho session mới.
- Kiểm tra dữ liệu/bản dịch, TypeScript, production build, Capacitor sync và Android debug/test APK build đạt. Bản Inter-only trước được lưu tại `.verify/Tarot-profile-loading-2026-10-27.apk`; bản bốn nguồn là `.verify/Tarot-fullscreen-waterfall-2026-10-27.apk`. Bằng chứng UI mới: `.verify/fullscreen-waterfall-report.json`, `.verify/fullscreen-*.png`. Chưa kiểm tra creative/video/impression thật của bản mới trên thiết bị; giả lập không xác nhận inventory.

### Kết quả trước khi bổ sung màn thiết lập hồ sơ

- Đã nối loading vào điều kiện dữ liệu sẵn sàng, tách tải khỏi đo/gắn khung, bỏ khoảng trống lúc đang tải và chặn creative/callback muộn khi đã rời loading.
- Đã kiểm tra lại cấu hình và các test waterfall: MREC_MAX vẫn là `34f6c522d7ed927a`, gọi qua AppLovin MAX đúng định dạng MREC. Không sửa source SDK công ty.
- Xác minh: 202 unit test đạt; kiểm tra seed bản dịch và dữ liệu đạt; TypeScript và production build đạt; Capacitor sync, `:app:assembleDebug` và `:app:assembleDebugAndroidTest` đạt bằng JDK 21.
- 35 ca giao diện với bridge giả lập đạt: 12 ca loading (tải chậm, dữ liệu xong trước/sau creative, hủy khi đang gắn view, no fill, show lỗi, nền app, MAX dự phòng và Inter startup), 9 ca ngôn ngữ/giới thiệu và 14 ca Profile. Bao gồm 320×568, 360×640, 393×873 và màn 320×480 bỏ qua ads; Profile kiểm tra nhập liệu, Back và giữ cùng creative qua bốn bước.
- Bằng chứng loading: `.verify/check-loading-ready.cjs`, `.verify/loading-ready-report.json`, ảnh `.verify/loading-ready-*.png`. APK debug cấu hình production: `.verify/Tarot-ads-ready-2026-10-27.apk`.
- Không có thiết bị ADB kết nối trong lượt này. APK instrumentation chỉ được build, chưa chạy trên máy; chưa xác nhận lại creative/video/impression thật hoặc cấu hình dashboard do bên cung cấp ID quản lý. Các ca giả lập kiểm tra bố cục/lifecycle, không xác nhận inventory thật.

## Thông tin ID và ghi chép triển khai trước thay đổi UX

## Thông tin bạn điền

Điền trực tiếp cột **Bạn điền tại đây** bằng ID đầy đủ của đúng app Tarot (Android: `com.zl.ob.tarot.zodiac.pocket`). Mục không sử dụng thì ghi `Không dùng`.

### 1. ID quảng cáo — cụm MREC

| Mục | Bạn điền tại đây | Hướng dẫn |
| --- | --- | --- |
| MREC_Meta — Native qua AdMob mediation | ca-app-pub-8467610367562059/6983290797 | Ad Unit ID AdMob của cột MREC_Meta; không phải Placement ID Meta trực tiếp. |
| MREC_Native — AdMob Native_image | ca-app-pub-8467610367562059/5438364124 | Ad Unit ID Native_image theo hàng Tarot người dùng cung cấp. |
| MREC_MAX — MAX MREC | 34f6c522d7ed927a | Ad Unit ID MAX MREC theo hàng Tarot người dùng cung cấp. |

**Đã đối chiếu MAX:** ảnh và ID người dùng điền đều là `34f6c522d7ed927a`. Đã sửa `app/config.ts` từ `346fc522d7ed927a` sang giá trị này.

AdMob App ID và MAX SDK Key đã có trong dự án, không cần điền lại cho bước này. Không lấy ID từ hàng app khác trong ảnh.

### 2. Thứ tự gọi ID

Triển khai theo thứ tự ba cột từ trái sang phải trong ảnh, theo yêu cầu mới nhất. ID đầu miss mới gọi ID tiếp theo; tải thành công thì dừng chuỗi.

- [x] Theo ảnh: `MREC_Meta → MREC_Native (AdMob Native_image) → MREC_MAX`.

### 3. Thông tin Meta bổ sung (nếu đã biết)

| Mục | Bạn điền tại đây | Hướng dẫn |
| --- | --- | --- |
| Cách app gọi vị trí MREC_Meta | Qua AdMob | Suy ra từ ID `ca-app-pub-…/…` người dùng cung cấp. Cần kiểm tra trên dashboard rằng ad unit này có cấu hình Meta bidding; code không tự bảo đảm nguồn quảng cáo là Meta. |

Đã nhận đủ ba ID và nối vào cấu hình `loadingAdsConfig` trong `app/config.ts`. Kiểm tra định dạng và build thành công không xác nhận các ID có inventory hoặc được mapping đúng trên dashboard.

## Kịch bản ads khi mở app

| STT | Thời điểm | Loại Ads | Minh họa | Tham khảo | ID ads | Cụm ID backup | Ưu tiên gọi từ trái sang phải (load ID đầu miss gọi ID tiếp theo) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Loading app | Native vid nhỏ | Vùng quảng cáo 300×250 ở phần dưới màn loading | Ảnh loading Mème Fun do người dùng cung cấp | Ba ID trong bảng trên | MREC | `MREC_Meta → MREC_Native (AdMob) → MREC_MAX` |
| 2 | Ngay sau khi loading kết thúc | Interstitial | Quảng cáo toàn màn hình, đóng xong vào app | Yêu cầu mới nhất của người dùng | Inter MAX: `ce264f1335f42a81` | Không có backup | MAX |
| 3 | Ba trang giới thiệu khi vào app lần đầu | Native video nhỏ | Nội dung giới thiệu thu gọn phía trên; khung ads 300×250 phía dưới | Giao diện giới thiệu hiện có của app | Dùng lại đúng ba ID của loading | MREC | `MREC_Meta → MREC_Native (AdMob) → MREC_MAX` |
| 4 | Màn chọn ngôn ngữ trước phần giới thiệu | Native video nhỏ | Danh sách ngôn ngữ thu gọn, cuộn được phía trên; khung ads 300×250 phía dưới | Yêu cầu ngày 22/10/2026 | Dùng lại đúng ba ID của phần giới thiệu | MREC | `MREC_Meta → MREC_Native (AdMob) → MREC_MAX` |

### Vị trí 4 — Native dưới màn chọn ngôn ngữ

- Áp dụng màn chọn ngôn ngữ trong onboarding lần đầu. Mỗi màn ngôn ngữ/giới thiệu có session riêng, dùng cùng component và native bridge hiện có; không sửa SDK công ty.
- Dùng lại ID, thứ tự fallback, theme, Native timeout 8 giây/ID và MAX timeout 12 giây của phần giới thiệu. QA dùng Google Native Video test ID; production dùng ID thật.
- Chừa ô 300×250 phía dưới; danh sách ngôn ngữ cuộn trong phần phía trên, nút tiếp tục luôn truy cập được. Nếu tất cả ID miss hoặc màn quá nhỏ, dọn và thu khung ads để trả diện tích cho danh sách.
- Chọn ngôn ngữ không tải lại ad. Tiếp tục/quay lại giữa ngôn ngữ và giới thiệu sẽ hủy lượt đang tải, chờ dọn native rồi mới tạo session của màn kế tiếp. Ba slide giới thiệu vẫn dùng chung một ad, không refresh theo slide.
- Không bắt người dùng xem hết video hay chờ quảng cáo tải xong mới được tiếp tục. Click, impression và media do native SDK quản lý.
- Kiểm tra ngày 22/10/2026: 151 unit test đạt, production build đạt; 9 tình huống trình duyệt với bridge giả lập đạt (layout 360×640, 393×873, 320×568; ngôn ngữ dài; no fill, màn 320×480 bỏ qua ads, tải chậm, quay lại ngôn ngữ). Đây là kiểm tra layout/lifecycle, chưa xác nhận inventory hoặc video thật trên thiết bị ở vị trí mới.

### Vị trí 2 — Inter ngay sau loading

| Mục | Cấu hình / trạng thái |
| --- | --- |
| Ad Unit ID Android | `ce264f1335f42a81` — đã có trong `app/config.ts`, mục `keys.applovin.android.interstitial` |
| Mạng gọi | AppLovin MAX; chưa yêu cầu ID dự phòng |
| Thời điểm | Khi dữ liệu sẵn sàng và native loading đã được dọn, thử hiện Inter ngay một lần. Không chờ mốc 15 giây |
| Preload | Tải sẵn trong lúc loading, ngay khi SDK MAX sẵn sàng; không cần đợi AdMob khởi tạo xong |
| Chưa sẵn sàng / no fill | Bỏ qua lượt startup và vào app ngay; ad tải xong muộn không tự bật trên màn chính |
| Đóng / lỗi hiển thị | Chờ callback đóng hoặc lỗi từ SDK rồi vào app. Thời lượng creative và nút đóng do SDK/mạng quảng cáo quyết định |
| Quan hệ với loading | Giữ nguyên native loading 5 giây sau lượt vẽ đầu tiên; dọn native xong mới gọi Inter |
| Số lần | Một lượt trên mỗi lần khởi động tiến trình app; quay lại từ nền, đổi route hoặc tải lại database không lặp lượt startup |
| App ở nền | Bỏ qua nếu app không ở foreground tại lúc kết thúc loading; không phát bù khi quay lại |
| Cooldown | Sau khi đóng Inter startup, các vị trí Inter hiện có tiếp tục áp dụng cooldown 60 giây |
| QA | Dùng Google Interstitial test ID; production chỉ dùng Inter MAX đã cung cấp |
| Hiện trạng | Đã tích hợp `startupInterstitial.ts` và Android `TarotStartupInterstitialPlugin`, gắn vào chuyển tiếp loading trong `App.vue` |

Luồng: `native loading (nếu có) → dọn native + dữ liệu sẵn sàng → Inter đã cache (nếu có) → đóng Inter → màn chính`. Nếu không có Inter sẵn sàng, đi thẳng vào màn chính.

### Vị trí 3 — Native dưới phần giới thiệu

- Phạm vi: ba trang nội dung giới thiệu sau bước chọn ngôn ngữ trong onboarding lần đầu. Khung nằm ngoài carousel để giữ nguyên vị trí khi đổi trang.
- Dùng đúng ba ID và thứ tự của loading trong `loadingAdsConfig`. Riêng giới thiệu dùng timeout nền trong `onboardingAdsConfig`: Native AdMob 8 giây/ID, MAX MREC 12 giây; chờ lượt vẽ riêng tối đa 2 giây. Cả JS và native SDK nhận cùng timeout; loading khởi động vẫn giữ 4 giây/ID như trước.
- Một native view được giữ xuyên suốt ba trang; không tải lại khi bấm chấm điều hướng hoặc vuốt giữa các trang, không tự refresh và không tự chuyển trang sau 5 giây.
- Phần giới thiệu dùng thẻ ảnh thu gọn, tiêu đề/mô tả nhỏ hơn và nút chuyển trang 44px. Khung ads nằm tách bên dưới với khoảng cách 12px, viền tím nhẹ và bo góc; SDK giữ vùng ads đúng 300×250.
- Native AdMob dùng nền tím tối, chữ sáng và CTA tím để hợp giao diện. Media, video, nhãn Ad, CTA và AdChoices vẫn do native SDK quản lý; không crop/tô màu lại creative hoặc clip AdChoices. MAX MREC giữ creative của mạng trong khung ngoài.
- Nếu tất cả ID miss, thu khung lại và trả toàn bộ chiều cao cho nội dung giới thiệu. Nếu màn hình không đủ chỗ cho cả ads 300×250 và phần giới thiệu tối thiểu 220px, bỏ qua vị trí ads.
- Khi bấm hoàn tất hoặc quay về chọn ngôn ngữ, hủy request và chờ dọn native trước khi chuyển màn; callback đến muộn không được hiện trên Home. Người dùng có thể tiếp tục ngay, không bắt buộc đợi ads tải xong.
- Đã thêm `OnboardingNativeAd.vue` và session riêng `onboardingNativeAd.ts`; dùng lại native bridge với tùy chọn `theme: 'onboarding'`. Theme loading hiện tại được giữ nguyên.

### Chẩn đoán từ thiết bị ngày 20/10/2026

Đọc console WebView của app thật trên thiết bị đang kết nối, đã thấy đúng chuỗi của phần giới thiệu:

| Vị trí | Kết quả quan sát |
| --- | --- |
| MREC_Meta | `AdMob native miss (3): No fill.` |
| MREC_Native | `AdMob native miss (3): No fill.` |
| MREC_MAX | `Introduction ad timed out.` với ngân sách cũ 4 giây |

Hai ID AdMob chưa trả creative trong lượt này; không phải bằng chứng đã có creative video nhưng player bị hỏng. [Google giải thích mã NO_FILL](https://support.google.com/admob/answer/15090849).

- Đã tách timeout riêng cho giới thiệu thành Native 8 giây, MAX 12 giây; các nút tiếp tục vẫn hoạt động khi ads đang tải.
- QA giới thiệu dùng Native Video mẫu Google `ca-app-pub-3940256099942544/1044960115`; production vẫn dùng nguyên ba ID thật, không fallback sang ID test. [Danh sách ID test Google](https://developers.google.com/admob/android/test-ads).
- Bản QA riêng tại `.verify/Tarot-native-video-qa-2026-10-20.apk` dùng quảng cáo test. Kết quả kiểm tra phát video trên thiết bị và bản sửa viewport được ghi bên dưới.
- Native bridge trả metadata `format`, `hasMediaContent`, `hasVideoContent`, `adapter` khi load thành công, và ghi log tag `TarotNativeAd` để phân biệt no fill, timeout và creative ảnh/video.
- Bật rõ hardware acceleration trong manifest cho media/video native.
- Tăng timeout không bảo đảm khắc phục no fill. Nếu video mẫu hiển thị nhưng ID thật vẫn no fill, cần chủ tài khoản kiểm tra trạng thái ad unit/app, mapping Meta bidding và cấu hình demand trên AdMob/MAX. Chưa xác nhận các cấu hình dashboard này.

### Cập nhật kiểm tra trực tiếp lúc 17:27 ngày 20/10/2026

- Xác nhận hai vấn đề độc lập: ID thật trả AdMob `3 / No fill`, MAX `204 / no eligible ads`; đồng thời bộ hiển thị có lỗi từ chối khung khi đã tải được creative. Một lượt MAX tải thành công cũng bị từ chối khung trước khi sửa.
- Video mẫu Google tải thành công với `hasMediaContent=true`, `hasVideoContent=true`, nhưng `show()` báo `Loading ad does not fit the visible slot`.
- Nguyên nhân: WebView dùng padding trên 94 pixel cho thanh trạng thái. CSS vẫn báo viewport cao 825px (mật độ 2.75), trong khi vùng native sau khi trừ padding chỉ còn 2176 pixel. Khung HTML ở đáy màn bị native coi là vượt vùng cho phép.
- Sửa `MainActivity.applySystemBarInsets()` sang top margin cho thanh trạng thái, đồng nhất với bottom margin đã có cho thanh điều hướng. Viewport CSS thực tế giảm còn 791px, native không còn từ chối khung; vẫn giữ kiểm tra quảng cáo phải nằm trọn trong vùng hiển thị.
- Kiểm tra lại bằng chính component giới thiệu và native bridge của APK trên điện thoại `29de3138`. Chỉ thay ID thành video mẫu cho một request trong phiên chẩn đoán; không sửa ID production trong source/APK. Placeholder biến mất, frame còn nguyên, SDK ghi `Video playing`, hai ảnh liên tiếp có nội dung video khác nhau.
- Trình kiểm tra native của Google hiển thị `No implementation issues found`. Bằng chứng: `.verify/device-native-video-confirmed-1.png`, `.verify/device-native-video-confirmed-2.png`, metadata `.verify/device-native-video-probe.json`.
- Native bridge bổ sung log `Video playing` và thông số kích thước trong lỗi bounds, giúp phân biệt tải được creative, vẽ được view và phát video.
- Đã xác nhận khả năng phát video mẫu trên máy thật; chưa xác nhận nguồn Meta hay khả năng fill ổn định của ba ID production. No fill vẫn cần kiểm tra dashboard nếu tiếp tục xảy ra.

## Quy tắc native trong loading

- Chỉ gọi một ID tại một thời điểm, theo thứ tự đã chốt của hàng cấu hình dành cho app Tarot.
- Nếu ID hiện tại tải thành công, hiển thị quảng cáo đó và dừng chuỗi; không gọi các ID còn lại.
- Nếu ID hiện tại trả lỗi tải hoặc không có quảng cáo (no fill/miss), dọn request/view của lượt đó rồi mới gọi ID tiếp theo.
- Không đổi AdMob Native_image thành Native_video hiện có trong app. Hai vị trí này cần ID đúng định dạng do người quản lý quảng cáo cung cấp.
- Khi tất cả ID đều miss, bỏ qua vị trí quảng cáo và cho phép vào app khi dữ liệu tải xong; không tải lại chuỗi liên tục tại loading.
- Khi rời loading, hủy chuỗi đang chờ và dọn quảng cáo. Callback đến muộn không được hiển thị quảng cáo trên màn tiếp theo.
- Vùng quảng cáo cần chừa chỗ cho nội dung native, media, nhãn quảng cáo, AdChoices và CTA; không chồng lên thanh tiến trình.
- Không hiển thị banner của màn chính chồng lên quảng cáo loading.
- Mỗi lượt có tối đa **4 giây** cho chờ SDK và tải. Hết thời gian thì dọn lượt đó và chuyển sang ID tiếp theo. Log thiết bị đã có cả no fill và timeout, xem phần chẩn đoán phía trên.
- Sau khi tải thành công, dành riêng tối đa **2 giây** để gắn native view và chờ lượt vẽ đầu tiên. Khoảng này tách khỏi timeout tải, để ads tải sát hạn không bị dọn ngay khi vừa hiện.
- Sau lượt vẽ đầu tiên của native view, giữ loading thêm **5 giây**, rồi dọn quảng cáo. Đây là thời gian từ lúc view được vẽ, không phải cam kết video đã bắt đầu phát hoặc phát hết. Database tải song song; chỉ vào màn chính sau khi cả dữ liệu và lượt ads loading hoàn tất.
- Nếu tất cả ID đều miss, không cộng thêm khoảng giữ 5 giây. Việc rời màn, lỗi layout hoặc hủy luồng vẫn dọn ads ngay; thời gian giữ không bắt buộc phải chạy hết khi luồng bị hủy.
- Đây là các mốc thời gian tạm chọn khi triển khai; có thể chỉnh trong `loadingAdsConfig`.
- Nếu vùng 300×250 và phần tiến trình không cùng nằm trọn trong màn hình, bỏ qua ads loading để không che nội dung.
- Bản QA dùng một Google Native test ID, không gọi ba ID thật. Bản production chỉ dùng ba ID đã cung cấp.

## Hiện trạng triển khai

### Tương thích ALF SDK 1.6.0 — 22/10/2026

- Dự án đã cài `@alf/app-sdk` 1.6.0 từ registry mới `git.ifr.vn`.
- Đã bỏ `NativeAdData.mediaUrl` và bổ sung metadata media/video theo SDK mới.
- Advertising QA trên Android dùng native view của SDK với template `mrec` trong ô 300×250, slot riêng `tarot-advertising-qa`. HTML preview chỉ dành cho web; bỏ gọi báo click thủ công. SDK quản lý click và impression.
- Các thao tác native QA đi qua proxy UI thread của app; cập nhật rect khi resize, hủy slot và bỏ kết quả tải muộn khi rời màn. Banner QA và native QA không chiếm cùng vùng hiển thị.
- Đồng bộ AdMob Meta mediation adapter của app lên `6.22.0.1`, khớp SDK mới. Loading, Inter startup và native onboarding tiếp tục dùng bridge hiện tại.
- Xác minh: 150 unit test đạt; build production và QA đạt; Capacitor sync nhận SDK 1.6.0; `:app:assembleDebug` và `:app:assembleDebugAndroidTest` đạt bằng JDK 21.
- Chưa kiểm tra hiển thị/impression/video trên điện thoại sau lần nâng SDK này vì không có thiết bị ADB kết nối. Build được test APK không có nghĩa là đã chạy instrumentation test trên thiết bị.

- Đã thêm `LoadingAdHost.vue` vào `App.vue` và bộ điều khiển `loadingAdvertising.ts` cho waterfall tuần tự, timeout và cleanup.
- Android dùng `TarotLoadingAdPlugin`: hai ID đầu tải bằng Google `AdLoader`/`NativeAdView` với `MediaView`, CTA, nhãn quảng cáo và AdChoices; ID cuối dùng MAX `MaxAdView` định dạng MREC.
- Đã thêm Google Meta mediation adapter bên cạnh adapter Meta cho MAX sẵn có. SDK tự xử lý click, impression và media; không dùng click giả từ HTML.
- `app/src/main.ts` vẫn khởi tạo SDK/preload banner ẩn song song với database; banner màn chính chỉ mount sau khi ads loading đã được dọn.
- Đã qua 146 unit test, gồm native loading, Inter startup và session native giới thiệu; có hồi quy MAX trả ads sau ngưỡng 4 giây cũ và kiểm tra timeout truyền xuống native.
- Production build, Capacitor sync và APK Android debug đã thành công với Inter startup và native giới thiệu mới.
- Kiểm tra trình duyệt với bridge/SDK giả lập đạt 6 trường hợp: bố cục 300×250 trên 360×640, 393×873, 320×568; hai native miss chuyển sang MAX; màn 320×480 bỏ qua native; Inter sẵn sàng chỉ gọi sau khi native đã dọn, Home chỉ mount sau khi Inter đóng. Đây là kiểm tra bố cục và luồng app, không xác nhận native SDK render hoặc inventory thật.
- Native giới thiệu đã qua 9 trường hợp giả lập trên 360×640, 393×873, 320×568, 320×480 với tiếng Việt/Đức/Hindi; kiểm tra khung/nút, một ad qua ba trang, no fill thu khung, màn quá thấp, thoát khi tải và quay lại chọn ngôn ngữ. Ảnh QA dùng creative giả lập để đánh giá bố cục; cần chạy thiết bị để đánh giá creative thật.
- Trong lượt kiểm tra mới, Inter MAX startup đã xuất hiện trên thiết bị. Native Video mẫu đã phát bằng renderer thật sau bản sửa viewport; chưa kiểm tra tự động toàn bộ vòng đời Inter startup.

Tài liệu tích hợp: [Google NativeAdView](https://developers.google.com/admob/android/native/advanced), [Meta qua AdMob](https://developers.google.com/admob/android/mediation/meta), [MAX MREC](https://developers.applovin.com/en/max/android/ad-formats/banner-and-mrec-ads/).

## Quảng cáo khi đọc Tarot — 27/10/2026

- Áp dụng cho Daily, Yes/No, Love, Money, Yearly và trải bài 3 lá. Mỗi lá được lật trước, bấm **Đọc lá bài** mới hiện lời giải; phần tổng hợp nhiều lá chỉ hiện sau khi đã đọc từng lá. Ba lá nhận thêm bằng Rewarded trong Daily cũng có bước lật và đọc riêng.
- Dưới nội dung là native nhỏ 300×200: `Native_video 8313347043 → Native_image 6065050085`. Giữ một creative trong cùng lượt đọc, không tải lại khi đổi lá hoặc đóng chi tiết. Khi không có quảng cáo hoặc không đủ không gian, thu khung để tiếp tục đọc.
- Bấm xem chi tiết từ lá bài/nút chi tiết hoặc thư viện sẽ thử một quảng cáo toàn màn hình theo chuỗi đã chốt: `Native_video → Native_image → Inter_image → MAX`. Chuỗi dừng ở nguồn đầu tiên có quảng cáo; không hiển thị cả bốn quảng cáo liên tiếp.
- Đóng quảng cáo mới mở chi tiết. **Nếu tất cả nguồn lỗi hoặc không có quảng cáo, vẫn mở chi tiết để đọc**, theo lựa chọn của người dùng. Chặn bấm lặp và hủy yêu cầu khi rời màn, tránh mở chi tiết từ callback đến muộn.
- Đã bỏ Inter tự chạy ngay sau lật bài ở các màn dùng luồng mới. Các vị trí Inter ở điểm ngắt khác giữ quy tắc hiện có. Native nhỏ và banner tạm ẩn khi quảng cáo toàn màn hình hoặc chi tiết đang mở.
- Chi tiết triển khai, giới hạn kiểm chứng và bản APK: [reading-ads.md](reading-ads.md).

## Quảng cáo theo thao tác — 30/10/2026

- Sau mỗi 2 lần bấm nút/mục trong nội dung Tarot/Zodiac: `Native_video → Native_image → Inter_image → Inter MAX` toàn màn hình.
- Chọn tính năng hoặc trở về Home: Inter MAX, áp dụng cả Back Android và history Back. Các vị trí này không chịu cooldown 60 giây của inter tại điểm ngắt cũ.
- Một thao tác chỉ có một lượt quảng cáo; ưu tiên vị trí riêng (tính năng/Home/chi tiết/rewarded). No-fill vẫn tiếp tục, không chồng thêm quảng cáo 2 chạm.
- Quy tắc đếm, điều hướng, hủy và kiểm chứng: [interaction-ads.md](interaction-ads.md).

## Kiểm tra khi triển khai

1. ID đầu thành công: chỉ một request, một quảng cáo hiển thị.
2. ID đầu miss, ID thứ hai thành công: request thứ hai chỉ bắt đầu sau khi lượt đầu kết thúc.
3. Hai ID đầu miss: gọi ID thứ ba đúng một lần.
4. Cả ba miss hoặc SDK lỗi: không kẹt loading, không xuất hiện quảng cáo mẫu trong bản production.
5. Rời loading khi request còn chờ: quảng cáo/callback đến muộn được dọn, không xuất hiện trên Home.
6. Quảng cáo nằm gọn trong vùng dành sẵn; media, CTA và AdChoices hoạt động bằng native SDK; banner Home chỉ hiện sau khi rời loading.
