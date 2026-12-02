# Tài nguyên hình ảnh AquaSave

Game dùng 65 mô hình cho hồ nước ngọt từ `art/fresh/`, trong đó có 38 loài cá. Tệp GLB và ảnh WebP kết xuất từ mô hình nằm trong `public/fresh/models/` và `public/fresh/thumbs/`. Hình dạng cá, vây, lá cây, thành bể, ngăn chứa và vật liệu được dựng cho AquaSave. Màu sườn và vảy cá dùng ảnh tham chiếu tạo bằng ImageGen trong `priority-flanks.png` và `flanks/`, chiếu lên da của mô hình. Ảnh xem trước trong cửa hàng lấy từ kết xuất mô hình hoàn chỉnh.

Tám ảnh tham chiếu bổ sung được tạo bằng ImageGen tích hợp với hướng dẫn vẽ cá thật nhìn ngang, đầu quay phải, ánh sáng trung tính, mỗi cá một ô trên nền xám. Các mốc trong `flanks/coordinates-expansion.json` xác định viền thân, mắt, đuôi và vây cho từng cá. Cá diếc Odessa được đối chiếu với mô tả dải đỏ, vảy và dấu vây của cá trống trong bài công bố loài. [Kullander và Britz, 2008](https://svenkullander.se/publications/Kullander_Britz_Puntius_2008.pdf).

Ba kệ trong `build_stands.py` sử dụng họa tiết gỗ tạo bằng thuật toán. Điểm `TankSeat` xác định mặt kê đáy hồ. Điểm `ServiceShelf` xác định mặt kê thiết bị. Ảnh trong `public/fresh/sets/` chụp mô hình hồ kính và kệ đã lắp vừa nhau.

Trong phòng Thủy Cảnh, sàn dùng ảnh quét của một ô ván gỗ rộng 1,70 m. Màu, độ gồ của thớ và độ nhám được lấy từ cùng vị trí trên mặt sàn. Bề mặt tường dùng ảnh quét vữa sơn. Các ảnh trong `src/assets/room/` được chuyển sang WebP để đóng gói cùng game. [Wood Floor của Dimitrios Savva](https://polyhaven.com/a/wood_floor) · [Painted Plaster Wall của Amal Kumar](https://polyhaven.com/a/painted_plaster_wall) · [Giấy phép CC0](https://polyhaven.com/license).

Khi xem kệ trong game, hướng thớ gỗ bám theo từng thanh, mặt kệ và ngăn kéo. Ba lớp phủ sử dụng ảnh gỗ thật do Jenelle van Heerden thực hiện. [White Oak Veneer](https://polyhaven.com/a/white_oak_veneer) · [Natural Walnut Veneer](https://polyhaven.com/a/natural_walnut_veneer) · [Teak Veneer](https://polyhaven.com/a/teak_veneer).

Cảnh vườn sau cửa sổ được cắt từ ảnh toàn cảnh HDR do Dimitrios Savva chụp và Jarod Guest xử lý. Game chọn phần ảnh nhìn thấy dựa trên vị trí mắt của người chơi. [Suburban Garden](https://polyhaven.com/a/suburban_garden).

Ba mẫu đèn được dựng bằng `art/fresh/build_lamps.py`. Mỗi mẫu có vật liệu riêng cho mặt phát sáng để hiển thị trạng thái công tắc và mức sáng ngay trên đèn.

Ở cá đuôi kiếm đỏ, phần kiếm là các tia dưới của vây đuôi cá trống kéo dài ra. Khi dựng hai giới tính, nhóm vây đuôi này được điều chỉnh riêng để giữ đúng dáng cá mái. [Mô tả hình thái và ảnh hai giới của Museums Victoria](https://fishesofaustralia.net.au/home/species/3638).

Để chỉnh góc chính diện của cá vàng, nhóm tham khảo hình dáng miệng khi cá đớp mồi. Nghiên cứu về động tác hút mồi ghi nhận miệng cá khi mở có tiết diện gần tròn hoặc hơi bầu dục. [Staab và cộng sự, Journal of Experimental Biology](https://fishlab.ucdavis.edu/wp-content/uploads/sites/397/2011/01/Staab2012.pdf).

### Đá và nền cát trong hồ

Đá cuội và cụm đá phiến sử dụng lưới, ảnh màu và bản đồ pháp tuyến từ hai bản quét đá. Bản dành cho điện thoại dùng 760 tam giác cho viên cuội và 454 tam giác cho mỗi phiến. Hình dáng, hướng thớ, màu khoáng và độ nhám được chỉnh cho tỉ lệ hồ. [Rock 07](https://polyhaven.com/a/rock_07) · [Rock 09](https://polyhaven.com/a/rock_09) · [Giấy phép CC0 của Poly Haven](https://polyhaven.com/license).

Bề mặt nền cát sử dụng ảnh màu và bản đồ pháp tuyến từ bản quét cát ven biển. [Coast Sand 02](https://polyhaven.com/a/coast_sand_02) · [CC0](https://polyhaven.com/license).

## Tài nguyên các phiên bản cũ

Các mô hình cá và ảnh xem trước trong `public/models/` được dựng bằng Blender từ `build_fish.py` và `fish_atlas.py`. Ảnh nhân vật trong cửa hàng là bản WebP của ảnh kết xuất từ chính mô hình.

Các hình môi trường và vật phẩm dưới đây được tạo bằng công cụ ImageGen tích hợp. Bản game đóng gói hình đã tối ưu để chơi ngoại tuyến.

## Hồ đầu tiên

Phiên bản 1.1 dùng `public/images/tank.webp` cho ảnh món đồ đang dành tiền mua. Hình thể hiện một bể kính chứa nước và cát trên kệ đá tối màu. Phần nhìn từ trong hồ dùng `src/assets/empty-tank.webp`. Mô hình cá, cây, hang đá và máy lọc xuất hiện theo danh sách vật phẩm người chơi mua.

Prompt cho ảnh bể kính:

> Cinematic high-end original product photograph for a mobile aquarium saving game, wide landscape 1.8:1 composition. A single beautiful empty rimless glass rectangular aquarium, already filled with crystal clear pale aquamarine water and just a thin bedroom-aquarium pale sand base. Seen in slight three-quarter view, whole glass tank clearly visible, one side and front with precise caustics, light ripple on the water surface. The fish tank is placed on a single slate-dark shelf, deep ocean navy / muted petrol teal studio background, rich soft underwater caustic patterns across the background wall, elegant cool teal backlight glowing through glass and water, quiet aspirational product lighting. Aquarium occupies center slightly right, entire tank should remain in image with breathing room to all sides, no cropping. Premium photoreal material textures, calm glow at bottom, dark marine bottle-green shadows. No fish, no plants, no rocks/decor, no equipment, no coins, no letters, no numbers, no text, no frames. Horizontal image for product shot, aquarium is the only subject.

## Phong cảnh hồ phiên bản 1.0

Tệp dùng trong game là `public/images/reef.webp`. Prompt đã dùng:

> Generate a premium cinematic 3D underwater coral reef environment BACKGROUND PLATE for a cozy aquarium game with actual 3D fish that will be layered on it later. Ultra wide landscape 2.35:1 aspect ratio. A stunning underwater scene seen straight ahead from the middle of a tropical lagoon. A sunlit turquoise water surface at top, distinct bright soft diagonal god rays from the top left through cyan clear water, fading to deep ocean blue at right. Widescreen cinematic environment art, carefully lit rich detailed naturalistic stylized 3D materials, sophisticated high-end videogame key art, subtle photographic realism. Along the bottom left a sculptural gorgeous coral reef island of orange-gold branching staghorn coral, dark bluish rock, pale pink pink-purple anemone, pale tan sand; on bottom far right low coral formations in the near foreground, long undulating slender teal seaweed, a few pastel lavender and orange corals. Between these two there is a U-shaped sandy opening with distant reef silhouettes, soft blue haze and a lightly dappled sandy floor. Central 65% of image is gorgeous OPEN clear blue water for animated fish. Luminous, beautiful, natural asymmetric composition, vibrant deep cyan / azure, marine documentary meets stylized game habitats. No fish, absolutely no animals, no jellyfish, no boats or divers, no text, labels, typography, glass edges or frame. Full bleed original landscape environment image only.

## Vật phẩm cửa hàng

Bốn ô ảnh được tách thành `public/images/coral.webp`, `cave.webp`, `kelp.webp` và `filter.webp`. Prompt đã dùng:

> Use case: stylized-concept. A professionally lit 3D game shop asset CONTACT SHEET with EXACTLY FOUR completely separated isolated objects arranged as a perfect 2 by 2 grid on transparent background. Each object centered in its quarter, same relative framing with generous empty margins, objects MUST NEVER touch neighboring quadrant. Top-left: beautiful branching coral cluster with tangerine and pink red arms growing from small porous limestone base. Top-right: small weathered rocky aquarium cave, rounded bluish gray stone arch at 3/4 view with gaping opening and a hint of moss. Bottom-left: a cluster of several graceful green marine kelp blades on small sand base. Bottom-right: attractive compact charcoal and teal aquarium canister filter machine, two short tubes on top, off-white body panel, orange toggle. Premium cozy aquarium game collectible props, smooth realistic 3d materials with subtle micro details, vibrant and painterly but physically-lit, charming miniature models suitable for inventory. No floor plane, no lettering or labels, no dividers, no fish, no text, no boxes, no panel backgrounds. Each subject completely separate cutout on transparency for slicing. SQUARE image.
