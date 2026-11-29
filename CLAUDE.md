# VIDEO-AI — HƯỚNG DẪN KIẾN TRÚC & QUY TẮC LÀM VIỆC (v102.2)

> **Lưu ý tiết kiệm token:** Tệp này chỉ chứa quy tắc bắt buộc, bản đồ tệp và kiến trúc hiện hành (v101.6). Toàn bộ lịch sử nâng cấp (v1–v99.2, gồm bản đồ tệp & nguyên tắc chi tiết đã lưu trữ) được lưu riêng trong `CHANGELOG.md` và chỉ đọc khi người dùng yêu cầu tra cứu lịch sử.

## 1. QUY TẮC BẮT BUỘC KHI LÀM VIỆC LOCAL (`e:\Video-AI`)

1. **Ngôn ngữ:** Luôn trao đổi, giải thích ngắn gọn bằng tiếng Việt.
2. **Không tự động đẩy Git:** **Tuyệt đối không** tự chạy `git add`, `git commit` hay `git push` trừ khi người dùng yêu cầu rõ. Người dùng sẽ tự kiểm tra thay đổi và đẩy lên nhánh `master` bằng Terminal.
3. **Cập nhật tài liệu tiết kiệm:** Chỉ cập nhật `CLAUDE.md` khi có thay đổi về kiến trúc, tên tệp hoặc quy tắc cốt lõi. Nhật ký sửa lỗi chi tiết (nếu cần) chỉ ghi thêm vài dòng ngắn vào cuối `CHANGELOG.md`.
4. **Cảnh báo đồng bộ Google Apps Script:** Nếu có chỉnh sửa bất kỳ tệp `*.gs` hoặc `appsscript.json` nào, cuối câu trả lời bắt buộc liệt kê rõ danh sách tệp `.gs` đã sửa để người dùng bấm **☁️ Tự cập nhật mã .gs từ GitHub vào Apps Script** (hoặc nhắn Zalo `/capnhatcode`, hoặc chờ tự đồng bộ mỗi 30 phút).
5. **Test nhanh tại chỗ, không render nặng:** Khi sửa `src/` hoặc `scripts/`, ưu tiên kiểm tra nhanh bằng kiểm tra kiểu TypeScript, xuất 1 khung ảnh tĩnh (`.png`) hoặc chạy kịch bản mẫu thay vì render toàn bộ video MP4.

## 2. TỔNG QUAN HỆ THỐNG (v85)

**Video-AI** là dây chuyền tự động sản xuất video toán học dọc 9:16 (ngắn + chuyên đề dài 10 phút `-10P`):
`Tự sinh / Zalo gửi đề -> Giải & kiểm chứng 2 cách + JS -> Viết kịch bản sư phạm 6 phần (Auto-fix lỗi hình thức) -> Lập cảnh (Khung 4 tầng + 3D Vector / Manim) & TTS -> Kiểm duyệt bố cục & AI nhìn hình -> Dựng song song -> Kiểm tra chuyển động MP4 + Mắt thần 3×3 & AI chấm cuối -> Tự đăng (Shorts, Reels, TikTok)`.

### Kiến trúc 2 tầng

1. **Tầng điều phối (Google Apps Script + Sheets + Drive + Zalo Bot):**
   * Bảng tính chính: `HANG_DOI`, `CAU_HINH`, `BANG_DOC`, `GOP_Y_HOC`, `QUY_TAC_HOC`, `SAN_PHAM`, `SERIES`, `SO_LIEU`, `NHAT_KY`, `KHO_KEY`.
   * Giao việc qua GitHub `workflow_dispatch`, nhận kết quả qua Webhook `doPost(e)`.
   * Chống nghẽn bằng cờ nhẹ `CacheService` và khóa tái nhập `voiKhoa_` (không giữ `LockService` dài phút). Các lệnh Zalo `/bo`, `/sua`, `/duyet`, `/huy`, `/key`, `/capnhatcode`, `/donvideoloi`, `/suavideocu`, `/mobp2` phản hồi tức thời.

   * `BoNaoDieuPhoi.gs` điều phối BP5 → BP0 mỗi 5 phút. `CAU_HINH.CHE_DO_VAN_HANH` mặc định `TU_DONG_TOAN_PHAN`, chọn `DUYET_TAY_SAU_BP2` và dùng `/duyetkb ID` để duyệt từng bản. `BAT_BP0` … `BAT_BP5=TAT` tạm dừng từng bộ phận.
   * Sheet ghi trạng thái chuẩn, bộ đọc ánh xạ hàng cũ. Bộ điều phối kiểm tra run GitHub, giữ hạn mức 1/2/2/2/1/1. Phanh BP0 đếm tối đa 4 bài chờ giải, chờ kịch bản, chờ dựng hoặc đang dựng.
   * Kho đệm đếm dòng `CHO_DANG` (ngủ ở 7, thức ở 5). Khi quỹ key còn từ 25%, BP1–BP3 tiếp tục đến mốc 3 video mới/ngày VN và BP0 bù nếu số bài đang làm còn thiếu. Bộ đếm lưu các mã hoàn thành BP3 từ `NHAT_KY` vào Script Properties theo ngày. Nếu còn 0 video từ 18:00, Zalo báo lý do một lần trong ngày.
   * `/trangthai` hoặc `/hethong` xem sản lượng, tồn, key, run và lý do chặn. `/sanxuatngay` giao BP0 ngay khi BP1–BP3 trống. `/xaket` đối chiếu run theo mã và trả bài quá hạn về hàng đợi tối đa hai lần. BP5 dùng lịch đăng và giữ chỗ theo nền tảng.
   * Đồng bộ các mô-đun đã có bằng `/capnhatcode` một lần, rồi chạy `caiDatLichTuDongChuan()` để đặt nhịp 5 phút và dọn Hot Sheet hằng ngày 02:00–03:00 giờ VN. Trigger `chayDonDepHotSheetTheoLich` gọi `donDepHotSheetDinhKy()` với giới hạn thời gian mặc định. Dự án cũ chưa có mô-đun cần hai lượt đồng bộ.

2. **Tầng tính toán & dựng hình (GitHub Actions — 6 Workflow theo thứ tự):**
   * `sinh-de.yml` (**BP0**): Sinh/tìm đề mới & đề 10 phút (`scripts/bophan1/sinh_de_gh.js`; v99.2: xoay 4 mảng theo lịch sử thật `chonMang_`, gửi-trả ĐỦ bộ đếm `KHOA_DEM_BP0_`, nạp `SanKhau.gs`).
   * `bo-phan-1.yml` (**BP1**): Giải đề & kiểm chứng `MOI -> DA_GIAI` (`scripts/bophan1/chay_bp1.js`).
   * `viet-kich-ban.yml` (**BP2**): Viết, tự sửa & duyệt kịch bản `DA_GIAI -> CO_KICH_BAN`, tối đa 2 run (`chay_bp1.js`).
   * `dung-video.yml` (**BP3**): Chuẩn bị TTS + cảnh (100% cả 4 mảng đi qua duy nhất Khung 4 tầng `src/khung4tang/` + `KhungHinhHoc` + `OutroTomTat`, đã gỡ hoàn toàn giao diện cũ `Canh.tsx` / `NoiDungCu` / `Intro.tsx` / `ManKetChuyenNghiep`), kiểm duyệt bố cục (trần 7 phút), dựng khúc song song, ghép MP4, kiểm tra chuyển động, **Mắt thần 3×3** & đẩy Drive.
   * `kiem-tra-video.yml` (**BP4**): AI xem lưới ảnh + kịch bản chấm điểm (`scripts/kiem_tra_video_gh.js`).
   * `dang-video.yml` (**BP5**): Gắn số tập/bìa và đăng đa nền tảng (`scripts/dang_video.py`) - đường đăng DUY NHẤT (v99.1 gỡ job `dang` trùng trong `dung-video.yml` và nhánh dự phòng 404 ở `DangVideo.gs`).
   * *(Phụ trợ)* `kiem-tra-key.yml`: Kiểm tra sức khỏe kho `GEMINI_KEYS` (`scripts/kiem_tra_key.mjs`).

## 3. BẢN ĐỒ TỆP TRỌNG TÂM (v101.6)

> Chi tiết từng hàm/tệp v85–v99.2 đã chuyển xuống cuối `CHANGELOG.md` (mục "Lưu trữ từ CLAUDE.md v99.2").

| Nhóm | Tệp chính & Vai trò |
| :--- | :--- |
| **Apps Script (`/*.gs`)** | `BoPhan1.gs` (lõi hàng đợi, Model Động, GDPT 2018, `chonMang_` BP0, `lapLego_`/`lapTuSinh_`, tự đồng bộ GitHub), `PromptKichBan.gs` (prompt kịch bản, Khung 4 tầng, hợp đồng hình), `KiemTraHinh.gs` (Auto-fix, lỗi cứng, Evergreen `veSinhKb_`), `HinhHoc.gs` (khóa luồng, hình phẳng chuẩn), `SanKhau.gs` (định tuyến sân khấu `chonSanKhau_`, `dungTuSinh_`), `BoPhan2.gs` (giao dựng + webhook `doPost`), `NangCao.gs` (tiêu chí duyệt, học góp ý, Auto-Heal `xuLyTuSuaMatThan_`, **`donRacScriptProperties`**: dọn khóa `HE_yt_*` = "loi" khỏi Script Properties), `DangVideo.gs` (lịch đăng, giữ chỗ 2 pha), `SanPham.gs`, `ZaloDeBai.gs` (nhận đề + thẻ `[chidao: ...]`), `KhoKey.gs` (kho key 2 tầng: tầng 1 **`GEMINI_KEYS_GITHUB`** ưu tiên, tầng 2 kho cũ; 404 theo cặp model/key), `appsscript.json`. |
| **Scripts (`/scripts/`)** | `bophan1/chay_bp1.js` (chạy `.gs` trong Node `vm`), `bophan1/goi_gemini.js` + `model_gemini.cjs` (xoay key, ListModels, 404/429), `chuanbi.py` (TTS, mốc, `props.json`), **`khung4tang/`** (`moc_thoi_gian.py`, `san_khau.py`, `kiem_tra.py` — nguồn chính duy nhất; `khung4tang_v93/v95/v96/v98/v99.py` là wrapper tương thích ngược), `dao_dien_2b.py`, `tu_sinh_svg.py` + `ve25d.py` + `kho_manh_svg.py` + `du_phong_t2.py`, `evergreen.py`, `giai_hinh_phang.py` + `hinh_phang/`, `giai_hinh_khong_gian.py` + `hinh_khong_gian/`, `manim_hinh.py` + `manim/HinhPhangChuan.py` (Manim 0.22.1; KHÔNG thêm `__init__.py` vào `scripts/manim/`), `nhac_nen_v98.py`, `kiem_hinh_truoc_tts.py` (BP3 chặn HP_*/KG_* trước TTS, khớp `chotHinhHocTruocLuu_` của BP2), `kiem_tra_de_chu_truoc_render.mjs` (Cửa 2: 1 Chromium duy nhất), `dung_khuc.mjs`, `ghep_khuc.mjs`, `mat_than_3x3.py` (Cửa 3: hậu kiểm AI duy nhất), `kiem_tra_video_gh.js`, `dang_video.py`, `kiem_tra_key.mjs`. |
| **Remotion (`/src/`)** | **Tuyến dựng DUY NHẤT `src/khung4tang/` + `src/hinhhoc/KhungHinhHoc.tsx` + `OutroTomTat.tsx`** (toàn bộ giao diện cũ `Canh.tsx`, `ManKet.tsx`, `Intro.tsx`, `ThanhTienDo.tsx`, `ThuongHieu.tsx`, `src/sankhau/`, `src/dong/` đã xóa sạch): `Root.tsx` (`Video` 1080x1920 30fps, `AnhBia`, `Khung4Tang`), `Video.tsx`, **`AnhBia.tsx`**, `KiemDuyet.tsx`, `chu.ts`, `theme.ts`, `Toan.tsx`, `dung_chung/` (`bieuthuc.ts`, `TrangTriBia.tsx`), `khung4tang/` (`Khung4Tang.tsx`, `BangBienThien.tsx`, `kieu.ts`, `vung.ts` `SAFE_ZONE_TIKTOK`/`AN_TOAN`, `nen_v99.ts` + `NenKhiQuyen.tsx` 5 theme, `IntroMocCau`, `OutroTomTat`, `DoiChieu`, `ThanhDe`, `ToiGianKhongGian`, `mau_v981.ts`, `cauHinhTinhChinh.ts`, `LopSafeZoneDebug.tsx`), `hinhhoc/` (`KhungHinhHoc.tsx`), `amthanh/` (`DongCoSfx.tsx`), `3d-vector/` (8 khuôn 3D), `sankhau2d/` (`SanKhau2D`, `SanKhauTuSinh`, `SoDoCay`...), `khonggian/` (hình không gian + Lego, nét liền/đứt giải tích). |

## 4. NGUYÊN TẮC KỸ THUẬT ĐANG ÁP DỤNG (v101.6)

1. **GDPT 2018 (cấm giải vượt lớp):** Lớp 10 chỉ hình phẳng, không đạo/nguyên hàm. Lớp 11: tam thức bậc 2 / Cauchy / lượng giác, cấm bảng biến thiên, tích phân, Oxyz, Bayes. Oxyz chỉ lớp 12. Mọi lớp cấm số phức. Vượt lớp = 0 điểm lời giải. Bản JS `kiemGdpt2018_` phải khớp `gdpt2018.py`.

2. **3 trụ cột dựng hình (khóa luồng `kb.luong` do `xacDinhLuong_` quyết định MỘT lần):**
   * **Hình phẳng chuẩn (v94, mặc định bài hình PHẲNG):** AI chỉ viết `kb.hinh_phang_chuan` (cấm tọa độ / mã Manim) → `giai_hinh_phang.py` giải tọa độ, kiểm mọi mệnh đề (`HP_*`) → vỏ `KhungHinhHoc` (`NoiDungHinhPhang`) + `OutroTomTat`, lớp hình Manim `HinhPhangChuan.py` ghép trong suốt vào T2.
   * **Hình không gian chuẩn + Lego & Manim 3D:** AI viết `kb.hinh_khong_gian` → `giai_hinh_khong_gian.py` / `lego.py` tính + kiểm (`KG_*`, `CAM_*`) → `KhungHinhHoc` (`SanKhauKhongGian`) + `OutroTomTat`. Bài hình không gian dựng T2 bằng Manim 3D (`manim_hinh.py`, không có `khongGian`) cũng đi qua duy nhất vỏ `KhungHinhHoc` + `OutroTomTat` (`khung_hinh_hoc_du_phong` trong `chuanbi.py`), không còn fallback giao diện cũ.
   * **Thực tế & Xác suất (v91→v99.1):** LUÔN dựng bằng Khung 4 tầng (`Khung4Tang` + `OutroTomTat`). Sân khấu chọn một lần bởi `chonSanKhau_` ↔ `chon_san_khau`: 8 khuôn 3D / sân khấu 2D (`rut_mau`, `so_do_cay`, `luoi_bayes` lớp 12, `cot_phan_phoi`, `kinh_te_do_thi`, `so_do_2d`, `tang_truong`, `tu_duy_dai_so`) / `lego_3d` / `tu_sinh_svg` (hộp cát AST + kiểm thẩm mỹ, vá tối đa 2 lần, hỏng → `tuSinhHong`). Máy tính MỌI con số (lệch đáp án → `XS_SAI_DAP_SO`).
   * **Khóa chốt 1 tuyến duy nhất:** Không còn đường fallback về giao diện cũ trong `Video.tsx`/`chuanbi.py`/`dung-video.yml`. Trong `kiem_tra_de_chu_truoc_render.mjs`, nếu Chromium chạy mà đo được `0` hộp `data-va-cham` → trả `dat: false` với mã lỗi `GIAO_DIEN_CU_KHONG_HOP_LE`.

3. **Khung 4 tầng (mọi luồng ngắn, 45–55 s):** `kb.khung4tang = {de_ghim, buoc[{khi_noi, nhan, tieu_de, mau, du_kien, the}], san_khau | canh_3d_vector, theme}`; `khi_noi` là mốc theo LỜI (không ghi giây), `chuanbi.py` đổi sang giây; mọi bước gắn một cảnh lời đọc (Hình ↔ Tiếng 1-1); `moc_cong_bo`/`khoa_dap_an` khóa mọi kết quả ≥ lúc giọng đọc ra đáp số; ô ghim không lộ nghiệm (`che_dap_an_ghim`). Intro móc câu + Outro tóm tắt (CTA thông minh) + Đối chiếu Hình ↔ Đồ thị. Vùng an toàn TikTok `SAFE_ZONE_TIKTOK`: Top ≥ 11 % (y ≥ 212), Right ≥ 12 % (x ≤ 950), Bottom ≥ 18 % (y ≤ 1574), trái = phải = 12 % (x ≥ 130); T1 212-398 | T2 398-1046 | T3 1046-1472 | T4 1472-1574, rộng 820, tâm 540. Phông MỘT họ `Be Vietnam Pro` (`theme.ts`, KaTeX dùng chung). Nền theme `deep_ocean | cosmic_indigo | emerald_studio | warm_slate | blueprint` (`chon_theme`). Âm thanh: nhạc 3 preset tự tổng hợp (`nhac_nen_v98.py`, -19 dB dưới giọng), giọng Gemini `mot_lan` + fallback `edge-tts`. Tránh `filter: blur(...)` lặp theo phần tử và `<feTurbulence>` toàn màn hình trong `src/`. Hiệu ứng v100.x bật/tắt tại `cauHinhTinhChinh.ts`.

4. **Ảnh bìa (v101.1):** MỘT composition `AnhBia` (`<Composition>`, chụp `npx remotion still AnhBia out/bia.png --frame=<props.bia.khung>`; BP5 và `dang_video.py` đọc `out/ID_bia.*`). Nhận theme bài (`khung4tang.theme`), huy hiệu dạng bài, dấu `?` nổi bật, nội dung chính trong `SAFE_ZONE_TIKTOK`, không blur nặng; props cũ giữ nguyên (tương thích ngược).

5. **Model Động v98.2 — KHÔNG ghi cứng tên model:** `ListModels` lọc model văn bản → bỏ trùng snapshot → xếp hạng chế độ `nang` (pro mới nhất → flash → *-latest → flash-lite; giải toán / kịch bản / Lego) | `nhe` (flash trước; kiểm duyệt, sửa nhanh). Node `model_gemini.cjs` ↔ Apps Script `danhSachModel_` / `layModelSong_` phải khớp (`test_model_gemini.cjs`). ListModels lỗi → `MODEL_CHUAN_DU_PHONG_`. 404 nhớ theo cặp (model, key) tới hết ngày PT; 403 chặn model 12 giờ; kho key `GEMINI_KEYS_GITHUB` ưu tiên. Biên kịch: `MODEL_BIEN_KICH` trống = pro mới nhất, `SUY_NGHI_BIEN_KICH = high`.

6. **BP0 → BP1 → BP2 sáng tạo & chống sai:** `chonMang_` chọn mảng THIẾU NHẤT trong 20 đề gần nhất (`THUC_TE | XAC_SUAT | HINH_PHANG | HINH_KHONG_GIAN`; `TY_LE_MON` thắng), chặn đề SGK (`laDeSgkNhamChan_`, đề Zalo không qua), hợp đồng hình lưu `[hop_dong]{json}` trong `yeu_to_tu_duy`. BP1 `khoaNgoNhanDe_` + kiểm hai chiều `kiemHaiChieu_` (ngưỡng tuyệt đối). Evergreen: `veSinhKb_` ↔ `evergreen.py` gỡ năm sinh / năm thi. Auto-fix hình thức `tuSuaHinhThuc_` (tắt `AUTO_FIX_KICH_BAN=TAT`); `phanLoaiLoiCung_` chỉ giữ lỗi cứng.

7. **Kiểm duyệt, Auto-Heal & Lịch đăng:** Cửa kiểm duyệt: đo bố cục + AI nhìn hình (`kiem_duyet.mjs`) → kiểm MP4 → **Mắt thần 3×3** (`mat_than_3x3.py`; tắt `MAT_THAN_3X3=TAT`; không chạy được thì không chặn) → AI chấm cuối (`kiem-tra-video.yml`). Chỉ `DA_DUYET` mới vào hàng đăng. **Auto-Heal** (`xuLyTuSuaMatThan_`): CHỈ lỗi cứng `LOI_TU_SUA_` (`cat_chu chong_chu latex_tho ma_tho so_cat lo_dap_an t2_trong hinh_dung_im lech_pha tu_sinh_hong`) → `traVeSuaKichBan_` → BP2 sửa → BP3 dựng lại; trần `TRAN_TU_SUA_ = 2` chung với `xuLyKiemDuyetBoCuc_`; hết lượt → giữ CHO + ảnh lưới Zalo, `/duyet` để mở. Tắt: `TU_SUA_MAT_THAN=TAT`. Bộ não quét lịch đăng mỗi 5 phút (giờ VN 11:30 & 19:30), giữ chỗ 2 pha (`dang_cho`), lưu kết quả theo nền tảng. BP5 (`dang-video.yml`) là đường đăng DUY NHẤT. Video `-10P` chỉ đăng **YouTube** (nén < 44 MB).

Tên kênh lấy từ `phong_cach.json → thuongHieu.ten` (Story Math), dùng chung cho Remotion, BP2, Apps Script và metadata khi ghép MP4. `src/khung4tang/KhoaThuongHieu.tsx` gắn dấu trong vùng an toàn (`chuyenMuc()` tách `Tư duy Xác suất`, `Hình học Không gian`, `Tư duy Hình học`, `Toán Thực tế`) và tái sử dụng cho cả nhánh `HINH_PHANG` (`NoiDungHinhPhang`) lẫn `HINH_KHONG_GIAN` (`OutroTomTat` bỏ nút đỏ `"ĐĂNG KÝ KÊNH!"`). Mọi lệnh `ffmpeg` xuất MP4 (`ghep_khuc.mjs`, `dung-video.yml` ghép Manim/nén > 44 MB, `dang_video.py`) đều ghi đủ `-metadata artist/copyright/comment`. Shorts THUC_TE chỉ dùng đồ thị thuần khi đề thuộc danh sách tài chính/tăng trưởng và không có vật thể hoặc đơn vị không gian. BP3 kiểm lại kịch bản cũ trước TTS (mã thoát `42`) và trả lỗi hình về BP2 trước bundle.

## 4b. NÂNG CẤP v101.2–v101.6 (tóm tắt)

* BP1/BP2 dùng Gemini `responseSchema` và thử lại cùng model ở chế độ `application/json` khi HTTP 400 liên quan schema.
* BP3 tạo props ước lượng bằng `chuanbi.py --props-soi-chu` và đo 4–6 frame Remotion trước TTS/MP4.
* Collision Gate chuyển `DE_CHU`/`TRAN_KHUNG` kèm cặp nhãn về Auto-Heal bố cục. Lỗi khởi chạy Chromium chỉ cảnh báo.
* `npm run kiem-tra` chạy Chromium trên mẫu Koch. `ci_smoke_test.mjs` truy vết sparse-checkout từ workflow và lệnh npm.

* `src/khonggian/`: phân cấp nét (liền/đứt/phụ) và làm nổi mặt phẳng trong động cơ không gian.
* `ve25d.py`: mở rộng bộ hàm vẽ cho mọi dạng đề, chặn dựng MP4 nhúng trong hình.
* BP2: Hợp đồng hình cũng áp dụng cho đề Zalo.
* `tuSinhHong` chặn sớm, trước `bundle` / `dung_khuc` (không đổi thứ tự bước).
* Shorts `THUC_TE`: BP2 kiểm dữ liệu sân khấu, Python kiểm nét SVG và dừng trước bundle khi dựng hình hỏng. DOM đo hình nhìn thấy trong T2 ở các khung giải. Mắt thần và BP4 phải xác nhận hình trên ảnh. Lỗi `t2_trong` trả về Auto-Heal, hết lượt giữ CHO. Đường lui `tu_duy_dai_so` chỉ áp dụng ngoài luồng này.
* **BP2 3 cửa cứng (v102.2, thay v102.1):** `locCuaCungBP2_` / `CUA_CUNG_BP2_RE_` (`NangCao.gs`) áp ở vòng kiểm tĩnh, Pre-flight và cảnh giải thích (`BoPhan1.gs`). CHỈ loại bài khi: (1) hỏng cấu trúc hoặc bộ giải hình HP_*/KG_* không dựng được (BP3 `kiem_hinh_truoc_tts.py` chặn cùng mã); (2) đáp án cuối sai sau chuẩn hóa `dapAnKhopToan_` (2/3 = rac{2}{3} = 0,67); (3) AI `loi_giai <= 3` hoặc tổng `< 70%` (`TIEU_CHI_CUNG_KB_ = {loi_giai: 4}`, `MUC_DAP_UNG_KICH_BAN` trần 70). `de_bai`, `bam_de`, `dap_an` (AI), `doi_chieu_canh`/`lech_ban_chat`, `quy_tac_hoc`, `ke_chuyen`, `nhieu_canh`, TEX_*, MA_THO_*, t2_trong, KB_CUT_CONG_THUC, HINH_THIEU_DIEM_*, PHEP_TINH_SAI, vi phạm lớp nhẹ (`laViPhamLopNhe_`) chỉ là cảnh báo. Tự vá: `tuChenToanCanhKG_` (KG thiếu/1 bước), `tuSuyDinhGocHinhPhang_` (đỉnh gốc từ đề). `khoaScript_()` thay `LockService` trực tiếp (Node vm). Nghiệm thu: `node scripts/nghiem_thu_bp2_v102_2.cjs`, test `scripts/test_v102_2_cat_cong.cjs`. Quy trình mỗi bài: Sinh -> kiểm tĩnh 0-API -> [sửa 1 lần nếu còn cửa cứng / TeX] -> AI chấm 1 lần -> Đậu/Bỏ. Trường `thu_lai {phep_thu, loi_doc}` bắt buộc ở schema, `chotThuLaiTuSchema_` chèn cảnh thử lại tất định. `veSinhVanBanKb_`/`khuLapVanBan_` (↔ `dao_dien_2b.khu_lap_van_ban`) khử lặp sau mỗi lượt AI. `hop_bi` chỉ khi đề có bi thật (`laDeCoBi_` ↔ `du_phong_t2.la_de_co_bi`; JS dùng biên từ tiếng Việt, KHÔNG `bi` vì khớp nhầm "biết"), còn lại mảnh trung tính.
* **Hình học hạ cánh mềm (v102.1):** `CAM_MAT_MOC`/`CAM_DE_GIO` chỉ cảnh báo, camera rơi về `toan_canh` (`tuSuaKhongGian_` ↔ `thoi_gian.lich_khong_gian`); ký hiệu tia `"Ax"` hợp lệ khi đường qua A đã dựng (`ten_duong` hoặc tiep_tuyen/song_song/vuong_goc/phan_giac), ngược lại `HP_DUNG_LOI` tường minh.
* **Cầu dao BP2 (v102.1, `BoNaoDieuPhoi.gs`):** 1 khóa `BP2_CAU_DAO`; 5 bài BP2 trượt liên tiếp hoặc quỹ key < 20% -> hoãn giao BP2 3 giờ (key hồi >= 25% / sang ngày mới thì tự mở), 1 tin Zalo; reset khi có bài đậu; `/mobp2` mở tay. BP4/BP5 không bị chặn. Test: `scripts/test_kien_truc_bp2.cjs` + `.py`.
* Auto-Heal (`xuLyTuSuaMatThan_` / `xuLyKiemDuyetBoCuc_`, gồm `hinh_nho`/`tran_day`/`nhan_de` & `bo_cuc_loi`): khóa trần chung **tối đa 1 lần dựng lại/bài** (`TRAN_TU_SUA_ = 1`) để tránh đốt slot GitHub Actions.
* CI: cache npm/pip/Chromium Remotion (khóa theo phiên bản + `package-lock.json`); `.gitattributes` ép `eol=lf`.
* `npm run kiem-tra` gộp tsc + test Node + `python -X utf8` test_v99_1 / test_v99_2.

* Shorts XAC_SUAT mô tả thao tác trong `buoc[].hanh_dong` (`pha`, số bi đỏ `do` cho từng trường hợp). `xac_suat_dong.py` tính số cách và xuất pha theo mốc lời. Ba bước liên tiếp giữ nguyên hình học T2 hoặc quá 12 giây đứng hình là lỗi cứng `hinh_dung_im`. Đáp án ISO dừng ở `DAP_AN_NGAY`.
* **Pre-flight Gate (v102.0):** `congLocSomBP2_` (BP2 `.gs`) ↔ `cong_loc_som` (đầu `chuanbi.py`, mã thoát `42`, chỉ luồng ngắn `Khung4Tang` `THUC_TE`/`XAC_SUAT`, bỏ qua Hình học & `-10P`) chặn sớm ngoặc/lệnh TeX hỏng, lộ mã TeX ở ô text thường, thiếu hình T2 và lệch đáp án trước `bundle`/render; đồng bộ hàm bóc TeX → Unicode cắt biên từ ở `.gs` / Python / TS.
* **Vận hành rảnh tay (v102.0):** `kiemVaDonScriptProperties_` tự dọn `Script Properties` hằng ngày (03:00) và ngay khi vượt **35/50** khóa; `donDaXong_` lưu trữ dòng `LOI` > 48h & `CHO` > 72h; điều phối sản lượng theo chỉ tiêu video ĐẠT/ngày (`CHI_TIEU_VIDEO_DAT_NGAY = 3`) kèm tỷ lệ đạt lần 1 (`%`) & top 3 mã lỗi trong báo cáo Zalo 21:00.
* **Hình học 4 tầng (`KhungHinhHoc`, Tiến trình 3):** dùng chung `src/hinhhoc/KhungHinhHoc.tsx` + `NenBanVeHinhHoc` (`blueprint` cho `HINH_PHANG`, `deep_space_blueprint` có lưới phối cảnh cho `HINH_KHONG_GIAN`, 100% KaTeX trong `SAFE_ZONE_TIKTOK`, khóa thương hiệu `Story Math` trên T2 & Outro bỏ nút đỏ).
* `HINH_PHANG`: Manim `HinhPhangChuan.py` chỉ vẽ hình/nhãn/số đo nền trong suốt (`-t` VP9 `yuva420p`) khít T2; đồng bộ schema `loai_yeu_cau` (`tinh`/`chung_minh`), `dong_giai[]`, `ket_qua_chip`, tương thích ngược 100% kịch bản cũ.
* `HINH_KHONG_GIAN`: ép quy trình 3 pha (`Pha 1` lưới sạch chưa vẽ sẵn → `Pha 2` dựng từng nét → `Pha 3` tô mặt phẳng & vẽ đường/điểm phụ) trên sân khấu 3D nền trong suốt; vá KaTeX/phụ đề gọn & bỏ đoạn đọc Oxyz đứng hình; thêm `phong_cach.json` vào các job `sparse-checkout` kèm fallback `'Story Math'`.
* **Nâng cấp Hình học + SFX + Tự học 2 tầng + CI Smoke (Tiến trình 4):** `KhungHinhHoc.tsx` dùng thẻ kính HUD T1 tích hợp header `Story Math` + badge `TÍNH`/`CHỨNG MINH`, tách tiếng Việt thẳng + KaTeX (`VanBanToan`), tự trích `Cho:` cho `HINH_KHONG_GIAN`, ngoặc góc CAD + Visual Beat ở T2, T3 chống hộp rỗng + thanh pha trái + chip trung gian + chấm tiến trình, Intro khử lặp tag & Outro cân đối.
* **Động cơ SFX (`src/amthanh/DongCoSfx.tsx` + `public/sfx/{draw,pop,whoosh,trap,ding}.wav`):** phát theo sự kiện với âm lượng cố định `0.14–0.18` và cooldown cứng `>= 3.5s`; prompt Hình học dẫn tư duy ngược & giới hạn tối đa 1 câu dí dỏm 10–15 chữ ở Hook/Bẫy.
* **Tự học 2 tầng & CI Smoke:** `mau_vang/` (lệnh Zalo `/hay <ID>`, bốc 1 mẫu vàng cùng chuyên mục làm few-shot) + `bai_hoc_edit.json` & `scripts/tu_hoc_edit.py` (nén `<= 8` luật/chuyên mục khuôn `[Tránh] ... -> [Làm thay] ...`, cờ `can_khoa_bang_code` khi `>= 3` lần, tự xóa quá 14 ngày); `scripts/ci_smoke_test.mjs` + `.github/workflows/ci-smoke-test.yml` tự kiểm tra khi push lên `master`.
* **Chốt thẩm mỹ Hình học & Audio Mastering (Đợt 1):** `KhungHinhHoc.tsx` giữ `gap >= 10px` và sàn `>= 24px` cho dòng `Yêu cầu:` (tối đa 2 dòng), chống rớt ký tự đơn mồ côi (`\u00A0`) ở `Cho:`, rút gọn chip T3 còn `vế trái = kết quả chốt` (`rutGonChipTex`), `IntroMocCau.tsx` chuẩn hóa `"THI KÌ"` → `"THI HỌC KÌ"`; `src/khonggian/` giới hạn scale xoay mặt đáy `<= 92%` khung CAD, hiện nhãn `O` đồng bộ chấm tâm đáy và đẩy nhãn điểm phụ (`H`) thêm `12px`.
* **Từ điển đọc Toán TTS (`scripts/tu_dien_doc_toan.py`):** tích hợp vào `chuanbi.chuan_hoa_doc` (không ảnh hưởng phụ đề `hien_phu_de`) để đọc tự nhiên khoảng cách `d(M,(SBD))`, phân số căn `\frac{a\sqrt{6}}{3}`/`a√6/3`, góc/tam giác/quan hệ hình học & tổ hợp/xác suất; kiểm chứng bằng `scripts/test_audio_mastering.py`.
* **Auto-ducking & `-14 LUFS` (`scripts/nhac_nen_v98.py`, `src/Video.tsx`, `dung-video.yml`):** tự động hạ nhạc nền `-16` đến `-18 dB` (mặc định `-17 dB`) khi có giọng đọc, nhích nhẹ ở khoảng nghỉ & Outro; hậu kỳ `ffmpeg loudnorm` (`I=-14:TP=-1.5:LRA=11`) qua `nhac_nen_v98.py --chuan-hoa-lufs` có fallback an toàn cho `--gia-lap`.
* **Kho 16 mảnh ghép SVG + Auto Cover + Bình luận ghim (Đợt 2):** `scripts/kho_manh_svg.py` cung cấp 16 hàm vẽ vector đồng bộ màu từ `phong_cach.json` (5 người que Story Math, 6 mô hình `THUC_TE`, 5 mô hình `XAC_SUAT`), tích hợp trực tiếp vào hộp cát `scripts/tu_sinh_svg.py` (giữ nguyên luật chặn `TS_*`) và khai báo `sparse-checkout` ở các workflow liên quan (`bo-phan-1.yml`, `viet-kich-ban.yml`, `dang-video.yml`); `PromptKichBan.gs` gợi ý ưu tiên lắp ghép sẵn cho `THUC_TE`/`XAC_SUAT`.
* **Auto Cover Frame & Bình luận ghim biến thể (non-blocking):** `scripts/chuanbi.py` (`chon_moc_cover`, `trich_anh_bia_tu_dong`, cờ `--trich-cover`) trích `cover_<ID>.png` bằng `ffmpeg` ở mốc cao trào cuối job `ghep` của `dung-video.yml` (tự bỏ qua khi `--gia-lap` hoặc lỗi); `PromptKichBan.gs` + `DangVideo.gs` + `scripts/dang_video.py` hỗ trợ trường tùy chọn `binh_luan_ghim` (`<= 180` ký tự, lọc sạch & Evergreen) tự đăng qua `commentThreads.insert` dạng non-blocking sau khi upload YouTube.
* **Kiểm thử Đợt 2:** `scripts/test_kho_manh_svg.py` (tích hợp vào `scripts/ci_smoke_test.mjs`) kiểm chứng đủ 16 mảnh trong hộp cát, Auto Cover Frame và bình luận ghim; xuất lưới duyệt mắt 4×4 tại `out/san-pham-mau/manh_ghep_svg_preview.png`.
* **Gia cố toàn tuyến GitHub Actions & Zero-Downtime Shield (Đợt 3):** Chuẩn hóa `timeout-minutes` (BP0/1/2/4/5 `<= 20`, BP3 `<= 45`), khóa `cancel-in-progress: false` ở BP3–BP5, bổ sung `ffmpeg`/`scipy`/`pillow` đồng bộ Ubuntu, vá thiếu `khung4tang_v95.py`/`khung4tang_v98.py` ở `sparse-checkout` BP1–BP2 và `!public/sfx/*.wav` ở `.gitignore`.
* **Callback lỗi + Retry/Backoff + Lưới CI 4 lớp:** Mọi workflow BP0–BP5 đều gửi `run_url` & `lan_giao` khi sập (`always`/`failure`) với `curl --retry 3 --retry-delay 5 --retry-all-errors` + backoff tăng dần (cùng `rclone --retries 3` & `goi_http_retry` trong `dang_video.py`); `scripts/ci_smoke_test.mjs` soi tự động import đệ quy vs `sparse-checkout`, YAML/an toàn, khớp `inputs` `.gs` ↔ `.yml` và bẫy `.gitignore`.
* **Cảnh báo quỹ API < 20% & Checkpoint dựng video:** `KhoKey.gs` (`khoCanhBaoQuyKeyThap_`, gọi từ `khoGhiNhanLoi_` & `BoNaoDieuPhoi.gs`) gửi 1 tin Zalo/ngày PT khi tỷ lệ key sống `< 20%` kèm giờ reset; `scripts/chuanbi.py` + `dung-video.yml` lưu/tái dùng `out/<ID>/checkpoint.json` cho chặng TTS, Manim và Audio Mastering.
* **Phân tích YouTube Analytics hàng tuần (Đợt 4):** `scripts/phan_tich_youtube.py` chạy độc lập qua `.github/workflows/phan-tich-tuan.yml` (Chủ nhật 20:00 giờ VN, không can thiệp BP0–BP5), quét video đăng 7–30 ngày gần nhất (`averageViewPercentage`, tỷ lệ giữ chân 3 giây đầu nếu API trả về, dự phòng `views` + `likes/views`), thoát sạch mã `0` kèm hướng dẫn cấp quyền khi thiếu scope Analytics, chấm điểm & gửi Top 2 bài/chuyên mục về Zalo kèm lệnh `/hay <ID>` vào `mau_vang/`; kiểm thử giả lập tại `scripts/test_phan_tich_youtube.py` (tích hợp `ci_smoke_test.mjs`).
* **Thông tuyến BP2 & Tự cứu Tầng 2 (Việc 1):** `chonSanKhau_` (`SanKhau.gs` ↔ `khung4tang_v96.py`) siết khớp rõ 8 khuôn 3D, đề `THUC_TE` không khớp đi thẳng `tu_sinh_svg`; gặp `KHUNG4TANG_3D_RONG`/`t2_trong`/`hinh_dung_im` chỉ gọi AI sửa tối đa 1 lần (kèm khung mẫu `kho_manh_svg` < 15 dòng) rồi tự cứu 0-API qua `scripts/du_phong_t2.py` (gắn cờ `tu_cuu_t2: true`, hiện hình ngay từ cảnh `de_bai`, chốt cuối ở `chuanbi.py`, đủ `sparse-checkout` BP1–BP3).
* **Tự vá TeX & Đồng bộ đáp số `dap_an`:** `suaCuPhapTex_`/`vaCuPhapTexKb_` ↔ `va_cu_phap_tex`/`va_cu_phap_tex_kb` tự cân ngoặc, dọn đuôi lệnh vỡ (`\te`, `2\text{`, `|\color{#...}...`), bóc `\text{}` thuần Việt và cấm cắt ngang lệnh/ngoặc trước khi kiểm `TEX_LENH_CUT` (trần sửa AI TeX <= 1); `dongBoDapSoCanhDapAn_` ↔ `dong_bo_dap_so_canh_dap_an` tự điền đáp số chốt vào `noi_dung_man_hinh` cảnh `dap_an` & thẻ bước cuối.
* **Bấm 1-lần `chot.bat` & Kiểm thử Việc 1:** thêm `chot.bat` (chạy `npm run kiem-tra` + `ci_smoke_test.mjs`, chỉ commit/push khi `0 hỏng`) và `scripts/test_viec1_tu_cuu.py` (đưa vào `npm run kiem-tra`).
* **Khắc phục triệt để lỗi thị giác 3 chủ đề (Việc 2):** khóa độc quyền 1 sân khấu T2 & Outro (`SanKhauTuSinh` tắt lớp tiến trình dự phòng khi có `tu_sinh_svg` hợp lệ, chuyển lớp cùng nhóm nối tiếp 5 khung không đè chữ, phóng +15% giữ lề `>= 48px`); `TangTieuDe` căn `flex-start` (`paddingTop`/`gap >= 14px`) chống đè `Story Math`; `TangTheGiai` khử trùng thẻ cùng vế trái/nghĩa trong bước (`locTheTrungTrongBuoc`); `ThanhDe` tự mở khóa `= ?` ở bước `KẾT LUẬN` (`boSungDoiDapAn`); dọn dấu câu phụ đề (`lamSachPhuDe`), khoảng trắng trước dấu phẩy (`Toan.tsx`), rác tiêu đề Intro (`lamSachTieuDeIntro`), chống cắt cụt nhãn Outro (`chuanNhanTomTat`) và đẩy nhãn góc 3D (`45°`) dọc phân giác cách mọi nhãn/chấm đỉnh `>= 28px` (`src/khonggian/ve.ts`).

* **Việc 3:** BP5 → BP1 quét từ dòng cuối. BP4 và Auto-Heal chỉ lấy bài từ 3 ngày tuổi khi hết bài mới chờ, quỹ key sống ≥ 40% và còn suất trong trần 5 bài/ngày VN.
* BP4/BP5 tiếp tục chạy khi kho đệm cho BP0–BP3 ngủ theo chỉ tiêu ở mục 2. `/trangthai` hiển thị cả tồn cũ chờ dọn.
* BP4 đạt vào `CHO_DANG`. Hết lượt Auto-Heal thì đưa MP4 lỗi vào Thùng rác, giữ mã lỗi và dòng đề.
* `/donsheet` và lịch dọn lưu `DA_DANG` quá 7 ngày theo tháng đăng, lỗi đã dọn MP4 quá 2 ngày vào `LuuTru_Loi`. `LUU_TRU` giữ mã băm chống trùng.
* Kịch bản trên 8.000 ký tự lưu dưới `VideoAI_KhoKichBan` với con trỏ `DRIVE_JSON:`. Bộ đọc hỗ trợ JSON thô và ID Drive cũ.
* **Xử lý lỗi `DOC_DE` tự động & `/xulyloi`:** `layDanhSachFileIdDriveTuDong_` đọc đủ 3 nguồn (RichText + `getRuns()`, `=HYPERLINK`, URL trần/`DRIVE_JSON:`), `phanLoaiLoiDong_` tách dứt khoát `XOA_KHONG_SUA_DUOC` (xóa tài nguyên Drive trừ `tapIdBaoVe`, lưu `LuuTru_Loi` + `LUU_TRU` `LOI_KHONG_SUA_DUOC`, xóa dòng khỏi `DOC_DE` + quét MP4 mồ côi) và `BAT_BUOC_SUA` (xóa MP4 hỏng, giữ JSON nếu đẩy `CO_KICH_BAN`, gắn `[TU_SUA:x/y]` với trần 1 cho lỗi hạ tầng tạm BP3 và BP1/BP2, đẩy `CHO_GIAI`/`CHO_KICH_BAN`/`CO_KICH_BAN`); lỗi quyền sở hữu DriveApp > 1 lần gắn `[BO_QUA_XOA_MP4]` vẫn lưu trữ không lặp. `dung-video.yml` chạy kiểm tra chuyển động + Mắt thần 3×3 TRƯỚC khi đẩy Drive và xóa MP4 hỏng trên runner.
* **Kiến trúc BP2 2 pha Script-First & Single Source of Truth Schema:**
  - **Một nguồn chân lý Schema duy nhất:** `schema/kich_ban_bp2.json` định nghĩa chuẩn `pha_2a`, `pha_2b`, `pha_2b_anh_xa` và enum dùng chung cho Node (`goi_gemini.js`, `chay_bp1.js`), Python (`scripts/dao_dien_2b.py`, `scripts/chuanbi.py`) và Apps Script (`BoPhan1.gs`, kiểm đồng bộ tự động trong `scripts/ci_smoke_test.mjs`).
  - **Pha 2A — Biên kịch sư phạm thuần** (`taoPromptPha2A_` + `schemaPha2A_`, model `nang`, `SUY_NGHI_BIEN_KICH = high`): chỉ nhận đề bài, 2 cách giải BP1, 1 mẫu vàng cùng chuyên mục (`mau_vang/`) và tối đa 5 luật từ `bai_hoc_edit.json`; sinh lời giảng 45–55s (tư duy ngược cho Hình học, 1 bẫy `bay`, bắt buộc `thu_lai` cả lời đọc & màn hình, `binh_luan_ghim` Evergreen, `mo_ta_minh_hoa` tiếng Việt), cấm viết mã SVG hay tự đếm xác suất tay.
  - **Pha 2B — Đạo diễn hình ảnh & đóng gói dữ liệu** (`daoDienPha2B_` + `scripts/dao_dien_2b.py`, Python là chính + model `nhe` khi cần ánh xạ): `XAC_SUAT` tính chính xác `n(Ω)`, `n(A)` & trường hợp thuận lợi bằng `scripts/xac_suat_dong.py`; `THUC_TE` ưu tiên 16 mảnh ghép `scripts/kho_manh_svg.py` / sân khấu 2D-3D (cấm khối hộp cho bài tiền bạc) + chốt tự cứu `scripts/du_phong_t2.py`; `HINH_PHANG` & `HINH_KHONG_GIAN` giữ chuẩn 3 pha dựng nét và `khung_hinh_hoc_du_phong` (Manim 3D). Giữ tương thích ngược 100% kịch bản cũ (`BP2_HAI_PHA=TAT` để tắt).
* **Kiến trúc kiểm duyệt 3 cửa chuẩn, trần sửa thống nhất & tự xả kho 72h (Đợt 3):**
  - **3 cửa kiểm duyệt chuẩn (bỏ bước trùng):** (1) **Cửa 1 (Tĩnh, 0 API)** `cong_loc_som` trong `chuanbi.py` chặn lỗi TeX, thiếu hình, sai đáp án ngay đầu tuyến; (2) **Cửa 2 (1 lần mở Chromium duy nhất trước TTS)** `scripts/kiem_tra_de_chu_truoc_render.mjs` gộp đo DOM của `kiem_duyet.mjs` (`DE_CHU`, `TRAN_KHUNG`, `TEX_THO`, `KATEX_LOI`, `t2_trong`, `hinh_dung_im`, `thuong_hieu`) — bỏ hẳn bước mở Chromium lần 2 `kiem_duyet.mjs` trong `dung-video.yml`; (3) **Cửa 3 (1 lần AI hậu kiểm duy nhất)** `scripts/mat_than_3x3.py` quét lưới 3×3 kèm chấm 8 tiêu chí `hau_kiem`, chặn & xóa MP4 hỏng trên runner trước khi đẩy Drive; bài đạt qua Cửa 3 đi thẳng `CHO_DANG` trong `BoPhan2.gs` mà không gọi AI BP4 lần 2.
  - **Trần sửa duy nhất & gói `scripts/khung4tang/`:** Khóa chung `TRAN_SUA_BP2 = 1`, `TRAN_SUA_BP3 = 1` trên `BoPhan1.gs`, `NangCao.gs` (`TRAN_TU_SUA_`, `TRAN_BO_CUC_`, `soLanSua*`) và `BoNaoDieuPhoi.gs` (`BO_NAO_.thuLai = 1`). Gom `khung4tang_v93..v99.py` vào gói chính `scripts/khung4tang/` (`moc_thoi_gian.py`, `san_khau.py`, `kiem_tra.py`) và giữ 5 tệp cũ làm wrapper re-export tương thích ngược (đủ `sparse-checkout`).
  - **Cân tải BP0–BP5, chống kẹt khóa & xả kho 72h:** BP0 sinh theo lô 2–3 đề/lượt (`tinhSoDeLoBP0_` → `sinh_de_gh.js` xoay đều mảng qua `chonMang_`) khi hàng đợi nóng `< 4–6` & quỹ key `>= 25%` (tuyệt đối không tính `CHO_DANG`/`CHO_DUYET` vào phanh chặn). Giữ `nhipBoNao_` siêu nhẹ (`< 30s`, không chạy `xuLyLoiDocDe_`/`donDaXong_`/`doVaSuaVideoCuTrenDrive_` trong nhịp 5 phút). `xaKhoChoDuyet_` tự duyệt bài `>= 90%` & 0 lỗi cứng sang `CHO_DANG`; bài chờ duyệt tay `> 72h` không có `/sua` gửi Top 5 qua Zalo và lưu trữ sang `LuuTru_ChoDuyet`. Báo cáo Zalo 21:00 (`taoBaoCaoSucKhoe_`) tách riêng 3 dòng: (1) Tỷ lệ đậu BP1, (2) Tỷ lệ đậu BP2 lần đầu, (3) Lỗi hạ tầng (Drive / GitHub Actions) không gộp vào lỗi sản xuất video.
* **Kiểm toán thị giác phiên 3 (28/11):** `Root.tsx` đánh dấu mẫu Studio `khung4tang.laMau`; `Video.tsx` gỡ mẫu khi inputProps của bài thật thiếu khóa (Remotion trộn defaultProps) và `chuanbi.py` luôn ghi `khung4tang: null` → hình phẳng không còn T3/chip/phụ đề của mẫu "4 dây cáp", phụ đề HP dựng từ lời cảnh. `AnhBia.tsx`: lưới dọc cố định trong SAFE_ZONE (huy hiệu 212–296 | tiêu đề 318–614 cỡ theo số dòng `chonCoTieuDe` ≤ 3 dòng | ô kính 640–1320 chỉ cắt vùng T2, thu 92%), trang trí XS chỉ xúc xắc + `P = ?` ở góc. Dấu nước `KhoaThuongHieu viTri="nuoc"` trôi DỌC lề trái x 40–110 (ngoài nội dung). Phụ đề: `coTheNgatPhuDe` (`chu.ts`) ↔ `TU_GHEP_PHU_DE`/`TU_NOI_KHONG_CUOI` (`chuanbi.chia_phu_de`) không tách từ ghép, không treo toán tử/hư từ; phụ đề Khung4Tang chung lớp chuyển hồi với T3/T4. T1 Hình học: `'; '`, đuôi chữ dính cụm toán (`cumSau`/`duoi`), `rutDapAnYeuCau` bỏ lặp "E =" + mệnh đề "với…"; chip `rutGonChipTex` bỏ bổ nghĩa "đường tròn/đường kính/tại/với". `ve25d.so_vn` (không dùng `re` — hộp cát chỉ cho `math`) đổi số thập phân nhãn sang dấu phẩy. Camera `ep_mep_mat` nghiêng `NGHIENG_EP_MEP = 12°`, nhãn 3D cách nhau ≥ 6 px; điểm trên cạnh khối hiện sau cạnh mang nó (`thoi_gian.py`); nhãn hình phẳng thêm vòng đẩy 1,35x (`bo_cuc.dat_nhan`). CTA Outro hình phẳng riêng. Cửa 2 thêm khung `Chuyển Intro → Bước 1` (giữ 4–6 khung).
* **Chống lọt lỗi lạ (Whitelist + Default-Delete + TTL 24h) & Dọn MP4 Drive bằng `rclone`:**
  - `BoNaoDieuPhoi.gs` khóa cố định `TRANG_THAI_SONG_HOP_LE`, danh sách ngắn `LOI_HA_TANG_TAM_THOI` (`timeout`, `429`, `502`, `503`, `504`, `rate limit`, `het_key`, `ECONNRESET`, `ETIMEDOUT`, `network`) và `phanLoaiDongLoiMacDinh_`: chỉ cứu 1 lần (`[TU_SUA:1/1]`) cho lỗi hạ tầng tạm; mọi lỗi lạ / hết lượt mặc định `XOA_KHONG_SUA_DUOC` (gắn `[LOI_LA]`), lưu `LuuTru_Loi` + `LUU_TRU`, xóa kịch bản JSON do Apps Script tạo và xóa dòng khỏi `DOC_DE`. Bài treo im lặng (`CHO_GIAI`/`CHO_KICH_BAN`/`CO_KICH_BAN`/`DANG_DUNG`) quá 24h không có run GitHub: lần 1 trả hàng đợi, lần 2 tự xóa (`[LOI_LA_TREO_24H]`). Báo cáo Zalo 21:00 thêm 1 dòng `Lỗi lạ mới tự dọn hôm nay` (tối đa 3 mẫu `[LOI_LA]`).
  - Toàn bộ việc đưa MP4 lỗi/mồ côi vào Thùng rác Google Drive chuyển sang `.github/workflows/don-video-drive.yml` + `scripts/don_video_drive.py` (`rclone lsjson -R --files-only` + `rclone deletefile --retries 3 --drive-use-trash=true`, cấm `--drive-use-trash=false`, dừng an toàn nếu `tap_id_bao_ve` rỗng); ngừng để Apps Script gọi `DriveApp.setTrashed` lên MP4. Hỗ trợ `/donvideoloi thu` (`mocoi`, `dry_run=true`), `/donvideoloi` (`loi`), `/donvideoloi mocoi` (`mocoi`), tự gọi trong lịch đêm ~02:30 VN sau `donDepHotSheetDinhKy()`. Kiểm thử tại `scripts/test_don_video_drive.py` (tích hợp `npm run kiem-tra` và `scripts/ci_smoke_test.mjs`).

## 5. LỆNH KIỂM TRA NHANH KHI CHẠY LOCAL (WINDOWS)

```powershell
# Chạy gộp 7 bước kiểm tra nhanh (tsc + 6 test) - v101.1
npm run kiem-tra
# Kiểm tra lỗi TypeScript toàn bộ dự án Remotion
npx tsc --noEmit

# Mở giao diện xem trước Remotion trực tiếp trên trình duyệt
npx remotion studio

# Chụp nhanh 1 khung hình tĩnh để AI tự kiểm tra bố cục (không render cả video)
npx remotion still Video out/preview.png --frame=60
npx remotion still AnhBia out/bia.png

# Chạy bộ kiểm duyệt bố cục DOM trên props hiện có
node scripts/kiem_duyet.mjs

# Chạy bộ kiểm thử nhanh cảnh 3D / lịch đăng / kịch bản
node scripts/test_luong_hinh_hoc.cjs
node scripts/test_lich_dang.cjs
node scripts/test_kich_ban_canh.cjs
node scripts/test_auto_fix_kich_ban.cjs                 # v91/v92: Auto-fix + khung4tang + khuôn 3D + khóa luồng
node scripts/test_khuon_3d.mjs                          # v92: 8 khuôn 3D (mỗi pha đổi hình, trong sân khấu), chữ trộn toán
python scripts/test_moc_4tang.py                        # v92: mốc bước/thẻ, phụ đề, phát âm, logo theo chuyên mục
python scripts/chuanbi.py mau/loi_qua_dem/the_12.json --gia-lap --props-ra out/v92/the_12/props.json   # 3 bài lỗi qua đêm: the_12 / lon_512 / bia_12
python scripts/test_mat_than_3x3.py                     # v91/v92: lưới 3×3 + kiểm tầng 2 trống / đứng im (không gọi API)
python scripts/test_giai_hinh_phang.py                  # v94: bộ giải, bố cục, nhãn, mệnh đề, GDPT 2018 (+ so khớp JS), Mắt thần hình phẳng
node scripts/test_hinh_phang_gs.cjs                     # v94: prompt, Auto-fix, lỗi cứng HP_* phía Apps Script
node scripts/test_v95_gs.cjs                            # v95: chuẩn Toán, câu rào, thứ tự thẻ, CTA, prompt gọn (ghi out/v95/*/kb_sua.json)
python scripts/test_v95.py                              # v95: phiên âm TTS, thẻ, ô ghim, Outro cùng giọng, 2 bài mẫu 55-70 s, nhạc lo-fi
node scripts/chupKhung.mjs out/v95/hop/props.json out/v95/hop 45,600,1150,1290,1660   # v95: Intro / gập hộp / đồ thị chốt / đáp án / Outro
python scripts/tao_mau_v96.py                           # v96: sinh 4 mẫu mau/v96/ (thẻ 1..10 tái hiện VD261122-153504-0, Bayes, lợi nhuận, đại số + chỉ đạo)
node scripts/test_v96_gs.cjs                            # v96: định tuyến + chỉ đạo, rút mẫu theo giá trị, trần vét cạn, đọc lặp / cụt, lỗi cứng, prompt, tỷ trọng, so khớp Python (ghi out/v96/vd_153504/kb_sua.json)
python scripts/test_v96.py                              # v96: lõi Python 8 sân khấu, bộ mẫu theo biến cố, nhịp, 4 mẫu --gia-lap 55-70 s
python scripts/test_tts_toan.py                         # v96: phiên âm Tổ hợp – Xác suất + giữ v95
python scripts/test_giai_hinh_khong_gian.py             # v97: bộ giải không gian (tỷ lệ vàng, mệnh đề mọi cấu hình, số đo, thiết diện, trượt, lỗi KG_*)
node scripts/test_hlr_khong_gian.mjs                    # v97: nét liền/đứt giải tích = bắn tia dày (24x6 góc), xuyên khối, sau kính, tất định, chống nhấp nháy
python scripts/test_dong_bo_camera.py                   # v97: moc_xoay khớp lời (<= 0,2 s), không rơi / không xoay sớm, CAM_MAT_MOC / CAM_DE_GIO
node scripts/test_hinh_3d_chat_luong.mjs                # v97: mọi góc dừng: đỉnh >= 26 px, nhãn không chồng, SAFE_ZONE, nét = bắn tia, giữ góc không chớp
node scripts/test_v97_gs.cjs                            # v97: prompt hinh_khong_gian, Auto-fix, lỗi cứng, so khớp JS <-> Python
python scripts/chuanbi.py mau/v97/giao_diem_mnp.json --gia-lap --props-ra out/v97/giao_diem_mnp/props.json   # mẫu 1 (mẫu 2: vuong_goc_sa)
node scripts/chup_xoay_v97.mjs out/v97/giao_diem_mnp/props.json out/v97/xoay_frame 2 && python scripts/ghep_xoay_v97.py out/v97/xoay_frame
node scripts/test_v98.mjs                               # v98: căn giữa đối xứng, chiều cao phân số, chống đứng hình thật <= 4 s, không lộ đáp án
python scripts/test_v98.py                              # v98: che ô ghim lộ nghiệm (cả bản làm tròn / nghiệm máy tính)
python scripts/test_nhac_v98.py                         # v98: 3 preset nhạc (BPM, 16 ô nhịp, nối vòng, nhịp phách, chọn theo luồng, -19 dB)
python scripts/test_lego_v98.py                         # v98: bộ giải Lego 6 khối (quan hệ, số đo, KG_*, trang_tri, khớp màu)
node scripts/test_lego_v98.mjs                          # v98: nét khuất nhiều khối = bắn tia, viền trụ, phang_2d, 5 động tác, co_lap, số đọc
node scripts/test_model_gemini.cjs                       # v98.2: lọc ListModels, xếp hạng nang/nhe, snapshot, cache 1 lần/key, 404 theo ngày + gợi ý, so khớp .gs <-> Node (máy chủ giả)
node scripts/test_v98_gs.cjs                            # v98: responseSchema enum + bỏ schema khi 400, tự vá đúng mục lỗi 1 lần, định tuyến, Auto-fix
python scripts/test_v98_3.py                            # v98.3: phiên âm TTS (phụ đề giữ nguyên), cắt lặng + đo lại mốc, nghỉ quanh cảnh, đơn vị cây + bi
node scripts/test_v98_3.mjs                             # v98.3: cây 2/3/4 hộp không chồng nhãn / nút / nhánh
node scripts/test_v98_3_gs.cjs                          # v98.3: prompt 45-55 s + Auto-fix khóa đuôi sau đáp án
python scripts/test_v99_2.py                             # v99.2: ve25d, kiểm thẩm mỹ (chữ / màu / nhãn đè / chồng chữ), theme, vá 2 lần + tuSinhHong, lệch pha, Mắt thần, Evergreen, 2 mẫu
node scripts/test_v99_2.mjs                             # v99.2: nhãn phụ bước không lặp "BƯỚC n" (TS = JS = Python), Intro / Outro mẫu v99_2 không cụt
node scripts/test_v99_2b_gs.cjs                         # v99.2b: chặn model 403 12 giờ (Apps Script + goi_gemini.js máy chủ giả), DOC_DE Flash + trần 3,5 phút + báo đúng nguyên nhân, bai_hoc_rut_ra chuỗi, thử lại lỗi broker
node scripts/test_v99_2_gs.cjs                          # v99.2: 40 lượt BP0 ra đủ 4 mảng, chặn SGK (Zalo không), hợp đồng hình, Koch 10 lần vs vô hạn, Monty Hall, Evergreen JS<->Python, Auto-Heal 1/2/3, lapTuSinh_ 2 lần
python scripts/tao_mau_v99_2.py && python scripts/chuanbi.py mau/v99_2/gap_nhau_xs.json --gia-lap --props-ra out/v99_2/gap_nhau_xs/props.json && python scripts/nghiem_thu_v98.py out/v99_2/gap_nhau_xs/props.json   # v99.2 (mẫu 2: kien_bo_hop)
python scripts/test_v99_1.py                             # v99.1: phiên âm -> ký hiệu, chống lặp số, mốc gắn cảnh, khóa mốc đáp án, nhịp <= 6 s, Outro, hộp cát tự sinh, 2 mẫu
node scripts/test_v99_1.mjs                             # v99.1: 5 theme tương phản >= 7:1, nền theo nhịp bước, xung T2, lớp tự sinh (nhóm thay nhau)
node scripts/test_v99_1_gs.cjs                          # v99.1: bienTheDocSo_ / tuSuaCutCongThuc_, dungTuSinh_, lapTuSinh_ vá 1 lần, gỡ Blender
python scripts/tao_mau_v99_1.py && python scripts/chuanbi.py mau/v99_1/koch_dao.json --gia-lap --props-ra out/v99_1/koch_dao/props.json && python scripts/nghiem_thu_v98.py out/v99_1/koch_dao/props.json   # v99.1 (mẫu 2: gia_ve_parabol)
python scripts/tu_sinh_svg.py mau/v99_1/koch_dao.json   # chạy riêng hộp cát mã tự sinh
python scripts/chuanbi.py mau/v98_3/cay_bayes_3hop.json --gia-lap --props-ra out/v98_3/cay_bayes_3hop/props.json && python scripts/nghiem_thu_v98.py out/v98_3/cay_bayes_3hop/props.json   # v98.3: cây 3 hộp
python scripts/chuanbi.py mau/v98/thap_flycam_oxyz.json --gia-lap --props-ra out/v98/oxyz_thap/props.json   # mẫu Oxyz thực tế 3D (2 tháp + flycam)
python scripts/nghiem_thu_v98.py out/v98/oxyz_thap/props.json   # lưới ảnh nghiệm thu có vạch trục giữa 540 / lề 130-950
python scripts/chuanbi.py mau/v98_1/cay_bayes.json --gia-lap --props-ra out/v98_1/cay_bayes/props.json   # v98.1: cây Bayes dòng chảy (H1/H2 -> 2 đỏ, P = 9/11)
python scripts/nghiem_thu_v98.py out/v98_1/cay_bayes/props.json out/v98_1/bayes_luoi/props.json out/v98_1/thuc_te_2d/props.json out/v98_1/dai_so/props.json   # v98.1: lưới nghiệm thu 4 mẫu
node scripts/test_san_khau_2d.mjs                       # v96: vùng an toàn TikTok 4 cạnh, hook 2 s, chống đứng hình <= 4 s, khóa màu
node scripts/chupKhung.mjs out/v96/vd_153504/props.json out/v96/vd_153504 45,270,330,720,1370,1430,1700 && python scripts/luoi_anh_v96.py out/v96/vd_153504
python scripts/thu_hinh_phang.py mau/hinh_phang/am_vuong_de.json   # v94: giải -> chuanbi giả lập -> Manim 540x960 -> 5 ảnh mốc out/v94/ (~2-4 phút)
node scripts/test_doi_chieu.mjs                         # v93: đối chiếu Hình ↔ Đồ thị (tối ưu đúng, dữ liệu sai -> null), bố cục Intro/Outro
python scripts/chuanbi.py mau/kich_ban_v93_lon_nguong.json --gia-lap --props-ra out/v93/lon/props.json   # v93: đủ trường mới + ngưỡng
node scripts/chupKhung.mjs out/v93/lon/props.json out/v93/lon 36,114,1097,1116,1175,1758              # Intro / đối chiếu đỏ-xanh / Outro
python scripts/chuanbi.py mau/kich_ban_4tang_luc.json --gia-lap --props-ra out/thu_4tang/props.json   # in bảng thời gian từng khâu

# Test nhanh 1 khung hình cuối Manim chất lượng thấp
manim -ql -s scripts/manim_hinh.py <TenScene>
```
## Quy tắc BẮT BUỘC sử dụng Skills
Trước khi viết hoặc sửa code ở bất kỳ hạng mục nào dưới đây, BẮT BUỘC đọc và tuân thủ đầy đủ Skill tương ứng trong `.claude/skills/`, đồng thời ghi 1 dòng "Đã áp dụng skill: <tên>" ở đầu kế hoạch:
- Sửa UI, chuyển cảnh, font, phụ đề, Intro/Outro trong `src/` (Remotion) -> dùng `remotion-best-practices` và `frontend-design`.
- Sửa vẽ hình học, công thức, đồng bộ timestamp trong `scripts/manim_*.py` -> dùng `manim-toan-dep`.
