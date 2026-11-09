# Quảng cáo theo thao tác và điều hướng

Cập nhật 30/10/2026. Áp dụng trên Android sau khi hoàn tất loading/startup và vào nội dung.

| Điểm hiển thị | Quảng cáo |
| --- | --- |
| Sau mỗi 2 lần bấm nút/mục trong Tarot hoặc Zodiac | Native_video → Native_image → Inter_image → Inter MAX |
| Trở về Home từ màn tính năng | Inter MAX |
| Chọn một tính năng Tarot/Zodiac, gồm thư viện | Inter MAX |

Chuỗi 2 chạm dùng các ID và hai giao diện native toàn màn hình có sẵn từ `profileCompletionAdsConfig`. Native_video được thử trước, sau đó Native_image, Inter_image và cuối cùng Inter MAX (`ce264f1335f42a81`). Tên unit và giao diện video không bảo đảm creative thực tế có video; SDK/mạng quảng cáo quyết định media trả về. QA thay bằng ID mẫu Google theo từng định dạng.

## Đếm và ưu tiên

- Đếm sự kiện click của nút, liên kết và phần tử có `role="button"` trong nội dung Tarot/Zodiac; hỗ trợ cả thao tác bàn phím sinh click. Không đếm cuộn, vuốt, gõ chữ, vùng trống, nút bị vô hiệu hóa, quảng cáo hoặc hộp chi tiết. Không đếm onboarding, profile, loading và Settings.
- Không đếm thao tác chọn/lật bài (`data-ad-tap-ignore`): 9 lá úp của 3 Card Spread, nút lật lá và tab lá trong `CardReadingPanel`, câu hỏi gợi ý và nút chọn kiểu rút. Tránh quảng cáo toàn màn hình bật lên giữa lúc đang chọn bài (cập nhật 09/11/2026).
- Nếu cùng một thao tác đã yêu cầu quảng cáo chọn tính năng, về Home, mở chi tiết, rewarded hoặc inter tại điểm ngắt cũ, không thêm quảng cáo 2 chạm, kể cả yêu cầu đó no-fill ngay. Bắt đầu cặp chạm mới sau một lượt quảng cáo; không xếp hàng những lần bấm trong khi đang tải/hiển thị.
- Đóng chi tiết trở về danh sách, đổi cung/kỳ xem và chuyển tab Tarot/Zodiac không phải một lần chọn tính năng mới. Các nút nội dung trong cùng màn vẫn thuộc bộ đếm 2 chạm.
- Ba vị trí mới không chịu cooldown 60 giây. Thời điểm đóng vẫn cập nhật cooldown cho các inter tại điểm ngắt cũ, như Rút lại. Nút Trở về của `DrawAgainBar` đi qua guard Home, không gọi thêm inter cũ.

## Điều hướng và vòng đời

- Guard áp dụng cho liên kết, nút Trở về, history Back và Back Android, kể cả màn mở trực tiếp cần fallback về Home. Không chèn quảng cáo ở lần điều hướng đầu, khi hoàn tất profile hoặc khi đổi hai tab Home.
- Đóng quảng cáo rồi mới vào tính năng/về Home. Không có inventory, timeout hoặc lỗi bridge vẫn tiếp tục thao tác. Mỗi nguồn có tối đa 2 giây để khởi tạo/tải, tổng chuỗi tối đa 8 giây; thời gian xem quảng cáo tách khỏi ngân sách tải.
- Loading có nút đóng/Back/Escape: hủy yêu cầu đang tải và điều hướng tương ứng. Native đã hiện đóng qua giao diện native toàn màn hình có sẵn. SDK interstitial tự quản lý thời điểm đóng.
- Đổi route hủy native/loading cũ. Đưa app xuống nền hủy native/loading và xóa cặp chạm, không phát lại khi resume. Pause do interstitial SDK không bị hiểu thành lệnh hủy.
- Khóa tương tác màn phía sau loading; banner/native nhỏ tạm ẩn trong lúc renderer toàn màn hình đang được sử dụng. Renderer và các yêu cầu SDK cũ kiểm tra trạng thái bận của nhau.

## Mã nguồn và kiểm chứng

- `app/config.ts`: `interactionAdsConfig`.
- `interactionAdPolicy.ts`: xác định điểm chọn tính năng/về Home.
- `interactionAdvertising.ts`, `InteractionAdHost.vue`: bộ đếm, guard, loading, hủy và vòng đời.
- `adActivity.ts`, `fullscreenAds.ts`, `advertising.ts`: phối hợp yêu cầu để tránh trùng quảng cáo.
- `interactionAdPolicy.test.ts`, `interactionAdvertising.test.ts`: kiểm thử đếm, điều hướng, ưu tiên, no-fill, hủy, Back/history và nền/resume; các test fullscreen/advertising kiểm tra quyền sử dụng renderer.
- Kiểm thử trình duyệt dùng bridge giả lập, không xác nhận fill, video hay impression thực tế. Cần kiểm tra inventory trên thiết bị Android.

Kết quả ngày 30/10/2026: 260 unit test đạt, production build đạt. 18 tình huống trình duyệt đạt, gồm chọn/về Home của 9 tính năng, 5 nhánh waterfall/no-fill, ưu tiên chi tiết ở chạm thứ hai, Back Android khi mở trực tiếp, MAX độc lập native và hủy request treo. Báo cáo: `.verify/interaction-ads-report.json`.

Đã Capacitor sync và `:app:assembleDebug` với JDK 21. APK chạy thử dùng cấu hình production, chữ ký debug: `Ban-gui-sep/Tarot-Zodiac-Pocket-Zone_2026-10-30_production-review.apk`. Đối chiếu 333 asset web trong APK khớp build và đủ native bridge/ID. Metadata/hash ở `.verify/interaction-ads-apk-2026-10-30.json`. Chưa chạy kiểm thử quảng cáo thật trên thiết bị cho ba vị trí mới.
