# VoxelCraft — Minecraft 3D WebGL2 Ultra Shader Edition

Game Minecraft 3D chạy trực tiếp trên trình duyệt bằng **WebGL2 + Web Audio API thuần** (không cần thư viện ngoài, không cần build tool — mở trực tiếp `index.html` hoặc chơi ngay trên GitHub Pages).

## Tính năng nổi bật

- **Đồ họa Ultra 5.0 (đủ 12 kỹ thuật điện ảnh 3D)**:
  1. **Procedural Noise**: Texture Faithful 32×32 FBM + nhiễu vi mô theo tọa độ thế giới.
  2. **Normal Map**: Bản đồ pháp tuyến nổi 3D Sobel 512×512 + gợn sóng vũng mưa.
  3. **Roughness Map**: Phân biệt độ bóng vùng khô / bờ ẩm / **vũng nước mưa bóng gương**.
  4. **Ambient Occlusion**: Voxel AO theo góc + **Screen-Space Ambient Occlusion (SSAO)** thời gian thực.
  5. **HDRI Sky**: Bầu trời tán xạ Rayleigh/Mie + mây thể tích 4 tầng + Dải Ngân Hà + thời tiết động.
  6. **Soft Shadows**: Bóng đổ 2K (16-tap Vogel Disk PCF) + bóng mây trôi trên đồng cỏ.
  7. **Planar Reflection**: Render FBO gương phản chiếu trực tiếp **cây cối, núi non, nhà cửa, sinh vật & mây thật** xuống mặt hồ.
  8. **Subsurface Scattering**: Ánh nắng xuyên sáng qua tán lá, cỏ hoa và đỉnh sóng nước.
  9. **Particles**: Hạt mưa rơi + giọt bắn bật nảy, bọt nước văng khi lội/chạy, phấn hoa nắng & đom đóm đêm.
  10. **Volumetric Light**: Tia nắng **36-tap God Rays** xuyên qua tán lá và vách núi.
  11. **Motion Blur**: Mờ chuyển động theo chiều sâu camera & tốc độ chạy nhanh (`Shift`).
  12. **Color Grade**: Cân màu phim ACES Filmic + Kodak Split-Tone + Dual-Pass Bloom.
  - Phím **`G`** đổi 4 khung giờ · Phím **`R`** đổi 3 thời tiết (*Nắng đẹp / Sau cơn mưa / Mưa rào*) · **Đuốc chiếu sáng động (OptiFine)** khi cầm trên tay.
- **Vật phẩm 3D Extruded Pixel-Art 16×16**:
  - Cúp gỗ/đá/sắt, Kiếm gỗ/đá, Đuốc 3D lửa nhấp nháy, Thịt nướng, Kim cương, Thỏi sắt, Than đá... đều dựng nổi 3D từng pixel cho cả góc nhìn cầm tay lẫn vật phẩm rơi trên mặt đất.
- **Thế giới vô tận & Sinh vật**:
  - 4 quần xã (**Đồng bằng**, **Rừng sồi**, **Sa mạc**, **Rừng tuyết**), hang động 3D, quặng ngầm, mía ven bờ, hoa dại đung đưa theo gió, đom đóm phát sáng ban đêm.
  - **Cừu, Lợn, Bò, Thây ma** có khuôn mặt chi tiết, thanh máu 3D và đánh rơi vật phẩm vật lý xoay lơ lửng có lực hút nhặt tự động.
  - Hỗ trợ chế độ **Sinh tồn (Survival)** & **Sáng tạo (Creative — Bay & Full Block)**, chế tạo công cụ/TNT và tự lưu vào `localStorage`.
- **Âm thanh Web Audio chân thực**:
  - Stereo Convolution Reverb (tự tăng vang khi vào hang), bộ lọc nén âm thanh khi lặn dưới nước.
  - Âm thanh thiên nhiên sống động theo môi trường: gió thổi, sóng nước vỗ bờ, chim hót ban ngày, dế kêu ban đêm, giọt nước hang động, tiếng lửa đuốc lách tách.
  - Foley đa lớp cho từng chất liệu (bước chân, nhảy/tiếp đất, đào/đập vỡ kính & đá, vung kiếm, ăn, chế tạo, ngòi nổ & nổ TNT).
  - Tiếng kêu 3D stereo của Cừu, Lợn, Bò, Zombie và nhạc nền piano kiểu C418.

## Điều khiển

| Phím | Chức năng |
|---|---|
| `WASD` + `Shift` | Di chuyển / Chạy nhanh |
| `Space` | Nhảy / Bơi lên (nhấn đúp trong chế độ Sáng tạo để bay) |
| `Chuột trái` | Đào khối / Đánh sinh vật |
| `Chuột phải` | Đặt khối / Kích nổ TNT / Mở Bàn chế tạo / Ăn thịt |
| `1`–`9` / Cuộn chuột | Chọn ô Hotbar |
| `E` | Mở Túi đồ, Chế tạo & Kho khối Sáng tạo |
| `G` | Chuyển nhanh 4 khung giờ (Bình minh / Trưa / Hoàng hôn / Đêm) |
| `F3` | Bật/tắt bảng thông số (FPS, XYZ, Quần xã) |
| `M` / `ESC` | Tắt tiếng / Mở Menu cài đặt |

## Chạy cục bộ

Mở trực tiếp `index.html` bằng Chrome, Edge hoặc Firefox — không cần cài đặt thêm bất kỳ phần mềm nào.
