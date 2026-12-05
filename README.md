# Thủy Cảnh

[Fishash](./docs/fishash.md) là nhánh game bố trí hồ cá trong không gian 4D.
Thủy Cảnh là game nuôi cá nước ngọt trên điện thoại. Nhà số 12 có sân vườn, mái hiên và phòng đặt hồ. Tiệm cá nằm bên kia đường. Ví của phòng luôn đầy ở mức 999.999.999.999 ₫. Tiến trình được lưu riêng với AquaSave.

**Bản Android 4.0.** Unity dựng cảnh khu phố, tiệm cá, phòng bố trí và các khung xem 3D. Bạn có thể cài đè lên Thủy Cảnh 3.2.2 để tiếp tục dùng hồ, đàn cá và kho đồ hiện có. [Cách dựng APK Unity](./unity/README.md)

**Bản 4.0.1.** Góc nhìn cập nhật độc lập khi di chuyển và xoay cá. Game giảm số lượt vẽ vật thể tĩnh, chọn độ phân giải 3D theo tốc độ máy và hỗ trợ lên tới 60 FPS trên Android.

**Đi mua cá.** Chọn **Vào khu phố 3D**, đi qua cổng sân, băng qua vạch kẻ đường rồi vào tiệm. Bộ lọc nằm gần cửa bên trái, cây thủy sinh sát tường trái và ba dãy hồ cá nằm ở giữa và bên phải. Mỗi loại cá có một hồ trưng bày riêng với bảng tên và giá. Thức ăn, cát và vật liệu lọc ở cuối tiệm bên trái. Chạm món rồi **Thêm vào giỏ**. Gặp chủ tiệm ở quầy cuối bên phải để chọn **Mua hồ**, **Mua kệ** hoặc thanh toán. Đồ đã trả tiền nằm trong **Kho đồ** ở nhà số 12 để tự bố trí.

[Xem mặt tiền tiệm cá](./art/thuy-canh/mat-tien-tiem-ca.jpg) · [Xem bố cục tiệm](./art/thuy-canh/tiem-ca-3.1.jpg) · [Xem quầy tính tiền](./art/thuy-canh/quay-tinh-tien-3.1.jpg) · [Xem nhà số 12](./art/thuy-canh/nha-so-12.jpg) · [Tư liệu đồ họa](./src/assets/town/SOURCES.md)

**Bộ cá Nachat.** Tiệm có 55 lựa chọn cá dùng mẫu 3D của Nachat, gồm cả các biến thể màu. Cá từ danh mục cũ đã mua vẫn còn trong kho hoặc trong hồ. Game dùng mẫu gốc Thủy Cảnh cho cá mái của các loài đẻ con và mô phỏng nhiệt độ, tầng bơi, hành vi đàn theo từng loài. [Nguồn mẫu và giấy phép CC0](./art/thuy-canh/nachat-cc0.md)

**Điều khiển phòng 3D.** Dùng cần bên trái để đi, vuốt khoảng trống để nhìn quanh và chụm hoặc tách hai ngón để zoom. **Kho đồ** mở các vật phẩm để bố trí. **Chăm hồ** gom thao tác cho ăn, châm nước, chỉnh đèn, đề-can và thời tiết. Chọn **Về cửa phòng** trong nút zoom để đặt lại góc nhìn.

**Đặt và xoay vật.** Chọn vật trong kho, chạm vị trí trên sàn hoặc trong hồ, hoặc kéo trực tiếp mô hình xem trước. Dùng hai nút xoay để chỉnh góc kệ và hồ trên sàn, rồi xác nhận đặt. Khi có kệ phù hợp còn trống, bản xem trước của hồ sẽ nằm trên kệ gần nhất. Chạm sàn để chọn vị trí khác.

**Đề-can đen.** Chọn hồ rồi mở **Chăm hồ → Đề-can đen** trong phòng 3D hoặc **Chăm sóc → Thiết lập hồ → Kính hồ**. Bật hoặc tắt riêng từng mặt trước, sau, trái, phải và đáy. Game lưu lựa chọn theo từng hồ. Nước có sắc nhẹ theo độ sâu, với độ đục tăng dần khi cặn và thức ăn thừa tích tụ. [Xem hồ kính cong đã dán mặt sau và mặt trái](./art/thuy-canh/de-can-2.2.jpg).

**Kệ hồ 3D.** Mở **Cửa hàng → Kệ → Kệ vừa hồ** để lọc 13 mẫu theo hồ muốn đặt. Mỗi hồ có ít nhất hai mẫu phù hợp. Chọn ảnh để xoay mô hình, xem kích thước và danh sách hồ vừa kệ. Sau khi mua, lấy kệ trong kho và tự đặt trên sàn trước khi đưa hồ lên. [Xem 10 mẫu mới](./art/thuy-canh/ke-ho-2.0.jpg).

**Cảnh 3D qua cửa sổ.** Mở **Chăm hồ → Thời tiết và mùa** rồi chọn **Vườn nhiệt đới**, **Đồng quê**, **Phố** hoặc **Rừng núi**. Đi ngang gần cửa sổ để nhìn các vật ở gần và xa từ góc khác. Cảnh được lưu trên thiết bị và xem được khi tắt mạng. [Xem ảnh bốn cảnh trong game](./art/thuy-canh/canh-cua-so-1.9.jpg).

**Vị trí và thời tiết.** Lần đầu mở phòng, cấp quyền vị trí và kết nối mạng để nhận bản tin đầu tiên. Cửa sổ đổi theo giờ địa phương, mây, mưa và mùa. Nhiệt độ ngoài trời làm nước trong hồ ấm hoặc lạnh dần. Độ ẩm không khí ảnh hưởng đến tốc độ bay hơi. Chọn **Chăm hồ → Thời tiết và mùa** để xem hoặc cập nhật vị trí và thời tiết. Khi mất mạng, bản tin gần nhất vẫn dùng được đến 6 giờ kể từ lúc tải. Game gửi tọa độ làm tròn tới 0,1° và lưu khu vực trên thiết bị. [Nguồn dữ liệu thời tiết từ Open-Meteo](https://open-meteo.com/en/docs)

**Châm nước theo lít.** Chọn **Chăm hồ → Châm nước** trong phòng 3D hoặc **Chăm sóc → Nước & lọc → Châm nước** ở màn hình chính. Nhập lượng muốn châm, ví dụ **2,5 lít**. Hồ giữ nước tới vạch đầy. Nếu châm thêm, hộp thoại báo lượng sẽ tràn và phần nước tràn mang theo một phần chất hòa tan trong hồ.

**Thiết lập hồ.** Mở **Chăm sóc → Thiết lập hồ** để chọn hệ chơi, chỉnh máy sưởi hoặc chiller, cấu hình bơm và van, chia ngăn vật liệu lọc hoặc đưa cây cắt cắm lên mặt nước. Các hệ **Chơi cá**, **Chơi cây** và **Thủy sinh** đưa ra gợi ý riêng. Bạn vẫn có thể tự kết hợp cá, cây và thiết bị. Chiller, phân nền, men vi sinh và bộ CO₂ nằm ở **Cửa hàng → Vật tư**. Các loại cám, cá mồi và tép hoặc thịt nằm ở **Cửa hàng → Thức ăn**. Mỗi loại có hũ riêng sau khi mở từ kho.

- **Android** · Cài [ThuyCanh.apk](https://github.com/kuro13124/thuy-canh/releases/download/thuy-canh-v4.0.1/ThuyCanh.apk). Bật định vị và cấp quyền vị trí khi mở phòng lần đầu.
- **iPhone hoặc trình duyệt** · Mở [Thủy Cảnh](https://kuro13124.github.io/thuy-canh/). Trên iPhone, dùng Safari và chọn **Chia sẻ → Thêm vào Màn hình chính** để đặt biểu tượng game. Nếu đã có hồ ở bản Wi-Fi, dùng **Xuất bản lưu** ở bản cũ và **Nhập bản lưu** ở địa chỉ mới để chuyển hồ.
- **Máy tính** · Tải [ThuyCanh.html](https://github.com/kuro13124/thuy-canh/releases/download/thuy-canh-v4.0.1/ThuyCanh.html). Nếu trình duyệt chặn vị trí khi mở tệp, dùng bản web HTTPS hoặc phục vụ tệp qua localhost.

**Rải cát từ bịch 1 kg.** Mua cát suối sáng hoặc cát đen vào kho, rồi chọn bịch trong phòng 3D. Nhấn giữ trực tiếp bịch cát để cầm lên, kéo để rải thành đường hoặc giữ yên để vun thành ụ. Nhấc tay để dừng. Sau khi chọn **Lưu cát đã rải**, phần dư vẫn ở trong bịch và kho hiển thị số gam còn lại. Có thể hoàn tác một nét hoặc hủy lượt rải trước khi lưu. [Xem dòng cát rơi và đường cát đọng trên đáy hồ](./art/thuy-canh/rai-cat-1.6.jpg).

Để chỉnh bố cục ngay trong phòng, chạm vào viên đá, mảng cát đã rải hoặc món đồ muốn dời, chọn **Dời**, rồi kéo tới vị trí mới và lưu. Nếu bảng điều khiển che một góc hồ, chạm biểu tượng thanh chỉnh cạnh nút zoom để thu gọn, sau đó chạm **Bảng chỉnh** để mở lại. Khi bật hoặc tắt đèn, đàn cá tiếp tục bơi từ vị trí hiện tại.

**Góc nhìn và đèn hồ.** Người chơi đứng ở tầm mắt 1,62 m. Xòe hoặc chụm hai ngón để zoom từ 0,75× đến 3×, hoặc nhấn nút kính lúp và kéo thanh chỉnh. Chọn **Khóa làm mặc định** để giữ đúng mức đó khi đi, đặt đồ và mở lại game trên cùng thiết bị. Muốn chỉnh lại, chọn **Mở khóa zoom**. Trên máy tính có thể dùng con lăn trong phòng.

Trong phòng 3D, chạm biểu tượng mặt trời để bật hoặc tắt đèn của hồ đang chọn, kể cả ban đêm. Biểu tượng xuất hiện sau khi bạn lắp đèn. Để chạy lại theo lịch đã đặt, vào **Chăm sóc → Hằng ngày → Đèn hồ** và chọn **Hẹn giờ**. [Ảnh cùng một hồ ở mức zoom 2× khi tắt và bật đèn](./art/thuy-canh/den-va-zoom-1.5.png).

**Đồ họa trong bản 1.4.1.** Phòng, màn bố trí và khung xem cá 360° tận dụng mật độ điểm ảnh của điện thoại. Khi máy vẽ nhiều khung hình liên tiếp quá chậm, game tự hạ độ phân giải và tăng lại khi ổn định. Vân gỗ sàn và kệ lấy từ ảnh quét có độ phân giải cao hơn. [So sánh cùng góc nhìn ở bản 1.4.0 và 1.4.1](./art/thuy-canh/do-net-1.4.1.png).

**Chơi ngang trong bản 1.4.** Trên Android, nhấn **Vào phòng 3D** hoặc mở một món để bố trí trong không gian 3D. Game chuyển sang màn hình ngang và trả về hướng của điện thoại khi thoát. Trên iPhone, xoay máy ngang và tắt khóa hướng dọc nếu cần. Kho đồ và bảng đặt món nằm bên phải, cần di chuyển nằm bên trái. Trong cửa hàng, dùng ô tìm kiếm hoặc nút danh mục để tìm đồ.

Chạm nút hai công tắc ở góc phải để mở **Điều khiển**. Tại đây bạn có thể chỉnh âm lượng, mở hồ mẫu, xem sổ tay và chuyển bản lưu. [Ảnh màn hình ngang](./art/thuy-canh/phong-ngang-1.4.png) · [Bảng Điều khiển](./art/thuy-canh/dieu-khien-1.4.png) · [Kho mở trong phòng 3D](./art/thuy-canh/kho-ngang-1.4.png).

**Di chuyển.** Vào phòng 3D rồi giữ cần ở góc dưới bên trái. Đẩy nhẹ để đi chậm, đẩy ra ngoài để đi nhanh hơn. Dùng ngón phải vuốt để nhìn quanh, hoặc kéo món đồ khi đang bố trí. Thả cần để dừng. Mặt nước và thành kính thay đổi theo góc nhìn. Khi đến gần hồ, bạn có thể quan sát gợn nước gần đầu ra của lọc, vây mỏng và vảy cá dưới ánh sáng. [Ảnh phòng và cần di chuyển](./art/thuy-canh/phong-1.3.png) · [Cá vàng nhìn nghiêng](./art/thuy-canh/ca-vang-1.3.png).

**Dựng phòng.** Trong **Kho đồ** của phòng 3D, mở **Cửa hàng** để mua kệ và hồ riêng. Mục **Đã đặt** dùng để dời đồ trong phòng. Muốn dời một kệ đang đỡ hồ, dời hồ xuống sàn trước. Khi bố trí cây, đá hay cát, góc nhìn tiến lại gần hồ. Trên máy tính có thể dùng WASD để đi, cùng Q và E để xoay kệ hoặc hồ trên sàn khi đang bố trí.

Khi cập nhật từ Thủy Cảnh 1.0, mỗi bộ hồ và kệ cũ được tách thành hai món. Hồ đã đặt vẫn có kệ đỡ, giữ cá và đồ bên trong. Bộ đang nằm trong kho sẽ thành một hồ và một kệ trong kho. Nếu các bộ cũ chiếm cùng một vị trí, game dời bộ được xếp sau tới khoảng trống gần đó.

**Cho ăn.** Chọn **Cửa hàng → Thức ăn**, mua gói 12 muỗng hoặc hũ 36 muỗng. Mở gói từ kho hoặc từ nút **Cho ăn** trong phòng nuôi. Nhập số muỗng mỗi lần rải, tối đa bằng lượng còn trong hũ. Bạn có thể rải tiếp ngay. Cá ăn theo sức ăn, hạt dư làm tăng tải hữu cơ trong nước và có thể vớt ở **Chăm sóc → Bữa ăn**.

**Chọn đàn cá.** Cửa hàng có 55 lựa chọn với thông tin sống đàn, kiếm ăn theo nhóm, ghép cặp hay giữ lãnh thổ. Có thể mua và bố trí nhiều cá cùng loài một lần. [Quy tắc mô phỏng và nguồn tham khảo](./docs/nuoi-ca.md).

# AquaSave

AquaSave là game nuôi cá dùng sổ tiết kiệm cá nhân. Bạn tự ghi số tiền đã để dành bằng đồng Việt Nam. Số dư trong sổ dùng để mua hồ, cá, đồ trang trí và thiết bị trong game.

## Cài trên Android

1. Chép [AquaSave.apk](https://github.com/kuro13124/thuy-canh/releases/download/aquasave-v1.10.0/AquaSave.apk) phiên bản **1.10.0** sang điện thoại Android 8.0 trở lên. Bạn cũng có thể dùng cùng Wi-Fi với máy tính, chạy **AquaSave-DienThoai.cmd** rồi mở đường dẫn tải APK hiện trong cửa sổ.
2. Chạm vào tệp APK vừa tải và chọn **Cài đặt**. Nếu Android yêu cầu, cho phép trình duyệt hoặc ứng dụng quản lý tệp đang mở gói này được cài ứng dụng.
3. Mở **AquaSave** từ màn hình ứng dụng. Cá 3D, cửa hàng và sổ tiết kiệm đã nằm trong gói cài, nên có thể chơi ngoại tuyến ngay khi mở lần đầu.

## Mở bản web trên iPhone hoặc Android qua Wi-Fi

1. Kết nối điện thoại và máy tính Windows với cùng Wi-Fi gia đình. Nếu vừa lấy mã nguồn, chạy `npm ci` và `npm run build` trong thư mục dự án. Nhấp đúp **AquaSave-DienThoai.cmd** trên máy tính.
2. Mở địa chỉ mà cửa sổ in ra bằng Safari trên iPhone hoặc Chrome trên Android. Giữ máy tính hoạt động và cửa sổ đang mở trong lúc dùng địa chỉ Wi-Fi này. Nếu Windows hỏi quyền mạng cho Node.js, chọn mạng riêng.
3. Trên iPhone, nhấn **Chia sẻ → Thêm vào Màn hình chính**, bật **Mở dưới dạng ứng dụng web** nếu có, rồi nhấn **Thêm**. Trên Android, mở menu Chrome và chọn **Cài đặt ứng dụng** hoặc **Thêm vào màn hình chính** nếu có. [Hướng dẫn của Apple](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

Nếu điện thoại báo hết thời gian chờ, kiểm tra hai máy đang cùng Wi-Fi gia đình và tránh Wi-Fi khách có chặn kết nối giữa các thiết bị. Trên mạng gia đình đáng tin cậy, hãy chọn hồ sơ **Riêng tư** trong thuộc tính Wi-Fi của Windows và cho phép Node.js nhận kết nối trên mạng riêng qua Windows Firewall. Máy chủ dùng cổng TCP 4280 theo mặc định.

Để chơi trên điện thoại sau khi ngắt mạng, mở bản web qua **HTTPS có chứng chỉ được điện thoại tin cậy**. Thư mục **mobile/** chứa trọn bộ để đặt trên một máy chủ HTTPS riêng. Mở game từ biểu tượng màn hình chính khi còn mạng để trình duyệt tải gói ngoại tuyến. Địa chỉ HTTP thông thường qua Wi-Fi cần máy chủ khi mở lại game. [Điều kiện chạy service worker](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register)

## Thử các tình huống nuôi cá trong bản 1.9

Trong **Ngắm hồ mẫu 3D → Tình huống nuôi cá**, chọn **Thử nước mềm và nước cứng**, **Cá mới trong bể cách ly**, **Cho cá mặt và cá đáy ăn**, **Trồng ráy, tiêu thảo và cỏ lươn** hoặc **Thử ghép đàn khác nhiệt độ**. Dùng các nút thời gian để quan sát nước và sinh vật thay đổi. Hồ đã mua có các thao tác tương ứng trong **Chăm hồ chuyên sâu**. [Các quy tắc, ví dụ thực hành và giới hạn của mô phỏng](./docs/nuoi-ca.md).

## Chiếu sáng cho hồ

Để thử ánh sáng trước khi mua, vào **Cửa hàng → Đèn**, chạm hình một mẫu đèn rồi chọn **Thử đèn trên hồ mẫu**. Bạn có thể xoay cả hồ và đổi đèn miễn phí trong hồ mẫu. [Ảnh hồ khi bật 100%, giảm còn 25% và tắt đèn](./art/fresh/den-ho.jpg).

Đèn kẹp ánh ấm giá **35.000 ₫**, đèn thanh có ba mức sáng giá **80.000 ₫** và đèn toàn phổ chuyên cây có bốn mức sáng giá **145.000 ₫**. Giá và công suất là thông số trong game. Khi mua, đèn được lắp vào hồ đang chọn. Trong mục **Đèn hồ**, bạn có thể đổi lại đèn cũ, tắt công tắc hoặc đặt mức sáng và chọn lịch 8, 10 hay 14 giờ mỗi ngày. Lịch bắt đầu lúc 08:00 giờ Việt Nam. Ánh sáng đến được cây còn phụ thuộc vào kích thước hồ và cặn trên nắp.

## Xem cá ở cự ly gần

Vào **Cửa hàng → Cá**, chạm hình một con cá rồi kéo ngang để xem cả hai bên thân và phần đuôi. Với cá đuôi kiếm đỏ, đổi giữa **cá trống** và **cá mái** để nhìn rõ vây đuôi của từng giới. Trong **Ngắm hồ mẫu 3D**, bạn cũng có thể chạm vào con cá đang bơi để xem gần. [Ảnh cá trước và sau bản 1.6](./art/fresh/ca-truoc-va-sau.webp) · [Bộ ảnh 30 loài](./art/fresh/fish-catalog.webp).

## Mở trên máy tính

Tải [AquaSave.html](https://github.com/kuro13124/thuy-canh/releases/download/aquasave-v1.10.0/AquaSave.html) rồi nhấp đúp để chơi bằng Chrome hoặc Edge. Tệp đã chứa toàn bộ mô hình 3D, hình ảnh và phông chữ, nên bạn có thể chơi ngoại tuyến ngay lần đầu.

## Chơi lần đầu

1. Người chơi mới bắt đầu với **0 đồng** và chưa sở hữu hồ, cá hay thiết bị. Chọn **Ghi tiết kiệm** khi bạn thực sự đã để dành tiền. Có thể ghi nhiều lần trong ngày, bằng đúng số đồng đã để riêng. Ví dụ, bạn có thể ghi 50.000 đồng buổi sáng và 200.000 đồng buổi chiều.
2. **Hồ đầu tiên giá 200.000 đồng**. Khi quỹ đủ 200.000 đồng, bạn có thể mua hồ ngay trong **Cửa hàng**, kể cả khi số tiền đó đến từ một khoản tiết kiệm duy nhất. Mua xong, sổ trừ 200.000 đồng và bạn nhận một hồ có sáu chỗ nuôi, đang trống.
3. Vào **Cửa hàng** để tìm trong 38 loài cá nước ngọt, 10 cây thủy sinh, 5 bộ lọc và vật liệu Matrix. Cá đuôi kiếm đỏ giá 15.000 đồng, cá vàng đuôi quạt giá 50.000 đồng. Chạm hình để xoay món đồ 360° trước khi mua. Trên màn hình hồ cá, **Ngắm hồ mẫu 3D** cho phép chuyển qua lại giữa bể cá vàng, suối thủy sinh nuôi đuôi kiếm và hồ cá hổ.
4. Ba loại hồ gồm hồ kính lập phương (200.000 đồng), hồ suối dài (360.000 đồng) và hồ kính cong (520.000 đồng). Mỗi hồ chứa đàn cá, cây, bộ lọc và lịch cho ăn riêng. Nếu có nhiều hồ, chọn **Hồ đang chọn** trước khi mua. Vào hồ, kéo để xoay, chụm hai ngón để thu phóng và chạm vào cá để xem gần.
5. Lắp một bộ lọc rồi mua Matrix với giá **15.000 đồng/phần**. Lọc chìm chứa 1 phần, lọc treo 2, lọc tràn trên 3, lọc thùng 4 và lọc tràn dưới 5. Chạm vào dòng **Matrix** ở mục **Chăm sóc hồ** để nhìn vào ngăn lọc. Khi đổi bộ lọc, Matrix đã mua nằm lại trong bộ lọc chứa nó. Giá, số chỗ và yêu cầu hồ cho từng loài là quy tắc chơi.

## Dòng nước, vi sinh và đàn cá

Mở **Ngắm hồ mẫu 3D**, chọn bộ lọc và chạm **Tắt bơm** ngay trên hình để so sánh. Nước lọc treo chảy qua máng, lọc chìm và lọc thùng trả nước dưới mặt hồ. Lọc tràn trên dẫn nước qua khay trên, còn lọc tràn dưới nhận nước từ hồ chính và dùng bơm để trả về. Nút **Thử hồ trống để gây vi sinh** mở một hồ mẫu riêng. Bật bơm, chọn **Khởi động chu trình không cá** rồi bấm **Qua 1 ngày** để theo dõi amoniac, nitrit và nitrat.

Trong **Nước & đàn cá**, kiểm tra độ nghẹt của mút, mức phát triển của vi sinh và oxy. Mút bám cặn làm dòng trả yếu đi. Giũ mút trong nước hồ để phục hồi dòng. Thay 25% nước giúp pha loãng các chất hòa tan. Trong game, nước thay đã được khử clo và cân bằng nhiệt. Các chỉ số nước là thang mô phỏng 0–100. [Sổ tay nuôi cá và nguồn tham khảo](./docs/nuoi-ca.md).

Neon và các loài sống đàn được đánh dấu trong cửa hàng bắt đầu bơi chung theo loài khi có năm con. Mỗi hồ nhận một betta trống. Hồ cũ đang có hai betta trống có thể tách cá bằng **Chuyển cá sang hồ khác**.

Cá thải phân, cặn lắng xuống nền và rêu dần bám lên kính. Mỗi hồ có chỉ số riêng, tiếp tục tiến triển khi đóng game. Mở **Nước & đàn cá** để hút cặn hoặc cạo rêu. Bạn có thể thử các thao tác này trong **Ngắm hồ mẫu 3D**. Các nút **Qua 6 giờ** và **Qua 1 ngày** chỉ tăng thời gian trong hồ mẫu.

Cá lóc đồng, cá hổ vàng và cá tai tượng da beo (Oscar) có thể săn cá nhỏ nuôi chung. Khi mua hoặc chuyển cá vào một hồ, game hiển thị những cặp có rủi ro. Để tách đàn, mở **Chuyển cá sang hồ khác**, chọn cá và một hồ còn chỗ. Khi mới ghép đàn có rủi ro, bạn có **24 giờ** để chuyển cá sang hồ khác. Cho ăn hoặc thả thêm cá trong khoảng này vẫn giữ nguyên lịch săn. Nếu để hồ nhiều ngày, chỉ một con có thể bị ăn cho đến khi người chơi cho ăn hoặc thay đổi đàn cá trong hồ đó. Các lần săn được ghi trong **Diễn biến trong hồ**. Thời gian săn, cỡ cá và giới hạn mất cá là quy tắc chơi. Tài liệu về khẩu phần cá ngoài tự nhiên gồm [nghiên cứu về cá lóc đồng](https://pmc.ncbi.nlm.nih.gov/articles/PMC6511912/), [Thailand Red Data về cá hổ vàng](https://chm-thai.onep.go.th/wp-content/uploads/2021/10/ONEP_V16.pdf#page=11) và [hồ sơ Oscar của USFWS](https://www.fws.gov/sites/default/files/documents/2025-06/ecological-risk-screening-summary-oscar-june-2025.pdf).

## Chăm đàn và nuôi cá con

Trong mục **Bữa ăn**, chọn khẩu phần theo độ no rồi vớt hạt thừa trước khi chúng phân hủy. Trong **Đèn hồ**, đặt giờ chiếu sáng mỗi ngày. Mục **Cá con** cho phép ghép bảy màu, cá mún, bình tích hoặc đuôi kiếm cùng loài và dùng lưới dưỡng. Vào **Ngắm hồ mẫu 3D → Suối thủy sinh → Cá con** để thử từ lúc ghép cặp tới khi cá con nhập đàn. [Quy tắc và nguồn](./docs/nuoi-ca.md).

## Chăm hồ chuyên sâu từ bản 1.7

Mở **Nước & đàn cá → Chăm hồ chuyên sâu** trong hồ đang nuôi. Bạn có thể châm bù nước bay hơi, vớt váng, vệ sinh kính che đèn, lắp máy sưởi, thay đá sủi, tỉa cây và bắt bớt ốc. Hang đá, hũ thức ăn và thiết bị có giá bằng đồng được ghi vào **Nhật ký** khi mua. Mỗi hồ theo dõi thiết bị và hũ đã mở riêng. Khi nâng cấp, hồ cũ giữ đàn và số dư. Các thông số chăm sóc mới bắt đầu từ lần mở bản cập nhật.

Trong **Ngắm hồ mẫu 3D → Tình huống nuôi cá**, chọn cặp cá đẻ trong hang, cá đĩa nuôi con, túi cá mới, tứ vân rỉa vây, vườn vảy ốc hoặc cá đáy. Dùng **Qua 30 phút**, **Qua 7 ngày** và **Đến mốc lứa trứng** để quan sát. Các thao tác thử trong hồ mẫu dùng một hồ và đồng hồ riêng.

## Đối chiếu tiền thực có

Game dựa trên số tiền bạn tự ghi. Khi tổng của ngày vượt **2.000.000 đồng**, game yêu cầu đếm và nhập lại tổng đã để riêng của ngày đó. Để ngăn các khoản khai khống quá lớn, game nhận tối đa **20.000.000 đồng/ngày** theo giờ Việt Nam. Nhiều lần ghi trong ngày được cộng dồn. Khi đếm lại thấy thực có ít hơn số dư ghi trong game, vào **Nhật ký → Đếm lại quỹ** và nhập số tiền thực có. Ví dụ, sổ ghi 40.000 đồng còn thực tế có 32.000 đồng, game ghi một khoản điều chỉnh giảm 8.000 đồng. Hạn mức đã dùng trong ngày vẫn được giữ nguyên.

## Lưu và chuyển hồ

Game tự lưu trên từng thiết bị. Để tiếp tục hồ đang chơi, mở cùng địa chỉ web hoặc cùng tệp tại cùng vị trí bằng cùng hồ sơ trình duyệt. Lối tắt màn hình chính và Safari có thể dùng vùng lưu riêng. Trong **Nhật ký**, chọn **Xuất bản lưu** để tải tệp JSON trước khi đổi máy, đổi địa chỉ Wi-Fi hoặc xóa dữ liệu trình duyệt. Để khôi phục sổ và tài sản của phiên bản này, chọn **Nhập bản lưu**, mở tệp JSON và xác nhận thay thế tiến trình hiện tại.

**Cập nhật từ 1.4.0.** Hồ cũ bắt đầu lịch đèn tám giờ và theo dõi khẩu phần từ lúc nâng cấp. Cá thuộc bốn loài đẻ con đã sở hữu được ghi là cá trống để giữ lựa chọn mẫu cá cũ. Người chơi có thể chọn cá mái từ cửa hàng. Lứa mới bắt đầu khi bạn chủ động ghép cặp.

**Cập nhật từ 1.3.0.** Sổ tiền, thiết bị và đàn cá đã mua được chuyển tiếp. Các chỉ số nước mới bắt đầu mô phỏng từ khi mở bản cập nhật lần đầu.

**Cập nhật từ 1.2.0.** Hồ, sinh vật và sổ tiết kiệm được giữ lại. Hồ cũ bắt đầu tích cặn, rêu và tính thời gian săn từ lúc mở bản cập nhật.

**Cập nhật từ 1.1.0.** Sổ tiết kiệm và lịch sử chi tiêu tiếp tục trên cùng bản cài. Cá, trang trí và cấp lọc đã mua được chuyển thành vật phẩm nước ngọt cùng giá mua. Các hồ mới mua bắt đầu trống.

**Chuyển từ bản 1.0.0.** Phiên bản hiện tại mở sổ mới. Nếu máy đang giữ sổ cũ, vào **Nhật ký → Nhập khoản tiết kiệm từ bản cũ trên máy**. Bạn cũng có thể dùng **Nhập bản lưu** với tệp JSON đã xuất trước đó. Mỗi ngày lịch sử được tính tối đa 50.000 đồng theo giờ Việt Nam. Hồ, cá tặng sẵn, xu và các lượt mua của bản cũ được bỏ qua. Sổ mới sau khi chuyển chỉ có tiền tiết kiệm được chấp nhận. Thao tác này thay thế tiến trình phiên bản mới sau bước xác nhận. Bạn nên xuất tiến trình đang chơi trước khi chuyển.

## Chạy từ mã nguồn

Cài Node.js 24 trở lên, mở terminal tại thư mục dự án và chạy các lệnh sau.

```sh
npm ci
npm run dev
```

Mở đường dẫn `/thuy-canh.html` tại địa chỉ Vite in trong terminal để chơi Thủy Cảnh. Trang gốc mở AquaSave. Dùng `npm test` để chạy kiểm thử và `npm run build` để tạo **ThuyCanh.html**, **AquaSave.html** và thư mục **mobile/** từ mã nguồn. [Hướng dẫn dựng APK trên Windows](./android/README.md). Lệnh `node scripts/phone.mjs` chạy máy chủ Wi-Fi. Có thể đặt `AQUASAVE_HOST` và `AQUASAVE_PORT` để chọn địa chỉ mạng riêng và cổng. Muốn phục vụ qua HTTPS, cung cấp thêm `AQUASAVE_TLS_CERT` và `AQUASAVE_TLS_KEY` trỏ tới chứng chỉ hợp lệ cho địa chỉ truy cập cùng khóa PEM tương ứng.
