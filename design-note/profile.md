# Hồ sơ cá nhân

Kịch bản UX quảng cáo mới được mô tả tại [Ads Plan — chỉ hiện khung khi quảng cáo sẵn sàng](ads-plan.md). Phần kỹ thuật và kết quả kiểm tra dưới đây ghi nhận bản Profile đã triển khai trước thay đổi UX đó; kế hoạch mới cần được triển khai và kiểm tra riêng.

Luồng lần đầu: Loading → chọn ngôn ngữ → giới thiệu → Tên → Ngày sinh → Giờ sinh → Giới tính → **Đang thiết lập hồ sơ → một quảng cáo toàn màn hình → Tarot Home**.

Màn `/profile/loading` được bổ sung ngày 27/10/2026, sau khi hồ sơ đã lưu và native Profile đã dọn. Chuỗi đã chốt: **Native_video `…/8313347043` → Native_image `…/6065050085` → Inter_image `…/5888907413` → MAX `ce264f1335f42a81`**. Tải tuần tự, dừng ở nguồn đầu thành công; mỗi lượt hiện một ad. Loading tối thiểu 3 giây, tối đa 12 giây tải với timeout 3 giây/nguồn. Native có màn video/ảnh riêng dùng lại được, đóng ngay qua nút đóng/Back; Inter chờ callback SDK. Không có ad hoặc không hiển thị được thì vào Home. Chi tiết ID/vòng đời tại [Ads Plan](ads-plan.md), API dùng chung tại [Fullscreen Ads](fullscreen-ads.md). Sửa hồ sơ trong Cài đặt không chạy vị trí này; tải lại/mở trực tiếp route loading không phát lại quảng cáo.

- Mỗi bước đều có thể bỏ qua; giờ sinh có lựa chọn “Tôi không biết, bỏ qua”.
- Ngày sinh hợp lệ từ 01/01/1900 đến ngày hiện tại theo thiết bị. Giờ sinh lưu dạng 24 giờ `HH:mm`; giao diện chọn giờ theo thiết bị.
- Back quay về bước trước và giữ dữ liệu đang điền. Bước đầu khi sửa hồ sơ quay về Cài đặt, hủy các thay đổi chưa lưu.
- Hồ sơ được lưu khi kết thúc bước cuối tại `tarot:profile`; trạng thái đã điền/bỏ qua tại `tarot:profile-completed`. Không gửi hồ sơ vào SDK quảng cáo. Nếu localStorage bị chặn, dữ liệu chỉ giữ trong phiên.
- Người dùng đã qua giới thiệu ở bản cũ sẽ thấy luồng hồ sơ một lần. Có thể sửa lại tại Cài đặt → Hồ sơ của bạn.
- Hiện tại hồ sơ chỉ dùng để lưu thông tin cá nhân; chưa thay đổi cách rút bài hoặc nội dung horoscope.
- Có bản dịch giao diện trong cả 11 ngôn ngữ đang phát hành.

Native ad ở cuối mỗi bước trên Android dùng template `profile` 300×200; MediaView 124×124, tiêu đề, icon, nhãn Ad, CTA và AdChoices do SDK quản lý. Video hay ảnh tĩnh tùy creative được trả về.

- Production tái sử dụng waterfall từ loading/giới thiệu: `MREC_Meta` → `MREC_Native` → `MREC_MAX`. Hai nhánh AdMob dùng khung nhỏ 300×200. Khi hai nhánh này không tải được, khung mở lên 300×250 và đo lại vùng trống trước khi tải MAX; nếu không đủ chỗ thì bỏ qua dự phòng. MAX MREC không đảm bảo creative có video.
- QA dùng Google Native Video test ID hiện có. Web không gọi native SDK.
- Bốn bước Profile giữ chung một session quảng cáo, gồm khi Back qua các bước. Chỉ dọn khi kết thúc hoặc rời route. Không ép thời gian xem hay chặn nút tiếp tục để chờ quảng cáo.
- Khi nhập tên, tạm ẩn quảng cáo trong lúc dùng bàn phím và hiện lại khi kết thúc nhập hoặc chuyển bước; không hủy quảng cáo đã tải. Bộ chọn ngày/giờ dùng dialog native trên quảng cáo. Thay đổi viewport tạm thời chỉ ẩn view; đo lại vị trí hợp lệ trước khi hiện lại.
- Không tải được hoặc không đủ chỗ hiển thị thì thu khung. Không hiển thị banner cùng lúc ở `/profile` và `/settings/profile`.

Kiểm tra trên điện thoại với build QA: nhập Unicode; ngày nhuận; giờ 00:00/23:59; chọn/bỏ qua giới tính; Back từng bước; mở bàn phím; xoay màn hình; đưa app vào nền; no fill; quay về Home; sửa và hủy sửa hồ sơ. Kiểm tra MediaView/AdChoices/CTA và video bằng creative test thực tế.

Kiểm tra thiết bị ngày 26/10/2026: hai ID AdMob thật trả `No fill` (3) trên Profile, trong khi MAX MREC tải được ở giới thiệu. Native Video mẫu phát được trong template Profile 300×200 (`hasVideoContent: true`, log `Video playing`); Native Ad Validator báo “No implementation issues found”. Test ID chỉ được dùng trong phiên chẩn đoán, không thay vào cấu hình production.

Sau bản sửa, đã xác nhận trên Xiaomi qua Wi-Fi: hai ID AdMob trả `No fill` → MAX `34f6c522d7ed927a` trả `format: mrec` → `show` thành công ở Profile. Khung đo thực tế 300×250, nằm dưới nút Tiếp theo và trong viewport; creative lần kiểm tra là ảnh tĩnh. Bản production đã được cài cập nhật, giữ dữ liệu hồ sơ. Xác minh bổ sung: 186 unit test, 13 ca UI (gồm MAX dự phòng trên 320×568, 360×640 và 393×873), production build, Capacitor sync và Android debug build đạt.

Lượt kiểm tra tiếp theo cùng ngày ghi nhận ba request MAX thành công, request tiếp theo trả `204: no eligible ads`. Ngoài ra có `updateBounds` vượt chiều cao WebView khi viewport thay đổi. Bản sửa tiếp theo giữ cùng quảng cáo qua bốn bước và giữ native view ở trạng thái ẩn khi bounds tạm thời không hợp lệ, thay vì hủy view. MAX vẫn có thể không có inventory ở lần tải đầu; app không đảm bảo quảng cáo luôn được phục vụ.

Bản giữ session đã qua 191 unit test, 13 ca UI (kiểm tra chỉ một lượt tải qua các bước, Back, nhập tên, viewport thu nhỏ/mở lại và MAX dự phòng), production build và Android debug build; đã cài cập nhật lên điện thoại. Lượt kiểm tra thật sau cập nhật gặp MAX 204 ở lần tải đầu, nên chưa xác minh đầy đủ việc giữ một creative thật qua cả bốn bước trên thiết bị trong lượt này.
