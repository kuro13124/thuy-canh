# Thủy Cảnh cho Android với Unity

Unity URP dựng cảnh 3D khi người chơi vào khu phố, bố trí hồ và mở trình xem 3D. Giao diện cảm ứng, nhật ký mua hàng, kho đồ, chăm hồ và quy tắc mô phỏng dùng chung dữ liệu với bản web. Game gửi hình học, vật liệu và góc nhìn của cảnh đến Unity, vì vậy vị trí khi chạm hoặc kéo vẫn được tính trên cùng cảnh với vật thể đang hiển thị.

APK dùng cùng gói `vn.thuycanh.aquarium`, nguồn lưu `studio.androidplatform.net` và khóa ký phát hành của Thủy Cảnh. Bản Android yêu cầu thiết bị ARM64 với OpenGL ES 3.1. Bản trình duyệt tiếp tục hỗ trợ chơi trực tiếp từ GitHub Pages bằng WebGL.

## Dựng APK

Cài đúng Unity Editor 6000.6.7f1 cùng Android Build Support, SDK, NDK và OpenJDK. Dùng khóa ký Thủy Cảnh đang lưu trên máy phát triển để giữ khả năng cập nhật APK đã cài.

```powershell
.\unity\build-android.ps1
```

Script xuất dự án Unity Android, biên dịch giao diện web và mã kết nối, sau đó ký `ThuyCanh.apk`. Dùng `-ReuseExport` để dựng lại phần giao diện web và mã Java khi dự án Unity đã được xuất. Bản HTML độc lập được tạo bởi `node scripts/build.mjs --studio`.
