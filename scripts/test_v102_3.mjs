// v102.3 — phía TS + Apps Script của 6 lỗi chất lượng: node scripts/test_v102_3.mjs
//  - chuanHoaMaTho (src/chu.ts) khớp chuan_hoa_ma_tho (scripts/khung4tang/kiem_tra.py) trên cùng bộ ca;
//  - số bước hiển thị liên tục từ "BƯỚC 1" sau Intro (soBuocAnTrongIntro / soHienBuoc);
//  - khung giao Intro ↔ Cảnh 1: chữ Intro và thân bài không bao giờ cùng hiện (conIntro × raThanBai = 0), lớp Intro gỡ đúng khung;
//  - khuLapTieuDe (TS) khớp khu_lap_tieu_de (Python);
//  - Outro không còn nút đỏ CTA ở mọi nhánh;
//  - KiemTraHinh.gs: locXeHoiVoLy_ (cấm ô tô khi đề không có xe), chuanBanKinhHp_ (MK = R -> MK = OA).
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
  const tep = path.join(path.resolve('out'), `v1023_${path.basename(vao)}_${process.pid}.mjs`);
  fs.writeFileSync(tep, kq.outputFiles[0].text);
  const m = await import(pathToFileURL(tep).href);
  fs.unlinkSync(tep);
  return m;
};
const PY = process.platform === 'win32' ? 'python' : 'python3';

console.log('1. chuanHoaMaTho (TS) == chuan_hoa_ma_tho (Python)');
const {chuanHoaMaTho, chuanTex} = await nap('src/chu.ts');
const CA = [
  'n(Omega) = 365^5', 'n(đối) = 365*364*363*362*361', 'd = căn bậc hai ((C/2)^2 + h^2)', 'd = căn bậc hai (5^2 + 12^2)',
  'P = 1 - n(đối)/n(Omega) = 481626601/17748900625', 'd_{min} = 13', 'P = 3/4', '\\dfrac{2}{3}', 'ngày 12/05/2024', 'n(\\Omega)', 'x*2',
];
const py = spawnSync(PY, ['-X', 'utf8', '-c', 'import sys,json;sys.path.insert(0,"scripts");from khung4tang.kiem_tra import chuan_hoa_ma_tho as c;print(json.dumps([c(x) for x in json.loads(sys.stdin.read())]))'],
  {input: JSON.stringify(CA), encoding: 'utf8'});
const raPy = JSON.parse(py.stdout || '[]');
CA.forEach((x, i) => kiem(chuanHoaMaTho(x) === raPy[i] && chuanHoaMaTho(chuanHoaMaTho(x)) === chuanHoaMaTho(x), `${x} -> ${chuanHoaMaTho(x)}`));
kiem(!/Omega(?!\})|\*/.test(chuanTex('n(Omega) = 365*364').replace(/\\Omega/g, '')), 'chuanTex (T3 / ô ghim / Outro dùng chung) đã gọi chuanHoaMaTho');

const {gonXapXiChoHep} = await nap('src/chu.ts');
const CA_HEP = [String.raw`P = \dfrac{481{.}626{.}601}{17{.}748{.}900{.}625} \approx 2{,}71\%`, String.raw`P = \dfrac{3}{4} \approx 75\%`, 'd = 13 m', String.raw`= \dfrac{481626601}{17748900625} ≈ 2,71%`];
const pyHep = spawnSync(PY, ['-X', 'utf8', '-c', 'import sys,json;sys.path.insert(0,"scripts");from khung4tang.kiem_tra import gon_xap_xi_cho_hep as g;print(json.dumps([g(x) for x in json.loads(sys.stdin.read())]))'],
  {input: JSON.stringify(CA_HEP), encoding: 'utf8'});
const raHep = JSON.parse(pyHep.stdout || '[]');
CA_HEP.forEach((x, i) => kiem(gonXapXiChoHep(x) === raHep[i], `v102.5 gonXapXiChoHep (TS) == Python: ${x} -> ${gonXapXiChoHep(x)}`));
const {boSungDoiDapAn} = await nap('src/khung4tang/ThanhDe.tsx');
const ghim = boSungDoiDapAn([{id: 'p', nhan: 'P = ?'}], [{t: 0, the: [{loai: 'cong_thuc', chot: true, dong: [CA_HEP[0]]}]}], 15, '');
kiem(ghim[0].doi?.nhan === String.raw`P \approx 2{,}71\%`, 'v102.5 ô ghim mở khóa -> "P ≈ 2,71%" (không nhồi phân số khổng lồ)');
const ghim2 = boSungDoiDapAn([{id: 'd', nhan: String.raw`d_{\min} = ?`}], [{t: 0, the: [{loai: 'cong_thuc', chot: true, dong: [String.raw`d_{\min} = 13`]}]}], 5, '');
kiem(ghim2[0].doi?.nhan === String.raw`d_{\min} = 13`, 'v102.5 ô ghim đáp số thường giữ "d_min = 13"');

console.log('2. Số bước liên tục từ BƯỚC 1 sau Intro');
const {soBuocAnTrongIntro, soHienBuoc} = await nap('src/khung4tang/nhan_buoc.ts');
kiem(soBuocAnTrongIntro([0, 4.7, 8.4], 3.6) === 0, 'bước 1 còn lộ sau Intro (4,7 s > G - 0,3) -> không bỏ bước nào');
kiem(soBuocAnTrongIntro([0, 2.8, 7.6, 11.3], 5) === 1, 'bước 1 nằm trọn trong Intro (bước 2 bắt đầu 2,8 s < 4,7 s) -> bỏ 1');
kiem(soHienBuoc(1, 1) === 1 && soHienBuoc(2, 1) === 2, 'bước thứ 2 trong mảng hiện "BƯỚC 1" khi bước đầu bị Intro che');
kiem(soBuocAnTrongIntro([0, 1], 0) === 0, 'không có Intro -> đánh số như cũ');

console.log('3. Khung giao Intro ↔ Cảnh 1 (video -10P frame 92): 2 lớp chữ không bao giờ cùng hiện');
const bc = await nap('src/khung4tang/bo_cuc_v93.ts');
let chongMax = 0;
for (const G of [3.6, 5]) for (let f = 0; f <= Math.round(G * 30) + 10; f++) {
  const t = f / 30;
  chongMax = Math.max(chongMax, Math.min(bc.conIntro(t, G), bc.raThanBai(t, G)));
}
kiem(chongMax === 0, `min(độ hiện Intro, độ hiện thân bài) = ${chongMax} ở mọi khung (G = 3,6 / 5 s)`);
kiem(bc.khungHetIntro(5, 30) === 141 && bc.conIntro(141 / 30, 5) < 1e-9, 'lớp Intro (Sequence) gỡ ở khung 141 = (G - 0,3) × 30, khi chữ đã tắt hẳn');
kiem(bc.khuLapTieuDe('Bài toán kéo ống dẫnBài toán kéo ống dẫn') === 'Bài toán kéo ống dẫn', 'intro_tieu_de lặp chuỗi -> một lần');
kiem(bc.lamSachTieuDeIntro('Bài toán kéo ống dẫn Bài toán kéo ống dẫn') === 'Bài toán kéo ống dẫn', 'lamSachTieuDeIntro khử lặp');
const pyLap = spawnSync(PY, ['-X', 'utf8', '-c', 'import sys;sys.path.insert(0,"scripts");from khung4tang.moc_thoi_gian import khu_lap_tieu_de as k;print(k("Bài toán kéo ống dẫnBài toán kéo ống dẫn"))'], {encoding: 'utf8'});
kiem(pyLap.stdout.trim() === 'Bài toán kéo ống dẫn', 'Python khu_lap_tieu_de khớp TS');
const intro = fs.readFileSync('src/khung4tang/IntroMocCau.tsx', 'utf8');
kiem(/aria-hidden="true" data-kd-bo="1"/.test(intro), 'lớp phát sáng tiêu đề Intro aria-hidden (textContent không nhân đôi)');
const k4 = fs.readFileSync('src/khung4tang/Khung4Tang.tsx', 'utf8');
kiem(/<Sequence from=\{0\} durationInFrames=\{khungHetIntro\(G, fps\)\}/.test(k4), 'Khung4Tang: lớp Intro có from/durationInFrames riêng');

console.log('4. Outro: không còn nút đỏ CTA ở mọi nhánh');
const outro = fs.readFileSync('src/khung4tang/OutroTomTat.tsx', 'utf8');
kiem(!/#FF7A7E|9E1F25|IconCta cta|\{cta\}/.test(outro), 'OutroTomTat.tsx không còn nút đỏ / IconCta');
const srcAll = [];
const quet = (d) => fs.readdirSync(d, {withFileTypes: true}).forEach((e) => (e.isDirectory() ? quet(path.join(d, e.name)) : /\.tsx?$/.test(e.name) && srcAll.push(path.join(d, e.name))));
quet('src');
kiem(!srcAll.some((f) => /THEO DÕI KÊNH!|ĐĂNG KÝ KÊNH!/.test(fs.readFileSync(f, 'utf8').replace(/\/\/.*|\{\/\*[\s\S]*?\*\/\}/g, ''))), 'không template nào trong src/ còn chữ nút "THEO DÕI KÊNH!" / "ĐĂNG KÝ KÊNH!"');

console.log('5. Apps Script: lọc xe_hoi + bán kính hình phẳng');
const ctx = vm.createContext({console});
for (const f of ['BoPhan1.gs', 'KiemTraHinh.gs', 'HinhHoc.gs', 'PromptKichBan.gs']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, {filename: f});
const kbXe = {de_bai: 'Một cột hình trụ cao 12 m, chu vi đáy 10 m. Kiến bò từ A lên B, quãng đường ngắn nhất?',
  canh: [{minh_hoa: {du_lieu: {vat: [{loai: 'vat', ten: 'xe_hoi'}, {loai: 'xe', so_luong: 1}, {loai: 'nhan', noi_dung: 'A'}]}}}]};
const suaXe = ctx.locXeHoiVoLy_(kbXe, kbXe.de_bai);
const vat = kbXe.canh[0].minh_hoa.du_lieu.vat;
kiem(!vat.some((v) => v.ten === 'xe_hoi' || v.loai === 'xe') && vat.some((v) => v.loai === 'tru') && suaXe.length > 0, 'đề hình trụ: gỡ xe_hoi, khối xe -> trụ');
const kbOto = {de_bai: 'Một ô tô chạy 60 km/h', canh: [{minh_hoa: {du_lieu: {vat: [{loai: 'vat', ten: 'xe_hoi'}]}}}]};
kiem(ctx.locXeHoiVoLy_(kbOto, kbOto.de_bai).length === 0 && kbOto.canh[0].minh_hoa.du_lieu.vat[0].ten === 'xe_hoi', 'đề có ô tô thật -> giữ xe_hoi');
kiem(!ctx.laDeXeCo_('quãng đường ngắn nhất con kiến bò') && ctx.laDeXeCo_('lái xe trên đường cao tốc'), 'laDeXeCo_: "quãng đường" đứng riêng không phải xe');
kiem(!ctx.LIEN_HE_VAT_.some((m) => m[1] === 'xe_hoi' && m[0].test('quãng đường ngắn nhất của con kiến')), 'LIEN_HE_VAT_: "quãng đường" không còn kéo ra xe_hoi');
const hp = {phep_dung: [{id: 'd1', loai: 'duong_tron', tam: 'O'}, {id: 'd2', loai: 'diem_tren', ten: 'A', tren: '(O)'}],
  muc_tieu: {tex: 'MK = R', menh_de: {loai: 'bang_doan', a: 'MK', b: 'R'}}, trang_chung_minh: []};
const suaR = ctx.chuanBanKinhHp_(hp);
kiem(hp.muc_tieu.menh_de.b === 'OA' && suaR.length === 1, 'MK = R -> MK = OA (bán kính quy về đoạn tâm–điểm trên đường tròn)');
const hp2 = {phep_dung: [{id: 'd1', loai: 'duong_tron', tam: 'O'}], muc_tieu: {menh_de: {loai: 'bang_doan', a: 'MK', b: 'R'}}};
ctx.chuanBanKinhHp_(hp2);
kiem(hp2.muc_tieu.menh_de.b === 'R', 'chưa có điểm trên đường tròn -> giữ "R" (Python quy đổi bán kính đã dựng)');
const pyR = spawnSync(PY, ['-X', 'utf8', '-c', [
  'import sys;sys.path.insert(0,"scripts")',
  'from hinh_phang import kiem_chung as k',
  'from hinh_phang.hinh import HinhDung',
  'H=HinhDung();H.them_tron("O",(0.0,0.0),2.0,"d1",ten_tam="O");H.them_diem("M",(0.0,0.0),"d2");H.them_diem("K",(0.0,2.0),"d3")',
  'print(k.kiem_menh_de({"loai":"bang_doan","a":"MK","b":"R"},H)[0])'].join('\n')], {encoding: 'utf8'});
kiem(pyR.stdout.trim() === 'True', 'Python giai_hinh_phang: MK = R kiểm bằng bán kính thật (đạt)');
const prompt = fs.readFileSync('PromptKichBan.gs', 'utf8');
kiem(/v102\.3 KHÔNG LỘ ĐÁP ÁN SỚM/.test(prompt) && /Py-ta-go/.test(prompt) && /approx 2\{,\}71/.test(prompt), 'PromptKichBan.gs: luật không lộ đáp án, xấp xỉ phân số lớn, thuật ngữ thống nhất');

console.log(`\nKết quả v102.3 (TS + .gs): ${dat} đạt, ${hong} hỏng`);
process.exit(hong ? 1 : 0);
