// v102.6 — khóa 7 lỗi thật của 3 video 30/11 (VD261130-081208-0, HH261130-010024-0, TT261130-002750-0) + 2 log
// (HH261130-023843-0, VD261130-005712-0), phía TS / Collision Gate / Apps Script: node scripts/test_v102_6.mjs
//  (a) Pre-Render Collision Gate bắt đè 2 lớp T3 Hình học + lớp con T3 (badge ↔ nhãn đỉnh) + Outro còn thẻ T3;
//  (b) đánh số từ "BƯỚC 1" (bước móc câu trước Đề bài / bước lóe < 1 s sau Intro không đánh số), Hook Intro không cụt;
//  (c) một thẻ đáp số duy nhất (khử trùng theo giá trị số làm tròn), T3 không trống > 1,5 s đầu bước, thẻ ĐÁP ÁN đúng bước;
//  (d) Apps Script: rào vườn -> sơ đồ 2D (không khối hộp 3D), "3 hộp thẻ đỏ / xanh" không gán cứng 9 thẻ 1..9, luật prompt.
import {build} from 'esbuild';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import {spawnSync} from 'child_process';
import {pathToFileURL} from 'url';

let dat = 0, hong = 0;
const kiem = (dk, ten) => { if (dk) { dat++; console.log('  ✓', ten); } else { hong++; console.log('  ✗', ten); } };
const nap = async (vao) => {
  const kq = await build({entryPoints: [path.resolve(vao)], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error', loader: {'.css': 'empty'}});
  fs.mkdirSync('out', {recursive: true});
  const tep = path.join(path.resolve('out'), `v1026_${path.basename(vao)}_${process.pid}.mjs`);
  fs.writeFileSync(tep, kq.outputFiles[0].text);
  const m = await import(pathToFileURL(tep).href);
  fs.unlinkSync(tep);
  return m;
};
const PY = process.platform === 'win32' ? 'python' : 'python3';

console.log('a. Pre-Render Collision Gate — lớp con Tầng 3 & Outro nhánh Hình học');
const gate = await import(pathToFileURL(path.resolve('scripts/kiem_tra_de_chu_truoc_render.mjs')).href);
const hai = gate.soiDomPhu({hinhHoc: true, soTheT3: 2, outroHien: false}, {frame: 300, canh: 'Bước 2'});
kiem(hai.some((l) => l.loai === 'DE_CHU' && l.phan_tu_1 === 'T3_HAI_LOP'), 'T3 Hình học có 2 lớp thẻ cùng lúc -> DE_CHU T3_HAI_LOP');
kiem(gate.soiDomPhu({hinhHoc: true, soTheT3: 1, outroHien: false}, {frame: 300}).length === 0, 'đúng 1 thẻ T3 -> không báo lỗi');
const outro = gate.soiDomPhu({hinhHoc: true, soTheT3: 1, outroHien: true}, {frame: 1500, canh: 'Outro'});
kiem(outro.some((l) => l.phan_tu_1 === 'OUTRO_DE_T3'), 'Outro Hình học còn thẻ bước giải -> DE_CHU OUTRO_DE_T3');
kiem(gate.soiDomPhu({hinhHoc: false, soTheT3: 3}, {frame: 300}).length === 0, 'Khung4Tang (nhiều thẻ xếp chồng hợp lệ) không bị luật Hình học');
// badge "BƯỚC 03" (T3, y ~1102..1134) ↔ nhãn đỉnh "C" của hình T2 lọt xuống -> phải bắt được dù AI Vision nghẽn key
const hop = [
  {id: 1, nhan: 'hop_cong_thuc', text: 'BƯỚC 03 Tính cạnh', x: 140, y: 1090, w: 800, h: 300, opacity: 1, cha: []},
  {id: 2, nhan: 'badge_buoc_t3', text: 'BƯỚC 03', x: 330, y: 1102, w: 120, h: 34, opacity: 1, cha: [1]},
  {id: 3, nhan: 'nhan_dinh_t2', text: 'C', x: 360, y: 1096, w: 24, h: 34, opacity: 1, cha: []},
  {id: 4, nhan: 'dong_t3', text: 'OE = 20', x: 300, y: 1200, w: 400, h: 50, opacity: 1, cha: [1]},
];
const loiHop = gate.soiHop(hop, 600, 'Bước 3');
kiem(loiHop.some((l) => l.loai === 'DE_CHU' && /nhan_dinh_t2/.test(l.phan_tu_1 + l.phan_tu_2) && /badge_buoc_t3/.test(l.phan_tu_1 + l.phan_tu_2)), 'nhãn đỉnh C đè badge BƯỚC -> DE_CHU');
kiem(!loiHop.some((l) => /dong_t3/.test(l.phan_tu_1 + l.phan_tu_2)), 'dòng T3 nằm trong thẻ cha -> không báo nhầm');
const src = fs.readFileSync('src/hinhhoc/KhungHinhHoc.tsx', 'utf8');
kiem(['badge_buoc_t3', 'tieu_de_t3', 'dong_t3', 'nhan_dinh_t2'].every((k) => src.includes(`data-va-cham="${k}"`)), 'KhungHinhHoc gắn data-va-cham cho badge / tiêu đề / dòng T3 / nhãn đỉnh T2');
const manim = fs.readFileSync('scripts/manim_hinh.py', 'utf8');
const mDuoi = /HINH_TREN, HINH_DUOI, HINH_RONG = ([\d.-]+), ([\d.-]+),/.exec(manim);
kiem(mDuoi && 960 - Number(mDuoi[2]) * 120 <= 1054, `lớp Manim: đáy vùng hình ${mDuoi ? Math.round(960 - Number(mDuoi[2]) * 120) : '?'} px <= 1054 (đáy T2, trên badge T3)`);
kiem(/CHI_HINH = /.test(manim) && /mob = \[\] if CHI_HINH else/.test(manim), 'lớp Manim KHÔNG vẽ ô / dòng công thức (T3 chỉ do KhungHinhHoc dựng)');
kiem(/outro\["batDau"\]/.test(manim) && /FadeOut\(x\) for x in con_lai/.test(manim), 'lớp Manim mờ hết và dừng ở mốc Outro (không đè 3 thẻ tóm tắt)');
const hp = fs.readFileSync('scripts/manim/HinhPhangChuan.py', 'utf8');
const y0 = Number((/"y0": ([\d.-]+)/.exec(hp) || [])[1]);
kiem(960 - y0 * 120 <= 1010, `HinhPhangChuan: đáy T2 ${Math.round(960 - y0 * 120)} px, nhãn đáy còn cách thẻ T3 >= 40 px`);
const {chuanTexHinhHoc, tachVanBanVaToan} = await nap('src/hinhhoc/KhungHinhHoc.tsx');
const seg = tachVanBanVaToan('Lưu video ôn thi nhé');
kiem(seg.length === 1 && seg[0].kieu === 'chu', '"Lưu video ôn thi" là MỘT đoạn chữ (không còn "videoôn" trong KaTeX)');
kiem(tachVanBanVaToan('\\sin x = \\max').some((x) => x.kieu === 'toan'), 'tên hàm Toán vẫn là KaTeX');
kiem(typeof chuanTexHinhHoc === 'function', 'chuanTexHinhHoc giữ nguyên API');

console.log('b. Đánh số BƯỚC 1 liên tục + Intro không cụt');
const {soBuocAnTrongIntro, soHienBuoc} = await nap('src/khung4tang/nhan_buoc.ts');
kiem(soBuocAnTrongIntro([0, 4.2, 9], 3.6) === 1, 'bước đầu chỉ lóe 0,6 s sau Intro (< 1 s) -> không đánh số, cảnh sau là BƯỚC 1');
kiem(soBuocAnTrongIntro([0, 4.7, 8.4], 3.6) === 0, 'bước đầu còn hiện 1,1 s sau Intro -> giữ (tương thích v102.3)');
kiem(soBuocAnTrongIntro([0, 6, 12, 18], 3.6, ['Mở đầu · Câu hỏi', 'Đề bài', 'Phân tích', 'Đáp án']) === 1, 'bước móc câu đứng trước "Đề bài" -> Đề bài là BƯỚC 1');
kiem(soHienBuoc(1, 1) === 1 && soHienBuoc(0, 1) === 0, 'bước bị ẩn số hiện "MỞ ĐẦU" (so = 0), Đề bài = BƯỚC 1');
kiem(soBuocAnTrongIntro([0, 6, 12], 0, ['Đề bài', 'Tính', 'Đáp án']) === 0, 'Đề bài ở vị trí đầu -> không đổi');
kiem(fs.readFileSync('src/khung4tang/TangTieuDe.tsx', 'utf8').includes("'MỞ ĐẦU'"), 'TangTieuDe in "MỞ ĐẦU" thay vì lặp "BƯỚC 1"');
const py = spawnSync(PY, ['-X', 'utf8', '-c', [
  'import sys,json;sys.path.insert(0,"scripts")',
  'import khung4tang.moc_thoi_gian as m',
  'kb={"cau_hook":"BẪY CHIA TRƯỜNG HỢP: XÁC SUẤT TỔNG CHIA HẾT CHO 3 LÀ BAO NHIÊU KHI GIEO HAI CON XÚC XẮC","chu_de_ngan":"HÀM SỐ BẬC HAI VÀ TỐI ƯU","tieu_de":"Rào vườn sát bờ sông","lop":"10","id":"x"}',
  'mc=m.moc_cau(kb,[{"nhan":"Đề bài"},{"nhan":"Lập hàm"}],[])',
  'print(json.dumps({"hook":mc["cau_hook"],"phu":mc["phu_de"],"c1":m.cat_tron_y("RÀO VƯỜN SÁT BỜ SÔNG, DIỆN TÍCH LỚN NHẤT LÀ BAO NHIÊU",22),"tt":m.cat_tu("Tìm giá trị lớn nhất của diện tích",15),"tt2":m.cat_tu("Tính xác suất cố định",17)},ensure_ascii=False))',
].join('\n')], {encoding: 'utf8'});
const r = JSON.parse(py.stdout || '{}');
kiem(r.hook && !/TỔNG CHIA$/.test(r.hook) && (r.hook === 'BẪY CHIA TRƯỜNG HỢP' || /MUỐN|SAI 1 BƯỚC|3 BƯỚC/.test(r.hook)), `Hook không cắt giữa câu: "${r.hook}"`);
kiem(r.phu && /TỐI ƯU/.test(r.phu) && !/VÀ TỐI$/.test(r.phu), `chủ đề Intro giữ trọn cụm: "${r.phu}"`);
kiem(r.c1 === 'RÀO VƯỜN SÁT BỜ SÔNG', `cụm quá dài chỉ cắt ở dấu câu: "${r.c1}" (không "…, DIỆN")`);
kiem(r.tt === 'Tìm giá trị' && r.tt2 === 'Tính xác suất', `nhãn Outro không treo nửa từ ghép: "${r.tt}" / "${r.tt2}"`);
const intro = fs.readFileSync('src/khung4tang/IntroMocCau.tsx', 'utf8');
kiem(/RONG_CHU, 0\.66\)\)/.test(intro) && /60, 30, RONG_CHU/.test(intro), 'Hook trọn câu được co tới 30 px (không cắt chữ)');

console.log('c. Tầng 3: một thẻ đáp số, không trống, đúng bước Đáp án');
const {locTheTrungTrongBuoc, trungGiaTriDapSo, keoTheDauVeDauBuoc} = await nap('src/khung4tang/TangTheGiai.tsx');
const the2 = locTheTrungTrongBuoc([
  {loai: 'cong_thuc', dong: ['\\text{Đáp số: } 416{,}6667']},
  {loai: 'chu', nhan: 'Đáp số', noi_dung: '416,67 m²'},
]);
kiem(the2.length === 1, 'thẻ "Đáp số: 416,6667" và "Đáp số / 416,67 m²" -> còn 1 thẻ');
kiem(!trungGiaTriDapSo({loai: 'cong_thuc', dong: ['x = 50/3']}, {loai: 'cong_thuc', dong: ['y = 50/3']}), 'hai thẻ thường cùng số (không phải đáp số) không bị gộp');
const bTre = keoTheDauVeDauBuoc({t: 20, nhan: 'Tính toán', tieu_de: 'Thay số', the: [{loai: 'cong_thuc', dong: ['S = 416,67'], t: 31, moc: [31]}]});
kiem(bTre.the[0].t < 21 && bTre.the[0].moc[0] < 21, 'thẻ đầu bước Tính toán hẹn 11 s sau đầu bước -> hiện ngay đầu bước (T3 không trống 10 s)');
const bChot = keoTheDauVeDauBuoc({t: 20, the: [{loai: 'cong_thuc', dong: ['S = 416,67'], t: 31, moc: [31], chot: true}]});
kiem(bChot.the[0].t === 31, 'thẻ ĐÁP ÁN (chot) giữ mốc công bố, không lộ sớm');
const {chiSoBuocDapAn, mocOutroTuSinh} = await nap('src/Video.tsx');
const bs = [{t: 0, nhan: 'Đề bài'}, {t: 6, nhan: 'Phân tích'}, {t: 14, nhan: 'Tính toán'}, {t: 30, nhan: 'Đáp án'}, {t: 38, nhan: 'Thử lại'}];
kiem(chiSoBuocDapAn(bs) === 3, 'bước Đáp án = bước 6 (chỉ số 3), không phải bước Thử lại cuối');
const tTS = mocOutroTuSinh(bs, 45);
kiem(typeof tTS === 'number' && tTS >= 30 && tTS < 38, `Outro tự sinh giữ trạng thái bước Đáp án (t = ${tTS}) -> người que "Đáp án!", không kẹt "Thử lại"`);
kiem(mocOutroTuSinh(bs.slice(0, 4), 45) === undefined, 'không có bước Thử lại -> giữ hành vi cũ');
const pyB = spawnSync(PY, ['-X', 'utf8', '-c', 'import sys,json;sys.path.insert(0,"scripts");import chuanbi as c;print(json.dumps([c.chi_so_buoc_dap_an([{"nhan":n} for n in json.loads(sys.stdin.read())])]))'],
  {input: JSON.stringify(bs.map((b) => b.nhan)), encoding: 'utf8'});
kiem(JSON.parse(pyB.stdout || '[-1]')[0] === chiSoBuocDapAn(bs), 'chi_so_buoc_dap_an (Python) == chiSoBuocDapAn (TS)');

console.log('d. Apps Script: Tầng 2 rào vườn 2D, thẻ nhiều hộp / màu, luật prompt');
const ctx = vm.createContext({console});
for (const f of ['BoPhan1.gs', 'KiemTraHinh.gs', 'HinhHoc.gs', 'PromptKichBan.gs', 'SanKhau.gs']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, {filename: f});
const deVuon = 'Bác An dùng 100 m lưới để rào một mảnh vườn hình chữ nhật sát bờ sông, có một vách ngăn. Tìm diện tích lớn nhất.';
kiem(ctx.laDeVuonRao_(deVuon) && !ctx.laDeVuonRao_('Một bể nước hình hộp chữ nhật không nắp'), 'laDeVuonRao_: vườn / rào có, bể hình hộp không');
const mau = ctx.mauTuSinhToiGian_({mon: 'THUC_TE', de_bai: deVuon}, {});
kiem(/vuon_chu_nhat_bo_song/.test(mau) && !/hop_chu_nhat_3d/.test(mau), 'khung mẫu tự sinh bài rào vườn dùng sơ đồ vườn 2D, KHÔNG hop_chu_nhat_3d');
const vatThe = ctx.taoVatXacSuatTheoDe_('Có 3 hộp chứa thẻ đỏ và xanh. Rút ngẫu nhiên 1 thẻ từ mỗi hộp. Tính xác suất được 2 thẻ đỏ.', 2);
kiem(vatThe.id !== 'the_de_2' && !(vatThe.ds || []).join(',').startsWith('1,2,3,4,5,6,7,8,9'), `"3 hộp thẻ đỏ và xanh" không còn the_de_2 (9 thẻ 1..9): ${vatThe.id} [${(vatThe.ds || []).join(',')}]`);
kiem(/3 hộp/.test(vatThe.nhan) && /đỏ/.test(vatThe.nhan) && /xanh/.test(vatThe.nhan), `nhãn đúng đề: "${vatThe.nhan}"`);
const vat9 = ctx.taoVatXacSuatTheoDe_('Rút ngẫu nhiên 2 tấm thẻ từ 9 tấm thẻ đánh số từ 1 đến 9.', 2);
kiem(vat9.id === 'the_de_2' && vat9.ds.length === 9, 'đề thẻ đánh số 1..9 thật vẫn dựng 9 thẻ (không đổi hành vi cũ)');
const luat = ctx.luatChongSaiV1026_({de_bai: deVuon, mon: 'THUC_TE'});
kiem(/ĐÚNG 4 đoạn/.test(luat) && /3x \+ 2y = L = 5 đoạn là SAI/.test(luat) && /2x \+ 2y = L/.test(luat), 'prompt: đếm đoạn rào (1 cạnh sát sông + 1 vách = 4 đoạn, cấm 3x + 2y)');
const luatHH = ctx.luatChongSaiV1026_({de_bai: 'Cho đường tròn (O), tiếp tuyến tại E, OE = 20 cm', mon: 'HINH_PHANG'});
kiem(/ĐỦ GIẢ THIẾT/.test(luatHH) && /OE = 20/.test(luatHH) && /KHÔNG LẶP/.test(luatHH), 'prompt Hình học: mọi hằng số thay vào phải có trong đề + lời Bước 1, cấm đọc lặp đề / lặp phép tính');
kiem(/luatChongSaiV1026_\(r\)/.test(fs.readFileSync('PromptKichBan.gs', 'utf8')) && /luatChongSaiV1026_\(r\)/.test(fs.readFileSync('BoPhan1.gs', 'utf8')), 'luật đã bơm vào quy trình 4 tầng (BP2) và Pha 2A');
kiem(/LUAT_RAO_VUON_/.test(fs.readFileSync('BoPhan1.gs', 'utf8')) && /LUAT_DU_GIA_THIET_/.test(fs.readFileSync('HinhHoc.gs', 'utf8')), 'luật đã bơm vào prompt giải BP1 (Thực tế + Hình học)');
const nc = fs.readFileSync('NangCao.gs', 'utf8');
kiem(/var CUA_CUNG_BP2_RE_ = /.test(nc) && !/LUAT_RAO_VUON_|T3_HAI_LOP/.test(nc), '3 cửa cứng BP2 giữ nguyên (không thêm cửa mới)');

console.log(`\ntest_v102_6.mjs: ${dat} đạt, ${hong} hỏng`);
process.exit(hong ? 1 : 0);
