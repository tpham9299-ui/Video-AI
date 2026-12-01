// v103 (Phần 2/2) — khóa Sân khấu động TOÀN CHIỀU RỘNG + vá Outro / T3: node scripts/test_san_khau_dong_p2.mjs
//  1. SanKhauDong.tsx: trạng thái theo bước (hiện / ẩn / gạch / nhấn / hộp mở), auto-fit theo bước, nhãn không đè nhau.
//  2. T2 không chia đôi: Khung4Tang/Outro dựng SanKhauDong khi có dacTa; dự phòng Python không còn người que / vạch chia / sơ đồ 3 ô chữ.
//  3. Outro: nhãn tóm tắt trọn <= 2 dòng theo biên từ, luôn đủ 3 thẻ; T3 không bao giờ dựng thẻ rỗng / trống ở bước Đáp án.
//  4. Ranh giới cứng: không blur, không Math.random trong các component mới / đã sửa.
import {build} from 'esbuild';
import fs from 'fs';
import path from 'path';
import {pathToFileURL} from 'url';

let dat = 0, hong = 0;
const kiem = (dk, ten, ct = '') => { if (dk) { dat++; console.log('  ✓', ten); } else { hong++; console.log('  ✗', ten, ct ? '— ' + String(ct).slice(0, 300) : ''); } };
const nap = async (vao) => {
  const kq = await build({entryPoints: [path.resolve(vao)], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'error', loader: {'.css': 'empty'}});
  fs.mkdirSync('out', {recursive: true});
  const tep = path.join(path.resolve('out'), `skd_p2_${path.basename(vao)}_${process.pid}.mjs`);
  fs.writeFileSync(tep, kq.outputFiles[0].text);
  const m = await import(pathToFileURL(tep).href);
  fs.unlinkSync(tep);
  return m;
};
const doc = (p) => fs.readFileSync(p, 'utf8');

console.log('1. SanKhauDong — trạng thái theo bước, auto-fit, nhãn');
const S = await nap('src/sankhau2d/SanKhauDong.tsx');
const moc = [0, 5, 10, 15];
kiem(S.buocTai(moc, 0) === 1 && S.buocTai(moc, 4.99) === 1 && S.buocTai(moc, 5) === 2 && S.buocTai(moc, 99) === 4, 'buocTai: bước theo mốc (1-based)');
kiem(S.tBuoc(moc, 1) === 0 && S.tBuoc(moc, 3) === 10, 'tBuoc: bước 1 từ 0, bước s từ moc[s-1]');
const hop = {loai: 'box_item', id: 'h', x: 0, y: 0, w: 100, h: 100, trang_thai: 'dong', doiTrangThai: [{buoc: 2, trang_thai: 'mo'}, {buoc: 4, trang_thai: 'bi_loai'}]};
kiem(S.trangThaiHop(hop, 1).tt === 'dong' && S.trangThaiHop(hop, 2).tt === 'mo' && S.trangThaiHop(hop, 3).tu === 2 && S.trangThaiHop(hop, 4).tt === 'bi_loai', 'box_item: đóng → mở (bước 2) → bị loại (bước 4)');
kiem(JSON.stringify(S.khoangHien({loai: 'rect', hienTuBuoc: 2, anTuBuoc: 4})) === '[2,4]' && S.khoangHien({loai: 'rect'})[1] === 999, 'khoangHien: [hienTuBuoc, anTuBuoc)');
const luoi = [{loai: 'grid', id: 'g', x: 310, y: 40, w: 300, h: 300, hang: 3, cot: 3, o_khoet: [0, 2, 6, 8], anTuBuoc: 3},
  {loai: 'line', id: 'c', x: 310, y: 370, x2: 610, y2: 370, nhan: '10 dm'},
  {loai: 'grid', id: 'n', x: 700, y: 400, w: 60, h: 60, hang: 3, cot: 3, hienTuBuoc: 3},
  {loai: 'label', id: 'a', x: 460, y: 485, nhan: 'Còn 5/9', hienTuBuoc: 2, anTuBuoc: 3},
  {loai: 'label', id: 'b', x: 460, y: 485, nhan: 'Còn (5/9)²', hienTuBuoc: 3}];
const nh = S.lapNhan(luoi);
const hopN = (n) => { const w = S.rongChu(n.s, n.co); const x0 = n.neo === 'start' ? n.x : n.x - w / 2; return {x0, y0: n.y - n.co * 0.95, x1: x0 + w, y1: n.y + n.co * 0.3}; };
const canh = nh.find((n) => n.id === 'c');
kiem(canh && !S.giaoNhau(hopN(canh), S.hopPhanTu(luoi[0])), 'nhãn cạnh "10 dm" không đè lên lưới (tự xuống dưới nét)', JSON.stringify(canh));
const a = nh.find((n) => n.id === 'a'), b = nh.find((n) => n.id === 'b');
kiem(a.x === 460 && a.y === 485 && b.x === 460 && b.y === 485, 'nhãn KHÔNG cùng hiện (bước 2 vs 3) giữ nguyên vị trí, không bị đẩy oan');
const h2 = S.hopToanCanh(luoi, nh, 2), h3 = S.hopToanCanh(luoi, nh, 3);
kiem(h2.x0 < 320 && h3.x0 > 300 && h3.x1 >= 760, 'auto-fit theo bước: bước 3 bỏ lưới lớn đã rút, ôm lưới nhỏ', JSON.stringify({h2, h3}));
const nguon = doc('src/sankhau2d/SanKhauDong.tsx');
kiem(/spring\(/.test(nguon) && /interpolate\(/.test(nguon) && /data-o-khoet/.test(nguon) && /data-gach-bo/.test(nguon), 'hoạt ảnh spring()/interpolate(): ô khoét bật ra + gạch chéo');
kiem(/preserveAspectRatio="xMidYMid meet"/.test(nguon) && /data-khung-san-khau-dong/.test(nguon), 'khung sân khấu Story Math + SVG căn giữa trọn chiều rộng');
for (const loai of ['grid', 'box_item', 'tree_node', 'arrow', 'polygon', 'circle', 'path', 'label', 'rect', 'line']) {
  kiem(new RegExp(`case '${loai}'`).test(nguon), `dựng đủ loại phần tử: ${loai}`);
}

console.log('2. Tầng 2 toàn chiều rộng — không chia đôi người que, không sơ đồ chữ');
const k4 = doc('src/khung4tang/Khung4Tang.tsx');
kiem(/ts\.dacTa\?\.phan_tu\?\.length \? <SanKhauDong dac=\{ts\.dacTa\}[^>]*rong=\{bc\.rong\}/.test(k4), 'Khung4Tang: có dacTa → SanKhauDong rộng bc.rong (toàn khung an toàn)');
const outro = doc('src/khung4tang/OutroTomTat.tsx');
kiem(/tuSinh\?\.dacTa\?\.phan_tu\?\.length \? <SanKhauDong/.test(outro), 'Outro: trạng thái cuối của SanKhauDong');
const dp = doc('scripts/du_phong_t2.py');
const thanSinh = dp.slice(dp.indexOf('def sinh_ma_du_phong'), dp.indexOf('def tao_tu_sinh_du_phong'));
kiem(!/nguoi_que|nv_%d|x1="262"/.test(thanSinh), 'du_phong_t2.sinh_ma_du_phong: không người que, không vạch chia đôi x=262');
kiem(!/ve_so_do_du_kien|_ham_so_do_du_kien_py/.test(dp), 'du_phong_t2: đã xóa widget "sơ đồ 3 ô chữ" (so_do_du_kien)');
kiem(!/thiếu đồ thị nửa phải|mien_x=\(400, 800\)/.test(doc('scripts/tu_sinh_svg.py')), 'tu_sinh_svg: bỏ luật ép chia đôi vật thể trái / đồ thị phải');
kiem(!/\[\{"ten": "Hộp", "do": 2, "xanh": 2\}\]/.test(doc('scripts/kho_manh_svg.py')), 'kho_manh_svg.hop_the_mau: bỏ mặc định "1 hộp 4 thanh màu tĩnh"');
const skdPy = doc('scripts/san_khau_dong.py');
kiem(/"dacTa": dac_ta/.test(skdPy) && /"moc": moc/.test(skdPy), 'san_khau_dong.gan_san_khau_dong: gửi đặc tả gốc + mốc bước cho bộ dựng động');

console.log('3. Outro không cụt chữ, đủ 3 thẻ; T3 không thẻ rỗng');
const O = await nap('src/khung4tang/OutroTomTat.tsx');
for (const s of ['Tính xác suất biến cố đối hai thẻ đều đỏ', 'Đếm theo từng tổng chia hết cho 3 rồi cộng lại', 'Lập hàm diện tích theo chiều rộng vườn']) {
  const v = O.vuaNhanTomTat(s, 264, 2);
  kiem(v.dong <= 2 && v.s === s && v.co >= 19, `nhãn "${s.slice(0, 28)}…" trọn chữ <= 2 dòng (cỡ ${v.co} px)`, JSON.stringify(v));
}
const goc = 'Một hai ba bốn năm sáu bảy tám chín mười mười một mười hai mười ba mười bốn mười lăm';
const dai = O.vuaNhanTomTat(goc, 264, 2);
kiem(dai.dong <= 2 && goc.startsWith(dai.s) && [' ', undefined].includes(goc[dai.s.length]), 'nhãn quá dài: bỏ bớt TỪ cuối, không cắt giữa từ', JSON.stringify(dai));
kiem(!/maxHeight: 2 \* 1\.18 \* 30/.test(outro) && /data-nhan-tom-tat/.test(outro), 'Outro: bỏ clip cứng 2 dòng (nguồn gốc "Tính xác suất biến")');
const V = await nap('src/Video.tsx');
const tt0 = V.damBaoTomTat([{chien_thuat: '', cong_thuc: ''}], [], [
  {t: 0, nhan: 'Đề bài', tieu_de: 'Đề', the: [{loai: 'chu', noi_dung: 'Gieo 2 xúc xắc'}]},
  {t: 5, nhan: 'Phân tích', tieu_de: 'Không gian mẫu', the: [{loai: 'cong_thuc', dong: ['n(\\Omega) = 36']}]},
], '1/3');
kiem(tt0.length === 3 && tt0.every((d) => d.chien_thuat && (d.chien_thuat.trim() || d.cong_thuc)), 'damBaoTomTat: dòng rỗng bị bỏ, LUÔN đủ 3 thẻ (bù bước + đáp số)', JSON.stringify(tt0));
const T = await nap('src/khung4tang/TangTheGiai.tsx');
kiem(!T.theCoNoiDung({loai: 'cong_thuc', dong: ['', ' ']}) && !T.theCoNoiDung({loai: 'chu', noi_dung: ' . '}) && T.theCoNoiDung({loai: 'chu', noi_dung: 'n = 4'}), 'theCoNoiDung: thẻ công thức / chữ rỗng bị loại');
const bs = [{t: 0, the: [{loai: 'chu', noi_dung: 'A'}]}, {t: 5, the: [{loai: 'cong_thuc', dong: ['x = 1']}]}, {t: 9, nhan: 'Đáp án', the: []}, {t: 12, the: [{loai: 'cong_thuc', dong: ['']}]}];
kiem(T.chiSoBuocCoThe(bs, 2) === 1 && T.chiSoBuocCoThe(bs, 3) === 1 && T.chiSoBuocCoThe(bs, 1) === 1, 'bước Đáp án không thẻ → giữ thẻ bước gần nhất (T3 không trống)');

console.log('4. Ranh giới cứng: không blur / Math.random');
for (const p of ['src/sankhau2d/SanKhauDong.tsx', 'src/khung4tang/OutroTomTat.tsx', 'src/khung4tang/Khung4Tang.tsx', 'src/khung4tang/TangTheGiai.tsx', 'src/Video.tsx']) {
  const m = doc(p).replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  kiem(!/blur\s*\(/.test(m) && !/Math\.random/.test(m), `${p}: không filter blur(), không Math.random`);
}
kiem(!/transition\s*:|animation\s*:/.test(nguon), 'SanKhauDong: không CSS transition/animation (Remotion tất định)');
kiem(fs.existsSync('scripts/qa_san_khau_dong.py') && !/qa_sankhaudong|3 hộp, mở 2/.test(doc('src/sankhau2d/SanKhauDong.tsx') + skdPy + doc('scripts/chuanbi.py')), 'dữ liệu QA 2 bài mẫu chỉ nằm ở scripts/qa_* + mau/qa_sankhaudong (không hardcode sản xuất)');

console.log(`\nKẾT QUẢ: ${dat} đạt, ${hong} hỏng`);
process.exit(hong ? 1 : 0);
