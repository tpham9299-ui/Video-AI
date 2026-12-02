// v104 — kiểm thử phía Apps Script (0 API): khóa 1 phong cách DUY NHẤT SanKhauDong cho THUC_TE & XAC_SUAT.
//  1. tuCuuSanKhauDong_ / dungSanKhauDongDuPhong_ (SanKhau.gs) sinh CÙNG đặc tả với du_phong_t2.dung_san_khau_dong_du_phong (Python)
//  2. kiemSanKhauDong_ cho CÙNG mã lỗi với Python trên 6 mô hình thực tế + luật xe / hộp tài chính
//  3. Bài TT / VD mới: dungTuSinh_ = false, tuCuuTang2_ -> sanKhauDong (0 người que), prompt không còn người que
//  4. BoPhan1.gs: sau lapSanKhauDong_ có chốt tự cứu 0-API + giữ đặc tả / cờ tuyen_t2 qua lượt sửa Pre-flight
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const {execFileSync} = require('child_process');

const GOC = path.join(__dirname, '..');
let dat = 0, hong = 0;
const J = (v) => JSON.parse(JSON.stringify(v));
function t(ten, fn) {
  try { fn(); dat++; console.log('  ✓ ' + ten); } catch (e) { hong++; console.log('  ✗ ' + ten + ' — ' + String(e && e.message || e).split('\n')[0].slice(0, 300)); }
}
const props = {};
const ctx = {
  console, JSON, Math, Date,
  PropertiesService: {getScriptProperties: () => ({getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => ({...props})})},
  CacheService: {getScriptCache: () => ({get: () => null, put: () => {}, remove: () => {}})},
  Utilities: {formatDate: () => '2026-12-02', sleep: () => {}},
  Logger: {log: () => {}},
};
vm.createContext(ctx);
for (const f of ['BoPhan1.gs', 'PromptKichBan.gs', 'KiemTraHinh.gs', 'NangCao.gs', 'HinhHoc.gs', 'SanKhau.gs']) {
  vm.runInContext(fs.readFileSync(path.join(GOC, f), 'utf8'), ctx, {filename: f});
}
vm.runInContext('cauHinh_ = function (k) { return MAC_DINH[k]; }; chNC_ = function () { return ""; }; conDuGoiGemini_ = function () { return true; };', ctx);
ctx.nhatKy_ = () => {};

const kbMau = (mon, de, n = 4) => ({mon, de_bai: de, tuyen_t2: 'san_khau_dong', khung4tang: {buoc: Array.from({length: n}, (_, i) => ({nhan: 'B' + (i + 1), tieu_de: 'Bước ' + (i + 1)}))}});
const DE = [
  ['THUC_TE', 'Bác An có 120 m lưới rào một mảnh vườn hình chữ nhật ven sông, không rào phía bờ sông. Tìm diện tích lớn nhất.'],
  ['THUC_TE', 'Rào một mảnh vườn hình chữ nhật bằng 40 m lưới, tìm diện tích lớn nhất.'],
  ['THUC_TE', 'Một bể nước hình trụ cao 2 m đang chứa nước, bơm thêm thì mực nước dâng bao nhiêu?'],
  ['THUC_TE', 'Một cái lon hình trụ bằng nhôm có thể tích 330 ml. Tìm bán kính để tốn ít vật liệu nhất.'],
  ['THUC_TE', 'Một cổng vòm hình parabol rộng 8 m, cao 6 m.'],
  ['THUC_TE', 'Một cây cầu treo có dây cáp hình parabol.'],
  ['THUC_TE', 'Hai ô tô xuất phát cùng lúc từ A và B với vận tốc 40 km/h. Khi nào gặp nhau?'],
  ['THUC_TE', 'Một ca nô xuôi dòng từ bến A đến bến B mất 2 giờ.'],
  ['THUC_TE', 'Một flycam bay từ điểm A tới điểm B với tốc độ 10 m/s.'],
  ['THUC_TE', 'Tấm bìa hình vuông cạnh 10 dm chia thành 9 ô rồi khoét 4 góc.'],
  ['THUC_TE', 'Lát gạch một sân hình vuông chia thành 16 ô vuông.'],
  ['THUC_TE', 'Gửi tiết kiệm 100 triệu đồng với lãi suất 6% mỗi tháng theo hình thức lãi kép.'],
  ['THUC_TE', 'Dân số một thị trấn mỗi năm tăng 2%.'],
  ['THUC_TE', 'Một xưởng sản xuất x sản phẩm, chi phí nhỏ nhất là bao nhiêu?'],
  ['XAC_SUAT', 'Có 3 hộp, mỗi hộp chứa 2 bi đỏ và 1 bi xanh. Lấy ngẫu nhiên mỗi hộp 1 bi.'],
  ['XAC_SUAT', 'Có hai túi, mỗi túi có thẻ vàng và thẻ trắng. Rút mỗi túi 1 thẻ.'],
  ['XAC_SUAT', 'Có 4 hộp quà, chọn ngẫu nhiên 2 hộp.'],
  ['XAC_SUAT', 'Bàn cờ 16 ô vuông, chọn ngẫu nhiên 2 ô.'],
];

console.log('1. Tự cứu 0-API: JS ↔ Python cùng đặc tả sanKhauDong');
const py = JSON.parse(execFileSync('python', ['-X', 'utf8', '-c', [
  'import sys, json', 'sys.path.insert(0, "scripts")', 'import du_phong_t2 as d, san_khau_dong as s',
  'ds = json.loads(sys.stdin.read())',
  'ra = []',
  'for kb in ds:',
  '    sk = d.dung_san_khau_dong_du_phong(kb)',
  '    ra.append({"sk": sk, "loi": s.kiem_san_khau_dong(sk, s.so_buoc_kb(kb) or None, s.de_bai_kb(kb))})',
  'print(json.dumps(ra, ensure_ascii=False))'].join('\n')], {cwd: GOC, input: JSON.stringify(DE.map(([m, d]) => kbMau(m, d))), encoding: 'utf8'}));
DE.forEach(([mon, de], i) => {
  t(`${mon} "${de.slice(0, 38)}…" -> ${py[i].sk.dang}`, () => {
    const sk = J(ctx.dungSanKhauDongDuPhong_(kbMau(mon, de)));
    assert.deepStrictEqual(sk, py[i].sk);
    assert.deepStrictEqual(J(ctx.kiemSanKhauDong_(sk, 4, de)), []);
    assert.deepStrictEqual(py[i].loi, []);
    assert.ok(!/nguoi_que|người que/.test(JSON.stringify(sk)), 'có người que');
  });
});
t('đề ca nô (không xe cộ) -> phương tiện "tau", đề ô tô -> "xe"', () => {
  const a = J(ctx.dungSanKhauDongDuPhong_(kbMau('THUC_TE', DE[7][1]))).phan_tu.find((p) => p.loai === 'route_motion');
  const b = J(ctx.dungSanKhauDongDuPhong_(kbMau('THUC_TE', DE[6][1]))).phan_tu.find((p) => p.loai === 'route_motion');
  assert.strictEqual(a.loaiPhuongTien, 'tau');
  assert.strictEqual(b.loaiPhuongTien, 'xe');
});

console.log('2. kiemSanKhauDong_ ↔ Python trên 6 mô hình thực tế');
const MO = [
  {ten: 'đủ 6 mô hình', de: 'Ca nô xuôi dòng, bể nước, cổng vòm, mảnh vườn ven sông.', sk: {phan_tu: [
    {loai: 'land_fence', id: 'v', x: 100, y: 120, w: 300, h: 180, canhRao: ['trai', 'duoi', 'phai'], boSong: 'tren', hienTuBuoc: 1, nhanManhOBuoc: [1, 3]},
    {loai: 'cylinder_tank', id: 'b', x: 460, y: 60, w: 160, h: 260, mucNuoc: 0.3, doiMucNuoc: [{buoc: 2, muc: 0.7}]},
    {loai: 'arch_bridge', id: 'c', x: 650, y: 80, w: 240, h: 160, kieuVom: 'parabol', trucDoiXung: true},
    {loai: 'route_motion', id: 'r', diem: [100, 420, 400, 380, 800, 430], nhanMoc: ['A', '', 'B'], loaiPhuongTien: 'tau', doiViTri: [{buoc: 3, vi_tri: 1}]},
    {loai: 'chart_25d', id: 'k', x: 650, y: 260, w: 240, h: 140, kieuBieuDo: 'cot', giaTri: [1, 2, 3]},
    {loai: 'dim_line', id: 'd', x: 100, y: 300, x2: 400, y2: 300, lech: 30, nhan: 'y'}]}},
  {ten: 'xe ngoài đề', de: 'Một ca nô xuôi dòng từ bến A.', sk: {phan_tu: [
    {loai: 'route_motion', id: 'r', diem: [100, 300, 800, 300], loaiPhuongTien: 'xe', hienTuBuoc: 1, nhanManhOBuoc: [1], doiViTri: [{buoc: 2, vi_tri: 0.5}, {buoc: 3, vi_tri: 1}]}]}},
  {ten: 'hộp trong bài tài chính', de: 'Gửi ngân hàng 100 triệu với lãi suất 7%.', sk: {phan_tu: [0, 1, 2].map((i) => ({loai: 'box_item', id: 'h' + i, x: 100 + 250 * i, y: 100, w: 150, h: 200, hienTuBuoc: i + 1}))}},
  {ten: 'sông tràn khung + chart thiếu giaTri + dim_line suy biến', de: null, sk: {phan_tu: [
    {loai: 'land_fence', id: 'v', x: 100, y: 20, w: 300, h: 180, boSong: 'tren'},
    {loai: 'chart_25d', id: 'k', x: 500, y: 100, w: 200, h: 200, giaTri: []},
    {loai: 'dim_line', id: 'd', x: 10, y: 10, x2: 10, y2: 10}]}},
];
const pyMo = JSON.parse(execFileSync('python', ['-X', 'utf8', '-c', [
  'import sys, json', 'sys.path.insert(0, "scripts")', 'import san_khau_dong as s',
  'ds = json.loads(sys.stdin.read())',
  'print(json.dumps([sorted({x.split(":")[0] for x in s.kiem_san_khau_dong(m["sk"], 3, m["de"])}) for m in ds]))'].join('\n')],
{cwd: GOC, input: JSON.stringify(MO), encoding: 'utf8'}));
MO.forEach((m, i) => t(`${m.ten}: cùng mã lỗi (${pyMo[i].join(', ') || 'đạt'})`, () => {
  const js = [...new Set(J(ctx.kiemSanKhauDong_(m.sk, 3, m.de)).map((x) => x.split(':')[0]))].sort();
  assert.deepStrictEqual(js, pyMo[i]);
}));
t('mã lỗi mong đợi: SKD_XE_NGOAI_DE / SKD_HOP_TAI_CHINH / SKD_TRAN_KHUNG + SKD_THIEU_TOA_DO', () => {
  assert.ok(pyMo[0].length === 0 && pyMo[1].includes('SKD_XE_NGOAI_DE') && pyMo[2].includes('SKD_HOP_TAI_CHINH'));
  assert.ok(pyMo[3].includes('SKD_TRAN_KHUNG') && pyMo[3].includes('SKD_THIEU_TOA_DO'));
});

console.log('3. Bài TT / VD mới: không tu_sinh_svg, không người que');
t('dungTuSinh_ = false cho bài TT / VD khóa tuyến (kể cả đề "giàu hình" như cầu vòm / Koch)', () => {
  assert.strictEqual(ctx.dungTuSinh_({mon: 'THUC_TE', de_bai: 'bông tuyết Koch'}, kbMau('THUC_TE', 'Bông tuyết Koch, cầu vòm parabol', 4)), false);
  assert.strictEqual(ctx.dungTuSinh_({mon: 'XAC_SUAT', chi_dao: 'tự sinh svg'}, kbMau('XAC_SUAT', 'Monty Hall ba cánh cửa', 4)), false);
});
t('tuCuuTang2_ (mọi lối tự cứu cũ) -> sanKhauDong, không tu_sinh kho_manh_svg', () => {
  const kb = kbMau('THUC_TE', DE[0][1]);
  kb.khung4tang.canh_3d_vector = {khuon: 'hop'};
  assert.strictEqual(ctx.tuCuuTang2_(kb, {mon: 'THUC_TE', id: 'TT1'}, 't2_trong'), true);
  assert.ok(kb.sanKhauDong && kb.sanKhauDong.dang === 'land_fence' && kb.tuyen_t2 === 'san_khau_dong');
  assert.ok(!kb.khung4tang.tu_sinh && !kb.khung4tang.canh_3d_vector);
  assert.strictEqual(ctx.coSanKhauDongHopLe_(kb), true);
});
t('tuCuuSanKhauDong_: kịch bản < 3 bước -> bổ sung 3 bước, gắn đặc tả hợp lệ', () => {
  const kb = {mon: 'XAC_SUAT', de_bai: DE[14][1], canh: [{loi_thoai: 'Có ba hộp bi'}, {loi_thoai: 'Lấy mỗi hộp một bi'}], khung4tang: {buoc: [{nhan: 'a'}]}};
  assert.strictEqual(ctx.tuCuuSanKhauDong_(kb, {}), true);
  assert.ok(kb.khung4tang.buoc.length >= 3 && ctx.coSanKhauDongHopLe_(kb));
});
t('huongDanKhoManhSvg_: gỡ 5 mảnh người que, Tầng 2 = sanKhauDong', () => {
  for (const mon of ['THUC_TE', 'XAC_SUAT']) {
    const s = ctx.huongDanKhoManhSvg_({mon});
    assert.ok(!/nguoi_que|Người que Story Math/.test(s) && /sanKhauDong/.test(s), s.slice(0, 120));
  }
});
t('huongDanSanKhauDong_: mô tả đủ 6 mô hình thực tế + luật xe / tài chính, cấm người que', () => {
  const s = ctx.huongDanSanKhauDong_(kbMau('THUC_TE', DE[0][1]), {de_bai: DE[0][1]});
  for (const l of ['land_fence', 'cylinder_tank', 'arch_bridge', 'route_motion', 'chart_25d', 'dim_line']) assert.ok(s.includes(l), l);
  assert.ok(/CHỈ "xe" khi đề có xe cộ/.test(s) && /CẤM khối hộp cho bài tiền bạc/.test(s) && /CẤM người que/.test(s));
});
t('lapSanKhauDong_: gắn cờ tuyen_t2 ngay cả khi Gemini trượt cổng', () => {
  const kb = kbMau('THUC_TE', DE[0][1]);
  delete kb.tuyen_t2;
  vm.runInContext('goiGemini_ = function () { return {mo_ta: "x", phan_tu: []}; };', ctx);
  assert.strictEqual(ctx.lapSanKhauDong_(kb, {id: 'TT9'}, {}), false);
  assert.strictEqual(kb.tuyen_t2, 'san_khau_dong');
});

console.log('4. BoPhan1.gs: chốt tự cứu + giữ đặc tả qua lượt sửa');
const bp1 = fs.readFileSync(path.join(GOC, 'BoPhan1.gs'), 'utf8');
t('sau lapSanKhauDong_: laBaiSanKhauDong_ -> tuyen_t2 + tuCuuSanKhauDong_ khi chưa hợp lệ (0 API, không phụ thuộc quỹ key)', () => {
  const i = bp1.indexOf('lapSanKhauDong_(kb, r, sn)'), j = bp1.indexOf('tuCuuSanKhauDong_(kb, r)', i), k = bp1.indexOf('dungTuSinh_(r, kb)', i);
  assert.ok(i > 0 && j > i && k > j, 'thứ tự lapSanKhauDong_ -> tuCuuSanKhauDong_ -> dungTuSinh_');
});
t('lượt sửa Pre-flight (kbPF) giữ sanKhauDong + tuyen_t2', () => {
  assert.ok(/kb = kbPF;\s*\n\s*if \(skdPF && !kb\.sanKhauDong\)/.test(bp1) && /if \(tuyenPF && !kb\.tuyen_t2\)/.test(bp1));
});
t('schemaSanKhauDong_ có đủ trường mô hình thực tế (canhRao, boSong, mucNuoc, doiMucNuoc, kieuVom, loaiPhuongTien, doiViTri, giaTri, lech)', () => {
  const p = J(ctx.schemaSanKhauDong_()).properties.phan_tu.items.properties;
  for (const k of ['canhRao', 'boSong', 'mucNuoc', 'doiMucNuoc', 'kieuVom', 'trucDoiXung', 'loaiPhuongTien', 'nhanMoc', 'doiViTri', 'kieuBieuDo', 'giaTri', 'nhanCot', 'donVi', 'diemNhan', 'lech', 'chatLieu']) assert.ok(p[k], k);
  assert.strictEqual(p.loai.enum.length, 16);
});

console.log(`\nKẾT QUẢ: ${dat} đạt, ${hong} hỏng`);
process.exit(hong ? 1 : 0);
