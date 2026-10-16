# Cấu hình Tarot từ sheet

Điền giá trị đầy đủ vào cột **Giá trị từ sheet** rồi lưu file này. Giữ nguyên tên các mục để mình đối chiếu và cập nhật app.

- Các giá trị đã điền sẵn được đọc từ ảnh bạn gửi; hãy kiểm tra lại với sheet gốc.
- Copy nguyên nội dung ô, không dùng phần chữ bị cắt trên màn hình và không thay bằng `...`.
- Chỉ cần điền những ô có dữ liệu trong sheet. Ô đã kiểm tra và đang trống thì ghi `Trống trong sheet`; mục chưa kiểm tra thì để trống. Nếu sheet ghi không sử dụng, điền `Không dùng`.
- Với ô chứa link, có thể dán link đầy đủ hoặc đường dẫn đến file đã tải về trong dự án.
- Mẫu này đối chiếu các cột nhìn thấy trong ảnh; các cột bị ẩn hoặc nằm ngoài ảnh chưa được xác nhận.

## 1. Thông tin ứng dụng Android

| Mục | Giá trị từ sheet |
| --- | --- |
| Link sheet / dòng cấu hình | |
| # | 12 |
| Người tạo | |
| Tên ứng dụng trong sheet | Tarot Zodiac Pocket Zone |
| Game URL | |
| Bundle ID / Package Name | com.zl.ob.tarot.zodiac.pocket |
| Store | Google Play |
| console — copy đầy đủ nội dung ô | MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxK8D6iVcEN6w1c3LPSnTLe1DHfq6u/JNxK55scgiYD5QJ2lsqk7S901eC0kyaYevSt2vAY2q/uB0w1M4MVMnIYFEvV0pPBwQkoVI1mZf/c5/EBvqT9NYh/BeYzKGwC2qu2mcUQ4nWrCUDdI90yCCOLcYHTCpcy3v+/mTZzpmNE88igQJeOdw61xObdUmWQ+PQ+Y0BUaNmFUp1us3hyTYMrCbddeBRPwPgVeT9yQvlu5T4On1i8Sv7f+653TZw8T/EjTwcvu88fbb4tpbUYILM0V29GJZEin2LSioc1OOOXhmc9LKqVx4KX3MqNDYFuZr1AI/3VRV7rueAlhlTFEU4QIDAQAB |
| Google Json Firebase — link đầy đủ | https://onedrive.live.com/?id=%2Fpersonal%2Fe683262ec9a46881%2FDocuments%2FMicrosoft%20Teams%20Chat%20Files%2Fgoogle%2Dservices%2035%2Ejson&listurl=%2Fpersonal%2Fe683262ec9a46881%2FDocuments&TeamsCID=9a7afb5a%2D61f3%2D495c%2Da188%2D48e2fab6151b&linkOpenTime=1791183076049&migratedtospo=true&parent=%2Fpersonal%2Fe683262ec9a46881%2FDocuments%2FMicrosoft%20Teams%20Chat%20Files&wdCid=&redeem=aHR0cHM6Ly8xZHJ2Lm1zL3UvYy9lNjgzMjYyZWM5YTQ2ODgxL0lRQlQzb2xNcFR6YVNxUE0wMmh3cHpNQ0FkaUJVdF9RYzlXRUN3NVFtYnc2WFhBP1RlYW1zQ0lEPTlhN2FmYjVhLTYxZjMtNDk1Yy1hMTg4LTQ4ZTJmYWI2MTUxYiZsaW5rT3BlblRpbWU9MTc5MTE4MzA3NjA0OQ&ga=1 |
| MAX (SDK Key) — copy đầy đủ | eQt0q3679KmUyKeNcSzqC01eB-lILmfTnJoufGxpSn__n1NVhHLeMgxZOaICke451El4ZBfuZum9Qw4WxzpW52 |

Ba cột `console`, `Google Json Firebase`, `MAX (SDK Key)` nằm liền nhau trong sheet. Điền tại bảng này; các phần bên dưới dùng lại thông tin đó. Khóa `console` và MAX SDK Key đã được người dùng gửi đầy đủ.

## 2. AppLovin MAX

Các ID dưới đây tương ứng nhóm **ID Tích hợp - Mediation MAX** trong sheet.

| Cột trong sheet | Giá trị từ sheet |
| --- | --- |
| Rewarded Video | d5b8923b3904d789 |
| Interstitial | ce264f1335f42a81 |
| Banner | a9dd9b0347f7faa4 |
| MREC | 346fc522d7ed927a |
| APPOPEN | c198857470c629a6 |

## 3. Google AdMob

Đã nhận đầy đủ bộ ID Android do người dùng dán từ sheet. Cột **Admob ID** là App ID có dấu `~`; các mục còn lại là Ad Unit ID có dấu `/`.

| Cột trong sheet | Giá trị từ sheet |
| --- | --- |
| Admob ID | ca-app-pub-8467610367562059~4715426549 |
| Open App Ads | ca-app-pub-8467610367562059/1183375641 |
| BN_Bidding01 (Auto refresh) | ca-app-pub-8467610367562059/1817413428 |
| BN_Bidding (Disabled) | ca-app-pub-8467610367562059/1939510383 |
| RW_Bidding | ca-app-pub-8467610367562059/5565086741 |
| Inter_Bidding | ca-app-pub-8467610367562059/9828152426 |
| Native_video | ca-app-pub-8467610367562059/8313347043 |
| Native_image | Trống trong sheet |
| Inter_image | ca-app-pub-8467610367562059/5888907413 |

Ánh xạ vào `keys.admob.android`: **Admob ID → appId**, **Open App Ads → openApp**, **BN_Bidding01 (Auto refresh) → banner**, **RW_Bidding → rewarded**, **Inter_Bidding → interstitial**, **Native_video → native**. App hiện có một trường cho mỗi định dạng; **BN_Bidding (Disabled)** và **Inter_image** được lưu ở bảng trên, chưa có luồng riêng sử dụng. Tên cột Bidding không xác nhận cách tạo ad unit trên dashboard; cần kiểm thử inventory thật sau khi phát hành/thiết lập tài khoản.

Nếu sheet có thêm cột AdMob khác, thêm nguyên tên cột và giá trị vào bảng trên.

App ID đã được đồng bộ vào cả cấu hình SDK và `admobAppId` trong Gradle để tạo Android manifest.

## 4. Firebase

Đã nhận nội dung JSON do người dùng dán từ liên kết Firebase và lưu trực tiếp vào `app/android/app/google-services.json`.

Link **Google Json Firebase** điền tại mục 1 phía trên.

Trong ảnh, đây là chữ **Link** màu xanh ở cột H, giữa **console** và **MAX (SDK Key)**, trên dòng Tarot. Bấm vào chữ Link để mở liên kết, hoặc sao chép địa chỉ liên kết rồi dán vào mục 1. Cần địa chỉ đích của liên kết, không chỉ chữ `Link`.

| Mục | Giá trị từ sheet |
| --- | --- |
| Đường dẫn file JSON đã lưu | app/android/app/google-services.json |
| Firebase project ID | tarot-zodiac-pocket-zone |
| Firebase project number / Messaging sender ID | 659896885597 |
| Firebase Android App ID | 1:659896885597:android:a5b333a28e08d728e648b4 |
| Package trong JSON | com.zl.ob.tarot.zodiac.pocket |

Không cần gõ lại các trường Firebase trong JSON; mình sẽ đọc trực tiếp từ file và đối chiếu package Android.

## 5. FB ID, MAX Native và AF Key

Copy các mục này từ sheet để đối chiếu; cách tích hợp sẽ được kiểm tra theo SDK và yêu cầu của app. Cột **FB ID** nằm ngay sau **APPOPEN**; nhóm **MAX Native** và **AF Key** nằm ở phần bên phải sheet.

| Cột trong sheet | Giá trị từ sheet |
| --- | --- |
| FB ID | |
| MAX Native — Native Small | |
| MAX Native — Native Medium | |
| MAX Native — Native Manual | |
| AF Key | XM6HPCReBAqLH5uCaQHRDY |

Theo ảnh mới nhất, **Native Small**, **Native Medium**, **Native Manual** đều trống. **AF Key** đã được người dùng gửi đầy đủ.

## 6. Ngày tạo và NOTE

| Cột trong sheet | Giá trị từ sheet |
| --- | --- |
| Ngày tạo | |
| NOTE | |

Theo ảnh mới nhất, cả **Ngày tạo** và **NOTE** đều trống.

## 7. Yêu cầu bổ sung từ sếp / người quản lý quảng cáo

Điền yêu cầu bổ sung tại đây:

## 8. Trạng thái cập nhật vào app

- Đã thay tên app thành `Tarot Zodiac Pocket Zone` trong cấu hình, tiêu đề web, màn hình tải và tên hiển thị Android.
- Đã thay 5 MAX Ad Unit ID Android tại `app/config.ts` theo mục 2.
- MAX SDK Key đã được xác nhận từ giá trị đầy đủ người dùng gửi, trùng khớp SDK Key đang cấu hình trong app.
- Đã cập nhật bộ AdMob Android đầy đủ theo bảng mục 3, đồng bộ App ID vào Gradle. Các ID trong `keys.admob.ios` chưa được chuyển vì sheet đang cung cấp bộ Android.
- Đã cấu hình AF Key tại `keys.appsflyer`, thêm plugin AppsFlyer làm dependency trực tiếp để Capacitor nhận diện và khởi tạo qua `ALF.Analytics` trên Android production. QA không tự khởi tạo AppsFlyer.
- Khóa `console` đã lưu đầy đủ ở mục 1 và xác nhận là RSA public key 2048 bit hợp lệ. App chưa có luồng kiểm tra giấy phép/mua hàng sử dụng khóa này.
- Đã nhận nội dung Firebase JSON người dùng dán từ link OneDrive; cập nhật `google-services.json` và `keys.firebase` trong `app/config.ts` sang project `tarot-zodiac-pocket-zone`.
- Đã đổi package Android sang `com.zl.ob.tarot.zodiac.pocket`, đồng bộ Capacitor, Gradle namespace/applicationId, Java activity/plugin/test, resource và cấu hình Run của Android Studio.
- Các ô trống trong sheet và các giá trị bị cắt trong ảnh chưa được đưa vào cấu hình app.
- Chế độ QA vẫn dùng ID test khi chủ động build bằng `npm run build:qa`. Android hiện đã chuyển sang bundle production bằng `npm run android:sync`: `settings.dev = false`, `environment = production`, dùng các ID trong sheet và bật khởi tạo AppsFlyer.
- Đã kiểm tra thành công sau khi cập nhật AdMob và AppsFlyer: `npm run build`, `npm run build:qa`, `npx --no-install cap sync android`, Gradle `:app:assembleDebug` và `:app:assembleDebugAndroidTest` bằng JDK 21. Capacitor nhận diện đủ 3 plugin, gồm AppsFlyer.
- APK hiện tại ở `app/android/app/build/outputs/apk/debug/app-debug.apk` là APK ký debug chứa bundle production. Đã build thành công bằng Gradle `:app:assembleDebug`, kiểm tra trực tiếp trong APK rằng QA tắt và bộ ID trong sheet đã được đóng gói. Android Studio có thể Run lại cấu hình `Serein Tarot` để cài bản này.
- Đã sửa banner: app tự chọn AdMob/MAX bằng ID thật, bỏ đường gọi banner controller của SDK có fallback demo. Banner được preload ẩn song song database, không chờ MAX nếu AdMob đã sẵn sàng, cache qua đổi màn và khôi phục sau rewarded/interstitial. Khi cả hai provider lỗi thì vị trí banner được ẩn.
- Đã sửa viền focus chọn ngôn ngữ ở onboarding: vẽ vòng focus bên trong thẻ, thêm khoảng đệm vùng cuộn và bỏ dịch chuyển thẻ đang chọn. Đã kiểm tra ảnh và thao tác đổi ngôn ngữ tại 360×640, 393×873 và 430×932.
- Kiểm tra sau sửa ngày 16/10/2026: 115 unit test qua (15 ca hồi quy banner); production build, Capacitor sync, APK debug và APK instrumentation đều build thành công. APK hiện tại tiếp tục chứa bundle production và đã cài đè trên điện thoại Redmi, giữ dữ liệu app.
- Đã chạy thành công instrumentation test `preloadedBannerIsHiddenAndShowReusesItsNativeView` trên Redmi: banner mẫu nhận quảng cáo, preload ẩn và hiển thị lại cùng native view. Test dùng ID mẫu riêng, không đổi ID trong bản production.
- Logcat trên thiết bị xác nhận banner thật đang gọi AdMob `ca-app-pub-8467610367562059/1817413428` và MAX `a9dd9b0347f7faa4`. AdMob trả `No fill` (3); MAX trả `MAX returned no eligible ads from any mediated networks for this app/device` (204). Vì đã bỏ fallback demo nên khi cả hai không có quảng cáo, banner sẽ không hiện.
- Đã bổ sung tự thử tải lại sau 30, 60 rồi tối đa 120 giây giữa các lượt thất bại; dừng khi app vào nền/route không cần banner và thử lại khi trở về. Không lặp ngay lượt preload vừa thất bại. Retry chỉ gọi ID đã cấu hình.
- Cần chủ tài khoản quảng cáo kiểm tra banner MAX đang hoạt động cho đúng package, waterfall/mapping AdMob và tình trạng phân phối. Tên cột Bidding chưa đủ để kết luận ad unit AdMob thuộc loại nào; cần đối chiếu dashboard. Chưa xác nhận quảng cáo thật đã có fill hay sự kiện trên dashboard AppsFlyer.
