// v102.7 — khóa sân khấu Tầng 2 phía TS / Collision Gate / Apps Script: node scripts/test_v102_7.mjs
//  (a) lớp thay thế cùng nhóm KHÔNG quét 've' (gốc lỗi T2 vỡ trắng còn mảnh pill "C" ở mép trái), vào nhanh, clipPath id riêng;
//  (b) Cửa 2: khung chuyển bước bắt T2 trống / chỉ còn dải mép; Hình học bắt đáy hình chạm badge BƯỚC; Outro HH đè hình;
//  (c) KhungHinhHoc có đệm đáy T2, lớp Manim thu đáy trên vùng đệm;
//  (d) Apps Script: danhSachTheTuDe_ không còn mặc định 9 thẻ 1..9, 365 thẻ rút gọn đúng n.
import {build} from 'esbuild';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import {pathToFileURL} from 'url';

let dat = 0, hong = 0;
const kiem = (dk, ten) => { if (dk) { dat++; console.log('  ✓', ten); } else { hong++; console.log('  ✗', ten); } };
const nap = async (vao) => {
  const kq = await build({entryPoints: [path.resolve(vao)], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error', loader: {'.css': 'empty'}});
  fs.mkdirSync('out', {recursive: true});
  const tep = path.join(path.resolve('out'), `v1027_${path.basename(vao)}_${process.pid}.mjs`);
  fs.writeFileSync(tep, kq.outputFiles[0].text);
  const m = await import(pathToFileURL(tep).href);
  fs.unlinkSync(tep);
  return m;
};

console.log('a. SanKhauTuSinh — lớp thay thế không quét, vào nhanh');
const TS = await nap('src/sankhau2d/SanKhauTuSinh.tsx');
const ds = [
  {id: 'l0', t: 0, svg: '<g/>', hieu_ung: 've', nhom: 't2_du_phong'},
  {id: 'l1', t: 5, svg: '<g/>', hieu_ung: 've', nhom: 't2_du_phong'},
  {id: 'l2', t: 9, svg: '<g/>', hieu_ung: 've'},
];
kiem(TS.hieuUngThucTe(ds[0], ds) === 've', 'lớp đầu tiên của nhóm vẫn được quét (hình vẽ dần)');
kiem(TS.hieuUngThucTe(ds[1], ds) === 'no', "lớp THAY lớp cũ cùng nhóm: 've' -> 'no' (hiện trọn ngay khung đầu)");
kiem(TS.hieuUngThucTe(ds[2], ds) === 've', 'lớp không nhóm (thêm chồng lên) giữ nguyên quét');
kiem(TS.laThayThe(ds[1], ds) && !TS.laThayThe(ds[0], ds), 'laThayThe nhận đúng lớp thay thế');
kiem(Math.abs(TS.mocVaoLop(ds[1], ds, 30) - (5 + 5 / 30)) < 1e-9 && /\/ 3\) \* \(l\.id === moiNhat/.test(fs.readFileSync('src/sankhau2d/SanKhauTuSinh.tsx', 'utf8')),
  'lớp thay thế vào ngay khi lớp cũ tắt hẳn (5 khung, không đè chữ) rồi hiện trọn trong 3 khung (trước đây lò xo ~8 khung)');
const st = TS.trangThaiLop({...ds[1], hieu_ung: 'no', t: 5.1}, 5.1 + 6 / 30, 30, true);
kiem(st.quet === 1, "ở khung +6 sau mốc bước lớp mới không bị clip quét (quet = 1)");
const src = fs.readFileSync('src/sankhau2d/SanKhauTuSinh.tsx', 'utf8');
kiem(/React\.useId\(\)/.test(src) && /\$\{idGoc\}-quet-/.test(src) && !/id=\{`ts-quet-/.test(src), 'clipPath id riêng từng phiên bản (T2 và Outro không trỏ nhầm nhau)');
const dp = fs.readFileSync('scripts/du_phong_t2.py', 'utf8');
kiem(!/else "ve"\)\)/.test(dp) && /"no" if i % 2 == 1 else "moc"/.test(dp), "du_phong_t2 không sinh hiệu ứng 've' cho lớp sân khấu trọn khung");

console.log('b. Cửa 2 (Collision Gate) — khung chuyển bước, đáy hình Hình học, Outro');
const gate = await import(pathToFileURL(path.resolve('scripts/kiem_tra_de_chu_truoc_render.mjs')).href);
const voTrang = gate.soiDomPhu({coVungT2: true, hinhT2: true, t2PhuNgang: 0.08}, {frame: 270, canh: 'Chuyển bước · Bước 3 · Bẫy', thucTe: true});
kiem(voTrang.some((l) => l.loai === 't2_trong' && /dải mép/.test(l.chi_tiet)), 'T2 chỉ phủ 8 % bề ngang ở khung chuyển bước -> t2_trong (vỡ trắng còn pill "C")');
const trong = gate.soiDomPhu({coVungT2: true, hinhT2: false}, {frame: 270, canh: 'Chuyển bước · Bước 5', thucTe: true});
kiem(trong.some((l) => l.loai === 't2_trong'), 'T2 không có hình ở khung chuyển bước -> t2_trong');
const tot = gate.soiDomPhu({coVungT2: true, hinhT2: true, t2PhuNgang: 0.72}, {frame: 270, canh: 'Chuyển bước · Bước 3', thucTe: true});
kiem(!tot.length, 'T2 phủ 72 % -> không báo');
const de = gate.soiDomPhu({hinhHoc: true, hhDayHinh: 1086, hhDinhBadge: 1090}, {frame: 400, canh: 'Bước 2'});
kiem(de.some((l) => l.phan_tu_1 === 'HINH_DE_NHAN_BUOC'), 'đỉnh dưới cùng (1086 px) sát badge BƯỚC (1090 px) -> HINH_DE_NHAN_BUOC');
kiem(!gate.soiDomPhu({hinhHoc: true, hhDayHinh: 1010, hhDinhBadge: 1090}, {frame: 400, canh: 'Bước 2'}).length, 'cách 80 px -> không báo');
const outro = gate.soiDomPhu({hinhHoc: true, outroHien: true, soTheT3: 0, hopOutroHH: [[130, 900, 950, 980]], hopHinhHH: [[300, 700, 800, 950]]}, {frame: 900, canh: 'Outro'});
kiem(outro.some((l) => l.phan_tu_1 === 'OUTRO_DE_HINH'), 'thẻ tóm tắt Outro chồng hình tròn -> OUTRO_DE_HINH');
const props = JSON.parse(fs.readFileSync('mau/v102_6/rao_vuon_bo_song.json', 'utf8'));
const pGia = {boCuc: '4tang', canh: [{batDau: 0, soFrame: 900, loai: 'de_bai'}], outro: {batDau: 900, soFrame: 100},
  khung4tang: {buoc: [{t: 0, tieu_de: 'Đề'}, {t: 6, tieu_de: 'Đặt ẩn'}, {t: 12, tieu_de: 'Bẫy'}, {t: 18, tieu_de: 'Tính'}, {t: 24, tieu_de: 'Đáp án'}], mocCau: {giay: 4}}};
const fr = gate.chonFrame(pGia, {fps: 30, durationInFrames: 1000});
kiem(fr.filter((f) => /^Chuyển bước/.test(f.canh)).length === 1 && fr.some((f) => /^Chuyển bước/.test(f.canh) && [186, 366].includes(f.frame)),
  'có 1 khung chuyển bước (mốc bước + 6 khung) thay khung giữa bước đầu');
kiem(props.de_bai && fr.length >= 4 && fr.length <= 6, 'giữ ngân sách 4–6 khung trong 1 phiên Chromium (' + fr.length + ')');
const g2 = fs.readFileSync('scripts/kiem_tra_de_chu_truoc_render.mjs', 'utf8');
kiem(/kiemT2: thucTe \|\| xsNgan/.test(g2), 'đo T2 cả Xác suất ngắn (không chỉ Thực tế)');

console.log('c. Hình học — đệm đáy T2, lớp Manim trên vùng đệm');
const hh = fs.readFileSync('src/hinhhoc/KhungHinhHoc.tsx', 'utf8');
const dem = Number((/export const DEM_DAY_T2_HH = (\d+)/.exec(hh) || [])[1]);
kiem(dem >= 48 && /height: hT2 - DEM_DAY_T2_HH/.test(hh) && /data-vung-ve-hh/.test(hh), `KhungHinhHoc chừa ${dem} px đệm đáy T2, vùng vẽ neo trên`);
kiem(/cao=\{hT2 - DEM_DAY_T2_HH\}/.test(hh), 'hình 2D / không gian dựng trong chiều cao đã trừ đệm');
const manim = fs.readFileSync('scripts/manim_hinh.py', 'utf8');
const mD = /HINH_TREN, HINH_DUOI, HINH_RONG = ([\d.-]+), ([\d.-]+),/.exec(manim);
const dayManim = 960 - Number(mD[2]) * 120;
kiem(dayManim <= 412 + 642 - dem, `manim_hinh: đáy hình ${Math.round(dayManim)} px <= ${412 + 642 - dem} px (trên vùng đệm)`);
const hp = fs.readFileSync('scripts/manim/HinhPhangChuan.py', 'utf8');
const y0 = Number((/"y0": ([\d.-]+)/.exec(hp) || [])[1]);
kiem(960 - y0 * 120 <= 412 + 642 - dem, `HinhPhangChuan: đáy hình ${Math.round(960 - y0 * 120)} px trên vùng đệm`);
kiem(/CHI_HINH = /.test(manim), 'Manim chỉ vẽ hình (T3 duy nhất 1 lớp do KhungHinhHoc dựng)');

console.log('d. Apps Script — thẻ không khóa cứng 9');
const ctx = vm.createContext({console});
for (const f of ['BoPhan1.gs', 'KiemTraHinh.gs', 'HinhHoc.gs', 'PromptKichBan.gs', 'SanKhau.gs']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, {filename: f});
const t12 = ctx.danhSachTheTuDe_('Một hộp có 12 tấm thẻ đánh số từ 1 đến 12');
kiem(t12.n === 12 && t12.ds.join(',') === '1,2,3,4,5,6,7,8,9,10,11,12', '12 thẻ -> đủ 12 thẻ 1..12');
const t365 = ctx.danhSachTheTuDe_('các thẻ đánh số 1, 2, ..., 365');
kiem(t365.ds.join(',') === '1,2,3,…,365' && t365.n === t365.ds.length, '"1, 2, ..., 365" -> dải rút gọn 1, 2, 3, …, 365 (n = số ô vẽ)');
const t0 = ctx.danhSachTheTuDe_('Rút ngẫu nhiên các tấm thẻ');
kiem(t0.ds.join(',') !== '1,2,3,4,5,6,7,8,9', 'đề không nêu số thẻ -> KHÔNG còn 9 thẻ 1..9 mặc định');
const t9 = ctx.danhSachTheTuDe_('Có 9 tấm thẻ đánh số từ 1 đến 9');
kiem(t9.n === 9, 'đề 9 thẻ thật vẫn dựng 9 thẻ');

console.log(`Tổng: ${dat} đạt, ${hong} hỏng`);
process.exit(hong ? 1 : 0);
