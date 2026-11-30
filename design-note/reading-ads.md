# Đọc lá bài và quảng cáo trước chi tiết

Cập nhật ngày 03/11/2026. Các chế độ Tarot dùng luồng **lật bài → Đọc lá bài → lời giải**, kèm native nhỏ ở dưới. Riêng **3 Card Spread** chỉ có một nút Read card: bấm một lần hiện lời giải cả ba lá và thông điệp tổng hợp, không có tab Card 1/2/3 hay nút quảng cáo chi tiết riêng bên dưới. Người dùng chạm trực tiếp hình lá để mở chi tiết qua kịch bản quảng cáo hiện có. Native nhỏ dùng chung waterfall video → ảnh dự phòng; rút bộ mới tạo session mới. Các chế độ còn lại giữ trạng thái đọc riêng từng lá. Daily áp dụng cả với ba lá thưởng. Thư viện dùng chung bước quảng cáo trước khi mở chi tiết; màn Hoàng đạo giữ luồng hiện có.

## Native dưới phần đọc

| Thứ tự | Ad unit |
| --- | --- |
| Native_video | `ca-app-pub-8467610367562059/8313347043` |
| Native_image dự phòng | `ca-app-pub-8467610367562059/6065050085` |

- Slot 300×200 dùng native SDK với MediaView, CTA, nhãn quảng cáo và AdChoices. Loại media thực tế phụ thuộc creative do SDK trả về; tên ID không bảo đảm mọi lượt đều có video.
- Một creative được giữ qua các lá trong lượt đọc; không tự refresh hoặc tải lại khi đóng chi tiết. Mỗi nguồn có tối đa 6 giây để khởi tạo/tải và 2 giây gắn view.
- Không có quảng cáo thì thu khung. Màn quá thấp, bàn phím mở hoặc vị trí không vừa viewport thì tạm ẩn. Khi vị trí hợp lệ lại, dùng creative đang giữ.
- **Chỉ hiện ở bước kết quả (09/11/2026).** Ở bước chuẩn bị (chọn chủ đề, nhập câu hỏi, nút Rút bài), lúc chọn 3/9 lá trong 3 Card Spread, lúc animation rút/lật và trước khi lật Card of the Day, native tạm ẩn và banner 50dp hiện lại. Lý do: ô 300×200 (MREC 300×250) chiếm khoảng 25–30% màn hình, lấn phần thẻ bài và nằm sát nút Rút bài. Creative vẫn được tải sẵn từ lúc vào màn.
- Tạm ẩn khi mở quảng cáo toàn màn hình, chi tiết hoặc app ở nền. Không hiển thị chồng banner. Dọn request/view khi rời màn; các màn dùng hàng đợi để cleanup cũ không hủy ad mới.

## Quảng cáo trước chi tiết

Mỗi lần chủ động bấm xem chi tiết tạo một lượt thử, dùng controller và hai giao diện native toàn màn hình của luồng sau Profile:

| Thứ tự | Ad unit |
| --- | --- |
| Native_video | `ca-app-pub-8467610367562059/8313347043` |
| Native_image | `ca-app-pub-8467610367562059/6065050085` |
| Inter_image | `ca-app-pub-8467610367562059/5888907413` |
| Inter MAX dự phòng | `ce264f1335f42a81` |

Nguồn đầu tiên tải được sẽ hiển thị và kết thúc chuỗi. Ngân sách chờ tải tối đa 8 giây, tối đa 2 giây mỗi nguồn; thời gian người dùng xem/đóng quảng cáo tách khỏi thời gian tải. Đóng quảng cáo xong mới mở chi tiết. Tất cả nguồn lỗi, timeout hoặc no fill thì vẫn mở chi tiết, theo lựa chọn của người dùng.

Chặn bấm nhiều lần trong khi đang xử lý. Nút đóng phần đang chuẩn bị và việc đổi route hủy lượt; callback đến muộn không mở quảng cáo/chi tiết trên màn khác. Chi tiết hiện trong modal dùng nội dung đầy đủ, giữ nguyên trải bài phía sau; Yearly giữ sheet lời giải theo ngữ cảnh của màn đó. Đóng chi tiết trở về đúng trạng thái đọc trước đó.

Inter tự chạy sau animation lật bài đã được bỏ ở Yes/No, Love, Money và Yearly. Các vị trí Inter khác như rút lại bài vẫn dùng quy tắc điểm ngắt/cooldown hiện có. Lượt bấm chi tiết là vị trí riêng, không bị cooldown đó bỏ qua; thời điểm đóng vẫn cập nhật cho các vị trí cũ.

## Mã nguồn

- `app/config.ts`: `readingAdsConfig` và chuỗi toàn màn hình dùng chung.
- `CardReadingPanel.vue`, `RevealedCards.vue`: thao tác lật/đọc và lời giải từng lá.
- `ReadingNativeAd.vue`, `readingNative.ts`, `TarotReadingNativePlugin.java`: native nhỏ, giữ creative, bounds và cleanup.
- `cardDetails.ts`, `CardDetailAdHost.vue`, `readingAdState.ts`: chờ quảng cáo rồi mở chi tiết, hủy yêu cầu, phối hợp banner/native.
- Nhãn mới có đủ 11 ngôn ngữ. SDK quản lý media, click và impression; không báo click từ HTML.

## Kiểm chứng

- `npm run verify` đạt: 236 unit test, kiểm tra bản dịch/database và production build. Các thay đổi timing/giao diện tiếp theo đã qua lại 236 test và build.
- 18 tình huống trình duyệt đạt: sáu chế độ, thư viện, Daily thưởng, giữ native khi đổi lá, quảng cáo trước chi tiết, no fill/lỗi, native đang tải, hủy khi chuyển màn, animation thật và bố cục 320×568 tiếng Việt, 393×873 tiếng Đức, 320×480 Hindi. Có kiểm tra nút Đọc lá bài không bị native che trên màn 320×568.
- Trình duyệt dùng bridge/creative giả lập, không gọi inventory thật. Kết quả ở `.verify/reading-ads-report.json`, script `.verify/check-reading-ads.cjs`.
- Production build, Capacitor sync, `:app:assembleDebug` và `:app:assembleDebugAndroidTest` đạt với JDK 21. Đây là biên dịch APK kiểm thử, chưa chạy instrumentation trên điện thoại.
- APK `.verify/Tarot-reading-ads-2026-10-27.apk` dùng cấu hình production với chữ ký debug. Đối chiếu 333 asset web khớp source build, đủ bridge native và các ID đã chốt; MAX MREC vẫn là `34f6c522d7ed927a`. Metadata/hash ở `.verify/reading-ads-apk-2026-10-27.json`.
- Chưa kiểm tra creative, video, impression và fill thực tế của vị trí mới trên điện thoại. Chưa xác minh dashboard của bên cấp ID.
