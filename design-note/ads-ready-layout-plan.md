> Chi tiết kỹ thuật của cơ chế chỉ hiện khung khi quảng cáo sẵn sàng. Kịch bản hiện hành và tiến độ triển khai nằm tại [Ads Plan](ads-plan.md). Các bảng “hiện tại” bên dưới mô tả thời điểm lập kế hoạch, không phải trạng thái code mới nhất.

# Kế hoạch quảng cáo — chỉ hiện khung khi quảng cáo sẵn sàng

Cập nhật: **26/10/2026**, theo giờ Việt Nam. App Android: `com.zl.ob.tarot.zodiac.pocket`.

**Trạng thái: đang triển khai và xác minh.** Code hiện đã có cơ chế tải ẩn cho ngôn ngữ/giới thiệu/Profile; ngày 27/10/2026 bổ sung loading không chừa khung và ưu tiên đi tiếp khi dữ liệu sẵn sàng trước quảng cáo. Xem kết quả kiểm tra thực tế tại [Ads Plan](ads-plan.md). ID, kết quả kiểm tra và kịch bản cũ được lưu tại [Lịch sử Ads Plan](ads-history.md).

## 1. Mục tiêu và hiện trạng

Người dùng vào màn là dùng được nội dung ngay. Quảng cáo tải ẩn, chỉ xuất hiện khi đã có creative và có vị trí hiển thị phù hợp. Không có quảng cáo thì giao diện vẫn hoàn chỉnh, không để lại một ô rỗng.

| Nội dung | App hiện tại | Kịch bản mới |
| --- | --- | --- |
| Native ở ngôn ngữ, giới thiệu, Profile | Chừa khung từ trạng thái `loading`, có placeholder | Đang tải không chiếm diện tích, không vẽ khung hoặc placeholder |
| MAX dự phòng trong Profile | Mở khung từ 300×200 lên 300×250 trước khi MAX tải xong | Chỉ mở đúng khung 300×250 sau khi MAX tải thành công |
| Tất cả nguồn không có quảng cáo | Thu khung sau khi thử xong các nguồn | Giữ nguyên giao diện đầy đủ trong cả quá trình tải và sau lỗi |
| Chuyển bốn bước Profile | Đã giữ chung một session quảng cáo | Giữ cách này; quảng cáo có sẵn tiếp tục dùng qua các bước và Back |
| Bàn phím hoặc viewport thay đổi | Đã có tạm ẩn và đo lại vị trí | Khi tạm ẩn cũng thu diện tích khung; giữ creative đã tải để hiện lại đúng lúc |
| Banner nội dung | Host đã phụ thuộc `bannerVisible` | Kiểm tra cờ này chỉ bật khi SDK đã tải và hiển thị được, không dùng trạng thái đang yêu cầu hiển thị |

Đây là cải thiện trải nghiệm khi tải và hiển thị. Nó không làm tăng nguồn quảng cáo của AdMob/MAX và không bảo đảm mọi lượt mở màn đều có quảng cáo.

## 2. Quy tắc chung

1. Tách **tải quảng cáo**, **sẵn sàng hiển thị** và **đang hiển thị** thành các trạng thái riêng.
2. Chỉ bắt đầu dành diện tích trên màn khi đã tải thành công, biết định dạng/kích thước và đạt điều kiện hiển thị ở mục 4.
3. Trong lúc tải, cả border, nền khung, skeleton, khoảng đệm và chiều cao dành cho ads đều bằng không trên giao diện người dùng.
4. Không chặn nhập liệu, nút Tiếp theo, Back, vuốt hoặc nút bỏ qua để chờ quảng cáo.
5. Không mở khung muộn khi người dùng đang gõ, đang chạm nút hoặc đang chuyển bước. Giữ quảng cáo ở trạng thái sẵn sàng để dùng tại thời điểm thích hợp tiếp theo.
6. Một quảng cáo đã tải có thể dùng xuyên một luồng liên tục theo giới hạn của SDK. Không hủy và tải lại theo mỗi bước Profile hoặc mỗi slide giới thiệu.
7. Chỉ một session sở hữu native bridge hiện tại tại một thời điểm. Chờ session cũ dọn xong trước khi màn tiếp theo dùng bridge; không preload đè quảng cáo đang hiển thị.
8. Callback đến sau khi rời luồng phải được bỏ qua và giải phóng. Không tự hiện quảng cáo tải muộn trên Home hoặc một màn khác.
9. Native có thể là video hoặc ảnh; MAX MREC có thể là ảnh, video hoặc creative khác do mạng cung cấp. Không gọi mọi quảng cáo trong khung này là “video”.
10. Creative, click, impression, CTA, nhãn Ad và AdChoices do native SDK quản lý; không báo impression từ việc mở khung HTML.

AdMob cho phép app nhận quảng cáo đã tải rồi chọn thời điểm hiển thị; `NativeAdView` quản lý các asset và tương tác đã đăng ký. Xem [hướng dẫn hiển thị native của Google](https://developers.google.com/admob/android/native/advanced). Với MAX, dùng callback tải thành công để xác định sẵn sàng và giữ số lượng `MaxAdView` cần thiết ở mức nhỏ; xem [hướng dẫn Banner/MREC của AppLovin](https://support.applovin.com/en/max/android/ad-formats/banner-and-mrec-ads).

## 3. Trạng thái giao diện

| Trạng thái | Người dùng thấy | Native view / request |
| --- | --- | --- |
| `idle` | Nội dung đầy đủ, không có vùng ads | Chưa yêu cầu tải |
| `loading` | Nội dung đầy đủ, không có vùng ads | Tải ẩn; nếu provider cần gắn view để tải thì view vẫn không hiển thị |
| `ready` | Nội dung đầy đủ, chưa mở khung | Có creative và metadata, chờ thời điểm/vị trí phù hợp |
| `attaching` | Bắt đầu bố trí đúng diện tích cho creative đã có | Đo khung và yêu cầu SDK vẽ; chưa trang trí khung như một quảng cáo đã hiện |
| `visible` | Creative trong khung hoàn chỉnh | View đã tham gia lượt vẽ; theo dõi callback SDK |
| `suspended` | Nội dung dùng lại diện tích; không có ô rỗng | Giữ creative nhưng ẩn view do bàn phím, nền app hoặc thiếu chỗ |
| `unavailable` | Nội dung đầy đủ, không báo lỗi quảng cáo | Mọi nguồn đã lỗi/no fill; không giữ khung |
| `disposed` | Không có vùng ads của session cũ | Hủy request, timer, observer và native view |

```mermaid
flowchart TD
    A[Đọc nội dung và dùng app] --> B[Tải quảng cáo ẩn]
    B -->|Không có quảng cáo| C[Giữ giao diện đầy đủ]
    B -->|Tải thành công| D[Giữ creative sẵn sàng]
    D --> E{Màn còn mở, đủ chỗ và người dùng không thao tác?}
    E -->|Chưa| D
    E -->|Có| F[Bố trí khung đúng định dạng và gắn native view]
    F -->|Vẽ thành công| G[Hiện quảng cáo]
    F -->|Không gắn được| C
    G -->|Mở bàn phím hoặc tạm thiếu chỗ| H[Ẩn view và thu khung, giữ creative]
    H --> D
    D -->|Rời luồng| I[Giải phóng session]
    G -->|Rời luồng| I
```

Mục tiêu là loại bỏ khung rỗng trong thời gian chờ mạng. Việc đo khung và vẽ native vẫn cần lượt layout; không cam kết khoảng trống bằng không ở từng pixel giữa hai lượt vẽ. Bước `attaching` tối đa 2 giây; nếu không thành công thì thu khung ngay, ghi log và giữ/giải phóng creative tùy loại lỗi.

## 4. Điều kiện mở khung và giữ bố cục

Chỉ chuyển `ready → attaching` khi đồng thời thỏa mãn:

- Đúng route và đúng session; app đang foreground, màn hình được mở khóa.
- Có creative đã tải thành công và metadata xác định `native` hoặc `mrec`.
- Không có bàn phím, dialog nhập ngày/giờ hoặc quảng cáo toàn màn hình đang che nội dung.
- Người dùng không giữ ngón tay trên màn và không còn thao tác nhập/chuyển bước trong khoảng **300 ms**. Đây là mốc UX đề xuất, không phải quy định của SDK.
- Dự tính khung sau khi mở vẫn vừa viewport thực tế, safe area và phần nội dung cần thiết; sau đó đo lại tọa độ thật trước khi gọi SDK.

| Vị trí | Kích thước khung khi có quảng cáo |
| --- | --- |
| Native ở ngôn ngữ / giới thiệu / loading | 300×250 |
| Native AdMob ở Profile | 300×200; giữ MediaView và các asset đầy đủ theo template đã kiểm tra |
| MAX MREC, gồm Profile | 300×250; không ép vào khung 300×200 |
| Banner | Chiều cao SDK báo về, có khoảng cách với điều hướng/nội dung |

Các kích thước trên là kích thước thiết kế; triển khai phải quy đổi CSS pixel và Android dp bằng viewport thực tế. Không dùng chiều cao cache trước khi bàn phím hoặc system bar thay đổi.

Nút Tiếp theo/Back phải luôn nhìn thấy và bấm được. Vùng nội dung phía trên native cần tối thiểu 220 CSS px theo thiết kế hiện tại; các trường dài được cuộn bên trong form. Nếu không đáp ứng được sau khi thêm ads thì giữ trạng thái không có khung.

Không chạy animation chiều cao trong lúc native view đang gắn: điều này dễ làm tọa độ HTML và Android lệch nhau. Bố trí khung tại một lần cập nhật layout khi người dùng đang rảnh, đo lại, rồi mới hiện native. Nếu người dùng bắt đầu thao tác trong quá trình đó, hủy việc mở khung và trả diện tích cho nội dung.

Khi đang nhập liệu, giữ creative ở trạng thái ẩn. Đóng bàn phím hoặc trở về foreground không đồng nghĩa hiện ngay: phải kiểm tra lại toàn bộ điều kiện. Hết thời gian cache hợp lệ theo SDK thì giải phóng; không tái sử dụng một quảng cáo hết hạn.

## 5. Nguồn quảng cáo và thời gian tải

Giữ nguyên cấu hình production trong `app/config.ts`:

| Thứ tự | Tên | Provider | Ad Unit ID |
| --- | --- | --- | --- |
| 1 | MREC_Meta | AdMob mediation | `ca-app-pub-8467610367562059/6983290797` |
| 2 | MREC_Native | AdMob native | `ca-app-pub-8467610367562059/5438364124` |
| 3 | MREC_MAX | AppLovin MAX MREC | `34f6c522d7ed927a` |

- Gọi tuần tự, một request tại một thời điểm. Một nguồn tải thành công thì dừng waterfall, kể cả chưa đủ điều kiện mở khung.
- Không mở rộng khung trong thời gian đổi từ AdMob sang MAX. Chỉ chọn kích thước sau khi nhận kết quả thành công.
- Ngôn ngữ, giới thiệu, Profile: giữ ngân sách Native 8 giây/ID và MAX 12 giây. Đây là tải nền; tổng thời gian này không phải thời gian bắt người dùng chờ.
- Loading: giữ giới hạn mỗi lượt 4 giây, nhưng bỏ vị trí loading nếu dữ liệu đã sẵn sàng trước khi có quảng cáo; không chờ waterfall chạy hết mới cho qua màn.
- Phân biệt timeout, no fill và lỗi layout. No fill AdMob 3 / MAX 204 được ghi nhận như không có inventory trong lượt đó, không hiển thị lỗi cho người dùng.
- Bản QA dùng ID test đúng định dạng; production không thay bằng ID mẫu khi các ID thật thất bại.
- Bản đầu của kế hoạch không tự retry waterfall khi hết nguồn trong một luồng. Không retry theo mỗi bước hoặc mỗi lần resize. Một lần vào luồng mới được thử lại; retry nền có backoff là hạng mục tối ưu riêng sau khi có số liệu thực tế.

Thông tin lỗi kỹ thuật và response của adapter được ghi trong log theo [hướng dẫn chẩn đoán lỗi tải của Google](https://developers.google.com/admob/android/ad-load-errors), không đưa tên provider hoặc mã lỗi vào màn Profile.

## 6. Kịch bản theo từng vị trí

### 6.1. Loading khi mở app

1. Hiện logo, tiến trình và nội dung loading đầy đủ; không có lỗ trống cho ads.
2. Tải dữ liệu và tải quảng cáo ẩn song song.
3. Quảng cáo sẵn sàng khi loading còn hoạt động: kiểm tra vị trí, bố trí 300×250 rồi gắn native view.
4. Giữ mốc hiện tại **5 giây sau lượt vẽ đầu tiên** nếu quảng cáo đã hiện. Đây là mốc sản phẩm đã có, không phải yêu cầu người dùng xem hết video.
5. Nếu dữ liệu sẵn sàng trong lúc quảng cáo chưa được cam kết hiển thị, bỏ lượt native loading và dọn request; không chờ hết 3 nguồn để vào app. Nếu creative đã hiện thì hoàn tất khoảng giữ ở bước 4, trừ khi app vào nền hoặc gặp lỗi.
6. Dọn native xong mới thử Inter startup đã cache. Callback loading đến muộn không được hiện ở màn tiếp theo.

**Thay đổi so với hiện tại:** tách điều kiện dữ liệu sẵn sàng khỏi việc waterfall đã chạy xong. Khi dữ liệu và quảng cáo cùng sẵn sàng trong một thời điểm, chỉ cho hiển thị nếu luồng chưa cam kết rời loading; việc rời loading được ưu tiên khi chưa có creative đang hiện.

### 6.2. Interstitial ngay sau loading

- Giữ ID MAX `ce264f1335f42a81`, preload trong lúc khởi động.
- Sau khi loading đã dọn native: thử đúng một lần; chỉ hiện nếu SDK đã sẵn sàng và app đang foreground.
- Chưa sẵn sàng, no fill hoặc lỗi show: vào route phù hợp ngay, không chờ bổ sung và không tự bật bù trên Home/Profile.
- Đóng Inter rồi mới mount nội dung và native của màn tiếp theo. Cooldown Inter hiện có vẫn là 60 giây. App Open tiếp tục không chạy ở startup.

### 6.3. Chọn ngôn ngữ

- Mở màn với danh sách ngôn ngữ đầy đủ chiều cao; tải native ẩn.
- Khi creative sẵn sàng và người dùng không đang chạm/chọn ngôn ngữ, mới bố trí khung 300×250 bên dưới.
- Thay đổi ngôn ngữ không tải lại quảng cáo. Không có quảng cáo thì danh sách giữ toàn bộ chiều cao.
- Bấm tiếp tục được ngay; dọn session cũ trước khi phần giới thiệu dùng chung bridge.

### 6.4. Ba slide giới thiệu

- Tải ẩn khi vào phần giới thiệu, một session dùng xuyên cả ba slide.
- Chưa có creative thì ảnh và nội dung giới thiệu dùng chiều cao đầy đủ. Có creative thì chuyển sang bố cục có ads tại lúc carousel dừng và người dùng không đang vuốt/chạm.
- Lỗi hoặc thiếu chỗ: giữ bố cục không có ads. Đổi slide không khởi động lại waterfall.
- Hoàn tất hoặc Back về chọn ngôn ngữ thì dọn session; không chuyển một creative của template giới thiệu sang Profile qua bridge đang bận.

### 6.5. Bốn bước Profile

| Tình huống | Hành vi mới |
| --- | --- |
| Vào bước Tên, đang tải | Form đầy đủ, không skeleton hay khoảng trống ads |
| Native tải thành công, người dùng đang rảnh | Bố trí 300×200, đo lại và hiện native |
| Hai Native miss, MAX đang tải | Form giữ nguyên; chưa mở khung 300×250 |
| MAX tải thành công | Khi đủ điều kiện, mở đúng 300×250 và hiện creative |
| Creative đến khi đang gõ tên hoặc mở bộ chọn ngày/giờ | Giữ `ready`; chờ kết thúc nhập/đóng dialog hoặc bước tiếp theo |
| Đã có quảng cáo, chuyển Tên → Ngày sinh → Giờ sinh → Giới tính | Giữ cùng creative; không hủy view hay tải mới theo bước |
| Mở bàn phím hoặc bộ chọn ngày/giờ | Ẩn native và thu khung; giữ creative. Chỉ hiện lại khi vùng hiển thị ổn định |
| MAX 204 / mọi nguồn lỗi | Cả luồng vẫn hoạt động bình thường, không khung rỗng và không chờ quảng cáo để tiếp tục |
| Bounds tạm thời không hợp lệ | Ẩn view, thu khung, đo lại khi layout ổn định; không hủy creative chỉ vì resize |
| Hoàn tất hoặc rời Profile | Dọn request, creative và listener; giữ nguyên quy tắc lưu hồ sơ |

Áp dụng cả `/profile` và `/settings/profile`. Không đồng thời hiển thị banner ở hai route này. Không dùng thông tin tên/ngày sinh/giới tính do người dùng nhập để tạo request quảng cáo trong thay đổi này.

### 6.6. Banner ở các màn nội dung

- Preload ẩn theo cấu hình đang có; lúc mới vào nội dung chưa chừa một thanh trống ở đáy.
- Chỉ dành chiều cao khi banner đã sẵn sàng và route cho phép hiển thị. Mạng lỗi/no fill thì không có host trống.
- Giữ một banner view qua các route hợp lệ. Khi quảng cáo toàn màn hình che app, giữ view ẩn và kiểm tra lại trước khi hiện.
- Giữ cơ chế retry hiện có của banner với backoff 30/60/120 giây, tạm dừng khi vào nền hoặc route không hiển thị banner; không dùng vòng retry này cho native Profile.

### 6.7. Interstitial trong các lượt đọc

- Giữ vị trí chuyển tiếp tự nhiên và cooldown hiện có; preload không làm thay đổi bố cục trang.
- Chỉ show khi sẵn sàng đúng thời điểm chuyển tiếp. Không tải được thì hành động Rút lại/Trở về vẫn tiếp tục.

### 6.8. Rewarded

- Giữ hành động xem thưởng do người dùng chủ động chọn và quy tắc thưởng hiện có.
- Khi chưa sẵn sàng, nút có trạng thái rõ ràng, không mở một vùng video rỗng hoặc bắt đầu tính thưởng.
- Chỉ cấp thưởng theo callback nhận thưởng của SDK. Đóng sớm hoặc lỗi tải/show không cấp thưởng.

## 7. Tải thành công nhưng chưa hiện được

- `ready` không đồng nghĩa `visible`. Metadata tải thành công chưa chứng minh view đã vẽ, và view đã vẽ chưa chứng minh video đã phát.
- Nếu callback đến lúc đang nhập: giữ creative theo giới hạn SDK, không dọn chỉ vì chưa hiện ngay.
- Nếu khung có thể sửa được sau resize: giữ creative ẩn, chờ viewport ổn định rồi thử đo/gắn lại; số lần đo lại phải giới hạn, không lặp vô hạn.
- Nếu hết ngân sách gắn view 2 giây: thu khung; không để một thẻ trắng/tím chiếm 200–250px. Lỗi không thể phục hồi thì giải phóng.
- Không đợi video phát frame đầu tiên mới tính quảng cáo native hợp lệ; creative ảnh cũng là kết quả hợp lệ. Theo dõi trạng thái video riêng khi có video.
- Cần một thao tác cam kết layout/show có thể hủy theo session: nếu người dùng rời màn ở giữa, thao tác đó không được mở khung lại.

## 8. Kế hoạch triển khai kỹ thuật

| Bước | Công việc | Nơi dự kiến thay đổi | Hoàn tất khi |
| --- | --- | --- | --- |
| 1 | Tách load khỏi show, thêm `ready` và metadata kích thước; load không cần một HTML slot đang mở | `onboardingNativeAd.ts`, `nativeAdView.ts`, `TarotLoadingAdPlugin.java` | Có thể tải xong khi host đang không chiếm diện tích |
| 2 | Tách trạng thái có creative, chừa khung và native đang hiện; bỏ placeholder production | `OnboardingNativeAd.vue` | `loading`/`unavailable` không có height, border, padding hoặc nền ads |
| 3 | Áp dụng vào Profile, chờ nhập liệu/gesture kết thúc; giữ cùng creative qua bốn bước | `ProfileView.vue` | Không mở khung lúc gõ hoặc nhấn Tiếp theo; không request mới theo bước |
| 4 | Áp dụng vào ngôn ngữ và giới thiệu | `WelcomeView.vue` | Chỉ dùng bố cục thu gọn khi thực sự mở khung có creative |
| 5 | Tách vùng đo loading khỏi bố cục người dùng; dữ liệu sẵn sàng thì không chờ ads chưa có | `LoadingAdHost.vue`, `loadingAdvertising.ts`, `App.vue` | Không còn ô loading rỗng hoặc chờ hết waterfall mới cho qua |
| 6 | Rà soát readiness banner và các luồng fullscreen | `AdBannerHost.vue`, `advertising.ts`, `startupInterstitial.ts` | Không vùng trống; không bật fullscreen muộn |
| 7 | Xác minh bằng test ID, rồi đọc log với ID thật | Unit test, kiểm tra trình duyệt, APK Android | Đạt các tiêu chí mục 9 |

Không thể chỉ đổi `v-if="loading || shown"` thành `v-if="shown"`: luồng hiện tại cần đo host trước khi gọi load/show, trong khi `shown` chỉ có sau show. Phải tách việc tải khỏi việc đo/gắn khung để tránh vòng phụ thuộc khiến quảng cáo không bao giờ bắt đầu.

Native view staging phải ẩn hoặc chưa hiển thị. Không đặt creative đang visible ra ngoài màn hay dùng opacity 0 để giả lập việc tải ẩn. MAX MREC cần giữ đúng kích thước khi gắn thật. Không sửa source SDK công ty trong `node_modules`.

## 9. Tiêu chí nghiệm thu

| Ca kiểm tra | Kết quả cần đạt |
| --- | --- |
| Mạng chậm 8–12 giây | Nội dung đầy đủ trong thời gian chờ, không khung rỗng; các nút vẫn dùng được |
| AdMob 3 và MAX 204 | Không vùng ads từ đầu đến cuối, không thông báo lỗi quảng cáo trên form |
| Native thành công | Chỉ sau ready mới bố trí đúng khung; asset và AdChoices nằm trọn trong native view |
| Hai Native lỗi, MAX thành công | Không xuất hiện khung 200px rồi khung 250px trong lúc chờ; khi show dùng đúng 300×250 |
| Creative đến lúc đang nhập / chọn ngày giờ | Không đổi bố cục dưới ngón tay; chỉ hiện khi kết thúc tương tác và đủ chỗ |
| Một lần tải thành công, đi cả bốn bước và Back | Cùng session và creative; số request không tăng theo bước |
| Thu/mở viewport, bàn phím, xoay màn | Không hủy creative do một khung tạm sai; không còn khoảng trống khi ads tạm ẩn |
| Rời màn trước khi load/show hoàn tất | Không hiện khung hoặc creative trên màn mới; không callback cũ hủy session mới |
| Load thành công nhưng show lỗi | Thu khung trong ngân sách 2 giây; log phân biệt lỗi load và lỗi show |
| Loading: dữ liệu sẵn sàng trước quảng cáo | Dọn lượt native chưa hiện và đi tiếp, không chờ hết waterfall |
| Startup Inter chưa sẵn sàng | Đi tiếp ngay, không phát bù trên màn nội dung |
| Banner lỗi / route loại trừ | Không thanh trống và không che nút điều hướng |

Kiểm tra ít nhất 320×568, 360×640, 393×873, cỡ chữ lớn và ngôn ngữ dài. Tạo ảnh QA ở các mốc đang tải, ready nhưng đang gõ, đã hiện và no fill. Dùng test ID để kiểm tra renderer; đọc thêm log ID thật để xác nhận inventory. Không dùng kết quả test ID để khẳng định các ID production đã có quảng cáo.

Log tối thiểu: placement, session, provider, định dạng, trạng thái, thời gian tải/gắn, mã lỗi và lý do hoãn hiện. Không ghi dữ liệu hồ sơ người dùng. Khi kiểm tra native video, lưu riêng `hasVideoContent` và callback phát; không suy ra video đang chạy chỉ từ `onAdLoaded`.
