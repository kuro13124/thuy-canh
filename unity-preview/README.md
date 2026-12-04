# Cảnh thử Thủy Cảnh bằng Unity

Cảnh thử dùng Unity 6000.6.7f1 và URP Forward để đánh giá góc nhìn đi bộ từ đường vào tiệm cá. Tiệm có 12 hồ kính trưng bày, sáu mẫu Nachat và vùng bơi riêng cho mỗi hồ. Bản Android mở ngang màn hình. Kéo bên trái để đi, vuốt bên phải để nhìn, bấm **Giới hạn** để đổi giữa 30 và 60 FPS. Chỉ số góc trái được đo khi cảnh chạy.

Bản thử có mã gói `vn.thuycanh.preview` và cài riêng với bản game chính. APK dành cho thiết bị Android ARM64 hỗ trợ OpenGL ES 3.1 trở lên. Cảnh tập trung vào hình ảnh và điều khiển. Mua bán, thiết lập hồ tại nhà và bản lưu thuộc bản game đã phát hành.

## Đóng gói Android

Cài Unity Editor với Android Build Support, SDK, NDK và OpenJDK. Máy cần Python với Pillow để chuyển các texture hiện có sang định dạng Unity nhập được. Từ thư mục gốc của kho mã, chạy lệnh sau trong PowerShell.

```powershell
.\unity-preview\build-android.ps1
```

Script chuẩn bị dự án từ mẫu URP của Unity, chép texture và GLB từ kho mã và tạo APK tại `D:/Temp/ThuyCanh-Unity-Preview/ThuyCanh-Unity-Preview.apk`. Có thể đổi đường dẫn bằng `-Project`, `-Editor` và `-Apk`. Để xem cảnh trong Editor, mở dự án đã chuẩn bị rồi chọn **Thủy Cảnh → Dựng cảnh tiệm cá**.

[Nguồn mẫu cá và giấy phép CC0](../art/thuy-canh/nachat-cc0.md) · [Nguồn texture khu phố](../src/assets/town/SOURCES.md)
