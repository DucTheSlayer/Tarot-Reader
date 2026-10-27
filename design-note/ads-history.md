# Lịch sử kế hoạch và kiểm tra quảng cáo

Bản lưu nguyên nội dung Ads Plan trước khi lập lại kịch bản ngày 26/10/2026. Các quy tắc chừa khung trong lúc tải dưới đây là kịch bản cũ; kế hoạch mới nằm tại [Ads Plan](ads-plan.md).

Phạm vi: kịch bản quảng cáo của Tarot Zodiac Pocket Zone, triển khai lần lượt theo từng vị trí. Màn loading đã tích hợp; vị trí tiếp theo là Interstitial khi mở app.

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

## Kiểm tra khi triển khai

1. ID đầu thành công: chỉ một request, một quảng cáo hiển thị.
2. ID đầu miss, ID thứ hai thành công: request thứ hai chỉ bắt đầu sau khi lượt đầu kết thúc.
3. Hai ID đầu miss: gọi ID thứ ba đúng một lần.
4. Cả ba miss hoặc SDK lỗi: không kẹt loading, không xuất hiện quảng cáo mẫu trong bản production.
5. Rời loading khi request còn chờ: quảng cáo/callback đến muộn được dọn, không xuất hiện trên Home.
6. Quảng cáo nằm gọn trong vùng dành sẵn; media, CTA và AdChoices hoạt động bằng native SDK; banner Home chỉ hiện sau khi rời loading.
