
# Fishash

Fishash là game bố trí hồ cá 4D. Bạn bắt đầu tại X 0, Y 0, Z 0, W 0 với số dư trong game là 5.000.000 ₫. Mua một trong năm hồ ở **Cửa hàng** rồi mở **Kho hồ → Đặt hồ**. Chạm lưới để chọn vị trí ngang, hoặc nhập cả bốn tọa độ và xác nhận.

X, Y, Z tính bằng mét. W là tọa độ lát cắt thứ tư và có thể là số âm hoặc số thập phân. Hai hồ có thể cùng tọa độ X/Y/Z ở hai lát W khác nhau. Các lát gần nhau hiện dưới dạng đường viền. Nút **Tới hồ** trong kho đưa bạn về đúng tọa độ đã lưu. Nhấn biểu tượng dời khi đang chọn một hồ để chỉnh vị trí.

Kéo một ngón để xoay quanh hồ, kể cả nhìn từ dưới đáy. Chụm hoặc tách hai ngón để zoom. Dùng hai ngón để dịch góc nhìn. Trên máy tính, dùng con lăn để zoom và giữ Shift hoặc kéo chuột phải để dịch góc nhìn.

- [Chơi trên web](https://kuro13124.github.io/thuy-canh/fishash/)
- [Tải APK hoặc HTML](https://github.com/kuro13124/thuy-canh/releases/tag/fishash-v1.0.0)

Bản Android dùng WebGL 2 trong WebView và lưu riêng theo gói ứng dụng Fishash. Trang web cũng lưu trên thiết bị. Sau lần tải thành công đầu tiên, bản web đã lưu vào bộ nhớ ngoại tuyến có thể mở khi mất mạng.

## Dựng bản phát hành

Chạy npm ci, rồi node scripts/build-fishash.mjs. Thư mục dist/fishash chứa Fishash.html độc lập và các tệp để triển khai bản web. Chạy .\android\build.ps1 -Fishash để ký APK bằng khóa phát hành hiện có.
