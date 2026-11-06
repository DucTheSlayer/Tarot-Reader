# Cấu hình quảng cáo SDK 3.0.0 để duyệt

Cập nhật 03/11/2026. Dự án đang ghim `@alf/app-sdk: 3.0.0`. Chỉnh các giá trị trong `app/config.ts`, sau đó build và `cap sync android` trước khi Run trong Android Studio.

## Hai phần cấu hình

| Phần | Giá trị hiện tại | Tác dụng |
| --- | --- | --- |
| `config.settings.testAds` | `false` | SDK và bridge riêng của app cùng dùng quảng cáo thật để demo. |
| `config.settings.dev` | Theo build DEV / `VITE_ADS_QA` | Mở chế độ phát triển và màn QA của app; độc lập với test ads. |
| `config.settings.adsPerformance.legacy` | `false` | Bật cơ chế SDK 3.0; đặt `true` để tắt scheduler SDK và lịch preload nền bổ sung của app khi đối chiếu hành vi cũ. |
| `startupAnchor` | `firstScreen` | Mốc thời gian là lúc màn nội dung đầu tiên đã vẽ hai frame, sau native loading và inter startup. |
| `nativeShowGapMs` | 300 ms | Khoảng cách giữa các lượt hiện native đi qua SDK. |
| `screenSettleMs` | 150 ms | SDK đợi màn ổn định, cộng thêm hai frame. Vue Router báo bằng `NotifyScreenChange(nextTick())`. |
| `afterFullscreenMs` | 1.000 ms | SDK tạm ngừng lượt tải/hiện mới sau khi fullscreen do SDK quản lý đóng. |
| `maxConcurrentLoads` | 2 | Số lượt tải tối đa qua bộ lập lịch SDK. |
| `refillDelayMs` | 800 ms | Khoảng chờ nạp bù của SDK NativePool nếu app sử dụng pool. |

Theo [sdk-import-3.0.0.md](../sdk-import-3.0.0.md), app chuẩn bị controller và localization trước khi mount Vue, sau đó gọi `initSDK(config, extraMessages)` đúng một lần và giao router cho `Screen.setRouter`. `initSDK` sở hữu việc khởi tạo Ads, Analytics, Firebase và các module còn lại, đồng thời áp dụng `adsPerformance`. App không khởi tạo lại các module này riêng lẻ.

SDK mới đã bỏ setup flow và các setting `hasChooseLanguageScreen`, `hasOnboardingScreen`. Màn chọn ngôn ngữ, giới thiệu, Profile và bộ dịch của Tarot vẫn do app quản lý. Các mã vùng `zh-CN`, `es-419`, `pt-BR` được ánh xạ sang `zh`, `es`, `pt` cho SDK; lựa chọn đã lưu của app được đồng bộ vào `Localization` và `Data` của SDK. Style overlay SDK được import và dùng font Inter Variable đã có.

Trạng thái `appsflyer: pending` sau khởi tạo là hợp lệ; SDK quản lý hàng đợi sự kiện. Log khởi tạo có `status.timings`. `.npmrc` dùng registry mới và biến môi trường `ALF_NPM_TOKEN`, không lưu token trực tiếp.

## Lịch tải nền hiện tại

Các mốc `startupAdsSchedule` dưới đây gọi `Ads.WhenStartupStage()` của SDK, không tạo thêm bộ đếm thời gian cho mỗi lần đổi màn hay retry. Khi đã qua mốc, yêu cầu tiếp theo được tiếp tục ngay.

| Lượt tải | Thời điểm | Ghi chú |
| --- | --- | --- |
| Native/MREC ở loading | Ngay khi provider sẵn sàng | Luồng loading riêng, giữ ưu tiên và waterfall hiện có. |
| Inter startup | Nạp sớm theo luồng riêng | Chỉ thử hiện một lần sau khi loading dọn xong; không chờ lịch inter dự phòng bên dưới. |
| Banner nền | 2.500 ms sau màn nội dung đầu (`bannerMs`) | Nạp ẩn; dành chiều cao khi có ad và được hiện thành công. |
| Inter dự phòng trong nội dung | 5.000 ms sau màn nội dung đầu (`interstitialMs`) | Giữ cooldown, backoff và chia sẻ một request đang chạy. |
| Rewarded nền | 5.000 ms sau màn nội dung đầu (`rewardedMs`) | Vẫn chỉ hiện khi người dùng chọn; thưởng từ callback hiện có. |

## Kịch bản các màn để duyệt tiếp

| Màn / hành động | Kịch bản đang dùng |
| --- | --- |
| Mở app | Loading native/MREC → dọn view → inter startup (chờ tải tối đa 15 giây từ lúc mở app) → nội dung. Native đã hiện giữ 5 giây. |
| Chọn ngôn ngữ / giới thiệu | Native/MREC tải nền, không giữ người dùng chờ. Các slide giới thiệu dùng chung creative. |
| Điền Profile | Native nhỏ; giữ creative qua các bước, tạm ẩn khi nhập hoặc không đủ chỗ. |
| Hoàn tất Profile | Chờ tối thiểu 3 giây; thử video → ảnh → inter AdMob → MAX. Một lượt chỉ hiện một nguồn thành công. |
| Rút / đọc bài | Native nhỏ từ màn rút bài tới kết quả, ẩn khi animation bay lá; ưu tiên video, ảnh dự phòng; chạm lá để vào chi tiết qua luồng quảng cáo hiện có. |
| Zodiac | Native nhỏ ở Nguồn gốc, Chi tiết cung, Tử vi; chọn cung đi qua quảng cáo trước chi tiết. |
| Màn ba lá | Một nút Read card mở cả ba lời giải; chạm hình lá để xem chi tiết. |
| Tương tác / điều hướng | Hai thao tác, chuyển tính năng và về Home; bỏ qua nếu chưa đủ 30 giây sau quảng cáo toàn màn hình trước. |

Các bridge riêng của app không tự đi qua scheduler SDK. App vẫn quản lý quyền sở hữu view, timeout, cleanup và tránh chồng fullscreen của chúng. `maxConcurrentLoads`, giãn native và NativePool của SDK không phải giới hạn toàn cục cho mọi bridge riêng. Trong bước cấu hình này, chỉ các preload nền banner/inter/rewarded được nối vào đồng hồ startup chung; chưa thay renderer hoặc chuyển native sang pool.

ID thật, thứ tự fallback và tần suất các màn được giữ để duyệt riêng. Test ads có thể trả về creative khác inventory thật; cần xem trên thiết bị để đánh giá tốc độ và bố cục thực tế.

## Plugin Capacitor của SDK — 06/11/2026

Capacitor chỉ đồng bộ plugin khai báo trực tiếp trong `app/package.json`, nên các `dependencies` của SDK không tự có trên Android (log báo `"Filesystem" plugin is not implemented on android`…). App đã khai báo trực tiếp: `@capacitor/device`, `@capacitor/filesystem`, `@capacitor/network`, `@capacitor/preferences`, `@capacitor-firebase/remote-config`.

Chưa thêm: `@capacitor/push-notifications` (có thể xin quyền thông báo khi mở app), `@capacitor-community/stripe`, `@capgo/native-purchases` (Tarot không có IAP), `local-notifications`, `share`, `status-bar`, `haptics`.

Build Android cần JDK 17–24. JBR của Android Studio hiện là Java 25, Gradle 8.14 báo `Unsupported class file major version 69`; đặt `JAVA_HOME` sang JDK 24 (`C:\Program Files\Java\jdk-24`).

