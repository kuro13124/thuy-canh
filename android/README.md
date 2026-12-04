# Thủy Cảnh và AquaSave cho Android

[ThuyCanh.apk](https://github.com/kuro13124/thuy-canh/releases/download/thuy-canh-v4.0.0/ThuyCanh.apk) là bản **4.0.0** (mã 27) của game bố trí và nuôi cá tự do (gói `vn.thuycanh.aquarium`). Bản này dựng cảnh 3D bằng Unity trên Android 8.0 trở lên với ARM64 và OpenGL ES 3.1. Bạn có thể cài đồng thời với AquaSave. Lần đầu vào phòng cần quyền vị trí gần đúng và mạng để tải thời tiết. Vào nút tùy chọn cạnh **Ví MAX** để xuất hoặc nhập bản lưu Thủy Cảnh. Để đóng gói, chạy `.\unity\build-android.ps1`. [Chi tiết bản dựng Unity](../unity/README.md)

[AquaSave.apk](https://github.com/kuro13124/thuy-canh/releases/download/aquasave-v1.10.0/AquaSave.apk) là bản **1.10.0** (mã phiên bản **11**) cho Android 8.0 trở lên. Game lưu tiến trình trong vùng dữ liệu riêng của ứng dụng. Phần hồ cá 3D dùng WebGL 2 trong Android System WebView. Hãy cập nhật thành phần này nếu điện thoại sử dụng phiên bản cũ.

Nếu đang dùng 1.8.0, cài đè để giữ số dư, cá, cây, đèn và các thiết lập. Khoáng trong nước, gốc cây và cách ly bắt đầu được theo dõi khi lần đầu mở hồ bằng bản 1.9. Vào **Ngắm hồ mẫu 3D → Tình huống nuôi cá** để thử trước bằng hồ mẫu.

Nếu đang dùng 1.7.0, cài đè bản mới để giữ sổ tiết kiệm và các hồ đang nuôi. Chọn **Cửa hàng → Đèn** để xem và thử ba mẫu đèn 3D. Hồ cũ tiếp tục dùng đèn cơ bản đến khi bạn mua đèn khác.

Vào **Nhật ký → Xuất bản lưu** để lưu tệp JSON vào vị trí tự chọn hoặc gửi tệp qua bảng chia sẻ của Android. **Nhập bản lưu** mở trình chọn tệp của hệ thống. Bạn có thể dùng cùng tệp JSON giữa bản trên điện thoại và bản HTML. Hãy xuất bản lưu trước khi xóa dữ liệu hoặc gỡ game.

Nếu đang dùng 1.4.0, cài đè để giữ sổ tiết kiệm cùng đàn cá. Hồ bắt đầu theo dõi khẩu phần, lịch đèn và cá con khi mở bản mới.

Nếu đang dùng 1.3.0, cài bản mới đè lên ứng dụng hiện có. Mỗi bộ lọc có dòng trả, công tắc bơm và trạng thái vật liệu riêng. Mô phỏng nước bắt đầu từ lần đầu mở bản cập nhật. [Sổ tay nuôi cá](../docs/nuoi-ca.md).

Nếu đang dùng 1.2.0, cài bản mới đè lên ứng dụng hiện có. Khi mở bản cập nhật, mỗi hồ bắt đầu mô phỏng chất thải, rêu và săn mồi. Người chơi có thể ghi trên 50.000 đồng trong một ngày.

Nếu đang dùng 1.1.0, cài đè APK để giữ sổ, lịch sử mua và nhận tài sản nước ngọt tương ứng với giá đã trả.

Nếu đang dùng 1.0.0, cài bản mới trực tiếp lên ứng dụng hiện có để giữ dữ liệu cũ trong máy. Khi mở bản cập nhật, game khởi tạo sổ mới với 0 đồng. Việc chuyển các khoản ghi từ bản cũ cần có xác nhận riêng. Mỗi ngày theo giờ Việt Nam chỉ lấy tối đa 50.000 đồng. Các món đã mua và vật phẩm tặng sẵn trong 1.0.0 được bỏ qua. Hồ trống đầu tiên giá 200.000 đồng và cần mua trước cá hoặc thiết bị.

Trong mỗi lần khởi động điện thoại, lần mở AquaSave đầu tiên lấy giờ hệ thống làm mốc. Sau đó game dùng thời gian đã trôi qua để tính ngày, kể cả khi bạn tắt và mở lại ứng dụng. Chỉnh đồng hồ trong khoảng này sẽ giữ nguyên tiến độ đến hạn mức tiếp theo. Khi điện thoại khởi động lại, game lấy mốc mới. Trên thiết bị không cung cấp mã lần khởi động, mốc giờ được giữ trong phiên chạy ứng dụng.

## Dựng lại APK trên Windows

Từ thư mục gốc, chạy các lệnh sau với JDK 17 trở lên, Android SDK Platform 36 và Build Tools 36.0.0. Script đọc `JAVA_HOME` và `ANDROID_HOME`, đồng thời có thể phát hiện bộ Android đi kèm Unity trên máy này.

```powershell
npm run build
./android/build.ps1
```

Script nhúng `mobile/game.html` và toàn bộ mô hình, hình xem trước trong `mobile/fresh/` vào APK. Game hoạt động ngoại tuyến và không yêu cầu quyền Internet hay quyền đọc toàn bộ bộ nhớ. Nút Quay lại đóng hộp thoại, thu nhỏ hồ đang xem hoặc quay về trang trước.

## Chữ ký và các lần cập nhật

APK sử dụng khóa phát hành riêng được tạo trên máy này. Script giữ khóa `release.p12` và mật khẩu được bảo vệ bằng Windows DPAPI trong `%LOCALAPPDATA%/AquaSave/signing`. DPAPI gắn với tài khoản Windows đã dựng ứng dụng.

Để cập nhật và giữ dữ liệu trên điện thoại, dùng lại khóa, giữ mã gói `vn.aquasave.game` và tăng `android:versionCode` trong `AndroidManifest.xml`. Khi chuyển môi trường phát hành, chủ sở hữu cần lưu giữ an toàn khóa và mật khẩu có thể giải mã bằng tài khoản Windows hiện tại. Bản dựng tự kiểm tra chữ ký và căn chỉnh APK trước khi xuất.
