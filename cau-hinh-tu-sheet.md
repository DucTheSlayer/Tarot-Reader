# Cấu hình Tarot từ sheet

Điền giá trị đầy đủ vào cột **Giá trị từ sheet** rồi lưu file này. Giữ nguyên tên các mục để mình đối chiếu và cập nhật app.

- Các giá trị đã điền sẵn được đọc từ ảnh bạn gửi; hãy kiểm tra lại với sheet gốc.
- Copy nguyên nội dung ô, không dùng phần chữ bị cắt trên màn hình và không thay bằng `...`.
- Mục chưa có thông tin thì để trống. Nếu sheet ghi không sử dụng, điền `Không dùng`.
- Với ô chứa link, có thể dán link đầy đủ hoặc đường dẫn đến file đã tải về trong dự án.

## 1. Thông tin ứng dụng Android

| Mục | Giá trị từ sheet |
| --- | --- |
| Link sheet / dòng cấu hình | |
| Tên ứng dụng trong sheet | Tarot Zodiac Pocket Zone |
| Bundle ID / Package Name | com.zl.ob.tarot.zodiac.pocket |
| Game URL | |
| Store | Google Play |
| console |MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxK8D6iVcEN6w1c3LPSnTLe1DHfq6u/JNxK55scgiYD5QJ2lsqk7S901eC0kyaYevSt2vAY2q/uB0w1M4MVMnIYFEvV0pPBwQkoVI1mZf/c5/EBvqT9NYh/BeYzKGwC2qu2mcUQ4nWrCUDdI90yCCOLcYHTCpcy3v+/mTZzpmNE88igQJeOdw61xObdUmWQ+PQ+Y0BUaNmFUp1us3hyTYMrCbddeBRPwPgVeT9yQvlu5T4On1i8Sv7f+653TZw8T/EjTwcvu88fbb4tpbUYILM0V29GJZEin2LSioc1OOOXhmc9LKqVx4KX3MqNDYFuZr1AI/3VRV7rueAlhlTFEU4QIDAQAB |
| Google Json Firebase —  | https://onedrive.live.com/?id=%2Fpersonal%2Fe683262ec9a46881%2FDocuments%2FMicrosoft%20Teams%20Chat%20Files%2Fgoogle%2Dservices%2035%2Ejson&listurl=%2Fpersonal%2Fe683262ec9a46881%2FDocuments&TeamsCID=9a7afb5a%2D61f3%2D495c%2Da188%2D48e2fab6151b&linkOpenTime=1791183076049&migratedtospo=true&parent=%2Fpersonal%2Fe683262ec9a46881%2FDocuments%2FMicrosoft%20Teams%20Chat%20Files&wdCid=&redeem=aHR0cHM6Ly8xZHJ2Lm1zL3UvYy9lNjgzMjYyZWM5YTQ2ODgxL0lRQlQzb2xNcFR6YVNxUE0wMmh3cHpNQ0FkaUJVdF9RYzlXRUN3NVFtYnc2WFhBP1RlYW1zQ0lEPTlhN2FmYjVhLTYxZjMtNDk1Yy1hMTg4LTQ4ZTJmYWI2MTUxYiZsaW5rT3BlblRpbWU9MTc5MTE4MzA3NjA0OQ&ga=1|
| MAX (SDK Key) —  |eQt0q3679KmUyKeNcSzqC01eB-lILmfTnJoufGxpSn__n1NVhHLeMgxZOaICke451El4ZBfuZum9Qw4WxzpW52 |

Ba cột `console`, `Google Json Firebase`, `MAX (SDK Key)` nằm liền nhau trong sheet. Điền tại bảng này; các phần bên dưới dùng lại thông tin đó. Giá trị `console` và SDK Key trong ảnh bị cắt nên cần copy trực tiếp từ ô gốc.

## 2. AppLovin MAX

Các ID dưới đây tương ứng nhóm **ID Tích hợp - Mediation MAX** trong sheet.

| Cột trong sheet | Giá trị từ sheet |
| --- | --- |
| Rewarded Video | d5b8923b3904d789 |
| Interstitial | ce264f1335f42a81 |
| Banner | a9dd9b0347f7faa4 |
| MREC |34f6c522d7ed927a |
| APPOPEN | c198857470c629a6 |

## 3. Google AdMob

Copy từng ô đúng cột trong sheet. Mình sẽ đối chiếu cách sử dụng trước khi đưa vào code; các cột Bidding có thể phục vụ cấu hình mediation.

| Cột trong sheet | Giá trị từ sheet |
| --- | --- |
| Admob ID — App ID, thường có dấu `~` | ca-app-pub-8467610367562059~4715426549|
| Open App Ads | ca-app-pub-8467610367562059/1183375641|
| BN_Bidding01 (Auto refresh) |ca-app-pub-8467610367562059/1817413428	 |
| BN_Bidding (Disabled) |ca-app-pub-8467610367562059/1939510383	 |
| RW_Bidding |ca-app-pub-8467610367562059/5565086741 |
| Inter_Bidding |ca-app-pub-8467610367562059/9828152426 |
| Native_video |ca-app-pub-8467610367562059/8313347043 |
| Native_image | |
| Inter_image | ca-app-pub-8467610367562059/5888907413|

Nếu sheet có thêm cột AdMob khác, thêm nguyên tên cột và giá trị vào bảng trên.

## 4. Firebase

Tải file JSON từ ô **Google Json Firebase**. Có thể lưu file mới ở `imports/tarot-google-services.json` trong dự án để mình kiểm tra trước khi thay cấu hình hiện tại.

Link **Google Json Firebase** điền tại mục 1 phía trên.

| Mục | Giá trị từ sheet |
| --- | --- |
| Đường dẫn file JSON đã tải về | |

Không cần gõ lại các trường Firebase trong JSON; mình sẽ đọc trực tiếp từ file và đối chiếu package Android.

## 5. Các mục bổ sung nếu được yêu cầu

Các mục này được ghi lại để đối chiếu; chỉ tích hợp vào app khi có yêu cầu và SDK tương ứng.

| Cột trong sheet | Giá trị từ sheet |
| --- | --- |
| FB ID | |
| MAX Native — Native Small | |
| MAX Native — Native Medium | |
| MAX Native — Native Manual | |
| AF Key |XM6HPCReBAqLH5uCaQHRDY |

## 6. Ghi chú từ sếp / người quản lý quảng cáo

Điền yêu cầu bổ sung hoặc dán nguyên nội dung cột NOTE tại đây:

