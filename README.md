# TerraReal 3D — Giả Lập Thế Giới Thực (WebGL2 True HDR)

Trình giả lập thiên nhiên thế giới thực 3D chạy trực tiếp trên trình duyệt (100% thuần HTML5 / WebGL2 / Web Audio API, không phụ thuộc thư viện ngoài), mô phỏng thung lũng hồ núi tuyết Alps với đầy đủ 12 kỹ thuật đồ họa điện ảnh thời gian thực.

🔗 **Trải nghiệm trực tiếp (GitHub Pages):** https://nhwtnam-hub.github.io/voxelcraft-minecraft/

## 12 Kỹ Thuật Đồ Họa Điện Ảnh (True RGBA16F HDR)
1. **Procedural Noise (FBM & Ridged Multifractal)**: Địa hình núi tuyết Alps, bãi cỏ biến thiên tự nhiên, mây 4 tầng, sóng mặt hồ và vũng nước mưa.
2. **Normal Mapping**: Bản đồ pháp tuyến không gian tiếp tuyến (Sobel + Triplanar cho vách đá dựng đứng & cotangent frame cho mọi vật thể 3D mượt).
3. **Roughness / PBR Maps**: Phản xạ vật lý GGX, bờ cát ướt và **vũng nước mưa phản chiếu gương** khi chuyển thời tiết *Sau cơn mưa / Mưa rào*.
4. **Ambient Occlusion**: Kết hợp Baked Structural AO và **SSAO thời gian thực 8-tap** từ bộ đệm độ sâu.
5. **HDRI Atmospheric Sky**: Tán xạ khí quyển Rayleigh/Mie, chu kỳ 24 giờ mượt mà (Bình minh vàng, Trưa Alps, Hoàng hôn, Đêm đầy sao & Dải Ngân Hà), mây 4 tầng chuyển sắc.
6. **Soft Shadows**: Bản đồ bóng đổ `2048×2048` với lọc mềm **16-tap Vogel Disk PCF** + bóng mây trôi trên thung lũng.
7. **Planar Mirror Reflection**: Camera phản chiếu đối xứng qua mặt hồ render vào FBO riêng, phản chiếu sắc nét dãy núi tuyết, rừng thông và biệt thự kính ven hồ.
8. **Subsurface Scattering (SSS)**: Ánh sáng xuyên tán lá thông, lá sồi và thảm cỏ hoa dại ngược nắng.
9. **Particles**: Khói ống khói bốc lên từ biệt thự, hạt phấn hoa nắng sớm, đom đóm phát sáng ban đêm, mưa rơi & bọt nước bắn.
10. **Volumetric Light (God Rays)**: 48-tap tia nắng xuyên đỉnh núi và tán rừng lúc bình minh/hoàng hôn.
11. **Motion Blur**: Nhòe chuyển động theo từng pixel tái chiếu độ sâu (Depth-Reprojection) khi xoay góc nhìn, chạy nhanh hoặc bay Flycam.
12. **Color Grade & HDR Bloom**: Bloom 2 pha mượt mà trên nền `RGBA16F` + ACES Filmic Tone Mapping + chỉnh màu điện ảnh Kodak.

## Thế Giới & Âm Thanh Tự Nhiên
- **Cảnh quan mượt không khối vuông**: Hồ núi mở rộng tự nhiên, đường mòn rải sỏi, cầu gỗ ven hồ, thuyền gỗ bập bềnh theo sóng, biệt thự kính–gỗ có nội thất ấm sáng đèn, rừng thông & sồi nhiều tầng tán, hoa dại đung đưa, đàn hươu gặm cỏ và chim sải cánh bay lượn.
- **Âm thanh Web Audio DSP**: Stereo Convolution Reverb, tiếng gió núi, sóng hồ vỗ bờ, chim hót ban ngày, dế kêu ban đêm, mưa rào & sấm xa, tiếng bước chân theo bề mặt (cỏ, cát, sỏi, gỗ, nước), hiệu ứng lọc trầm khi lặn dưới nước và nhạc nền piano nhẹ nhàng.

## Điều Khiển
- `W A S D` — Đi bộ / Bơi / Bay Flycam
- `Shift` — Chạy nhanh / Tăng tốc bay
- `Space` — Nhảy / Bơi lên / Nâng độ cao Flycam (`C` để lặn / hạ độ cao)
- `Click / Kéo chuột` hoặc phím mũi tên — Xoay góc nhìn
- `1` `2` `3` `4` — Chuyển nhanh 4 góc nhìn (Đồi ngắm hồ, Cầu gỗ, Biệt thự, Flycam)
- `F` — Bật/Tắt chế độ bay Flycam tự do
- `R` — Đổi thời tiết (Nắng đẹp / Sau cơn mưa / Mưa rào / Sương mù)
- `G` — Đổi nhanh ánh sáng (Bình minh / Trưa / Hoàng hôn / Đêm sao)
- `L` — Bật/Tắt đèn cầm tay · `M` — Bật/Tắt Motion Blur · `H` — Chế độ chụp ảnh (ẩn giao diện) · `V` / `N` — Âm thanh / Nhạc nền
