// v103 (Phần 1/2) — kiểm thử phía Apps Script (0 API): bản đôi JS của sân khấu động + khóa toán T3, so khớp với Python.
//  1. kiemSanKhauDong_ (SanKhau.gs) cho CÙNG mã lỗi với san_khau_dong.kiem_san_khau_dong trên bộ mẫu chung
//  2. kiemChuoiDangThuc_ / chuanKyHieuXacSuat_ khớp khung4tang/toan_hien_thi.py (chặn "S_2 = 100 dm^2 = 500/9 - 2000/81")
//  3. schemaSanKhauDong_ khớp schema/kich_ban_bp2.json -> san_khau_dong (một nguồn chân lý)
//  4. lapSanKhauDong_: cổng từ chối -> Gemini sửa tối đa 2 lần kèm lý do; vẫn hỏng -> không gắn (giữ sân khấu cũ)
//  5. loiDangThucKb_ gom TOAN_DANG_THUC_SAI + chuẩn ký hiệu xác suất tại chỗ; congLocSomBP2_ coi sanKhauDong hợp lệ là có hình T2
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const {execFileSync} = require('child_process');

const GOC = path.join(__dirname, '..');
let dat = 0, hong = 0;
const J = (v) => JSON.parse(JSON.stringify(v));   // mảng tạo trong vm khác realm -> so qua JSON
function t(ten, fn) {
  try { fn(); dat++; console.log('  ✓ ' + ten); } catch (e) { hong++; console.log('  ✗ ' + ten + ' — ' + String(e && e.message || e).split('\n')[0].slice(0, 300)); }
}

const props = {};
const ctx = {
  console, JSON, Math, Date,
  PropertiesService: {getScriptProperties: () => ({getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => ({...props})})},
  CacheService: {getScriptCache: () => ({get: () => null, put: () => {}, remove: () => {}})},
  Utilities: {formatDate: () => '2026-12-01', sleep: () => {}},
  Logger: {log: () => {}},
};
vm.createContext(ctx);
for (const f of ['BoPhan1.gs', 'PromptKichBan.gs', 'KiemTraHinh.gs', 'NangCao.gs', 'HinhHoc.gs', 'SanKhau.gs']) {
  vm.runInContext(fs.readFileSync(path.join(GOC, f), 'utf8'), ctx, {filename: f});
}
const nhatKy = [];
vm.runInContext('cauHinh_ = function (k) { return MAC_DINH[k]; }; chNC_ = function () { return ""; }; conDuGoiGemini_ = function () { return true; };', ctx);
ctx.nhatKy_ = (a, b) => { nhatKy.push(a + ' ' + b); };

// ---- bộ mẫu dùng chung với Python
const MAU = {
  luoi: {phan_tu: [
    {loai: 'grid', id: 'luoi', x: 300, y: 60, w: 330, h: 330, hang: 3, cot: 3, o_khoet: [0, 2, 6, 8], danh_so: true, hienTuBuoc: 1, gachBoOBuoc: [2], nhanManhOBuoc: [4]},
    {loai: 'line', id: 'canh', x: 300, y: 420, x2: 630, y2: 420, nhan: 'a = 30 cm', hienTuBuoc: 1},
    {loai: 'rect', id: 'con', x: 410, y: 60, w: 110, h: 330, hienTuBuoc: 3}]},
  hop: {phan_tu: [
    {loai: 'box_item', id: 'h1', x: 80, y: 140, w: 200, h: 200, bi: ['do', 'xanh'], hienTuBuoc: 1, doiTrangThai: [{buoc: 2, trang_thai: 'mo'}]},
    {loai: 'box_item', id: 'h2', x: 360, y: 140, w: 200, h: 200, bi: ['vang'], hienTuBuoc: 1, doiTrangThai: [{buoc: 3, trang_thai: 'mo'}]},
    {loai: 'box_item', id: 'h3', x: 640, y: 140, w: 200, h: 200, hienTuBuoc: 1, gachBoOBuoc: [4]}]},
  so_do_chu: {phan_tu: [
    {loai: 'rect', id: 'o1', x: 20, y: 200, w: 260, h: 90, nhan: 'Hình vuông cạnh 30', hienTuBuoc: 1},
    {loai: 'arrow', id: 'm1', x: 285, y: 245, x2: 325, y2: 245, hienTuBuoc: 2},
    {loai: 'rect', id: 'o2', x: 330, y: 200, w: 260, h: 90, nhan: 'Khoét 4 góc vuông', hienTuBuoc: 3},
    {loai: 'rect', id: 'o3', x: 640, y: 200, w: 260, h: 90, nhan: 'Mục tiêu: S = ?', hienTuBuoc: 4}]},
  dung_im: {phan_tu: [
    {loai: 'circle', id: 'c1', x: 100, y: 100, r: 40}, {loai: 'circle', id: 'c2', x: 300, y: 100, r: 40},
    {loai: 'polygon', id: 'p', diem: [400, 300, 500, 300, 450, 380]}, {loai: 'path', id: 'd', d: 'M 600 400 L 700 300 Q 800 250 880 300'}]},
  tran_nhan: {phan_tu: [
    {loai: 'circle', id: 'c1', x: 900, y: 100, r: 40, hienTuBuoc: 2}, {loai: 'tree_node', id: 'n', x: 100, y: 250, nhan: 'Xác suất của biến cố đối là', hienTuBuoc: 3},
    {loai: 'path', id: 'd', d: 'M 10 10 l 5 5', hienTuBuoc: 4}, {loai: 'label', id: 'l', x: 400, y: 450, nhan: '<b>x</b>'}, {loai: 'star', id: 's'}]},
  rong: {phan_tu: []},
};
const DONG = [
  'S_2 = 100 dm^2 = \\frac{500}{9} - \\frac{2000}{81}', '100 = 500/9 - 2000/81', 'S_2 = 100 \\text{ dm}^2 = 500/9 - 2000/81',
  'S = \\frac{1}{2} \\cdot 6 \\cdot 8 = 24 \\text{ cm}^2', 'P = \\frac{2}{3} \\approx 0{,}67', 'V = 54\\pi \\approx 169{,}6 \\text{ cm}^3',
  'P(X \\ge 1) = 1 - P(X = 0) = 1 - 0{,}25 = 0{,}75', '500.000 + 250.000 = 750.000 đồng', '\\sqrt{16} = 4 = 5', '2^{10} = 1024', '-2^2 = -4',
  '75% = 0,75', 'x = 3', '1 + 1 = 3', 'P = \\frac{3}{8} \\approx 0{,}5',
];
const XS = ['P >= 1 = 1 - P(0)', 'P(\\bar A) = 0,2', 'P \\bar{A} = 1 - P(A)', 'P(A) = 0,5', 'P(≥ 2) = 0,3'];

// ---- kết quả Python (cùng bộ mẫu)
const py = JSON.parse(execFileSync('python', ['-X', 'utf8', '-c', `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(GOC, 'scripts'))})
import san_khau_dong as s
from khung4tang import toan_hien_thi as T
v = json.loads(sys.stdin.read())
print(json.dumps({
  "skd": {k: [x.split(":")[0] for x in s.kiem_san_khau_dong(m, 5)] for k, m in v["mau"].items()},
  "dong": [[x.split(":")[0] for x in T.kiem_chuoi_dang_thuc(d)] for d in v["dong"]],
  "gt": [T.gia_tri_ve(d) for d in v["ve"]],
  "xs": [T.chuan_ky_hieu_xac_suat(d) for d in v["xs"]],
}, ensure_ascii=False))
`], {input: JSON.stringify({mau: MAU, dong: DONG, xs: XS, ve: ['\\frac{500}{9} - \\frac{2000}{81}', '100 \\text{ dm}^2', '-2^2', '2^{-1}', '75%', 'x + 1', '3(2+1)']}), encoding: 'utf8', timeout: 60000}));

console.log('1. Cổng kiểm định sanKhauDong JS = Python');
for (const k of Object.keys(MAU)) {
  t('mẫu "' + k + '": cùng mã lỗi (' + (py.skd[k].join(', ') || 'đạt') + ')', () => {
    assert.deepStrictEqual(J(ctx.kiemSanKhauDong_(JSON.parse(JSON.stringify(MAU[k])), 5).map((x) => x.split(':')[0])), py.skd[k]);
  });
}
t('sơ đồ chữ bị chặn SKD_SO_DO_CHU; lưới / hộp đạt', () => {
  assert.ok(py.skd.so_do_chu.includes('SKD_SO_DO_CHU'));
  assert.deepStrictEqual([py.skd.luoi, py.skd.hop], [[], []]);
});

console.log('2. Khóa đẳng thức + ký hiệu xác suất JS = Python');
t('kiemChuoiDangThuc_ cùng kết quả ' + DONG.length + ' dòng', () => {
  assert.deepStrictEqual(J(DONG.map((d) => ctx.kiemChuoiDangThuc_(d).map((x) => x.split(':')[0]))), py.dong);
});
t('chặn "S_2 = 100 dm^2 = 500/9 - 2000/81" và "100 = 500/9 - 2000/81"', () => {
  assert.ok(ctx.kiemChuoiDangThuc_(DONG[0]).length && ctx.kiemChuoiDangThuc_(DONG[1]).length);
});
t('giá trị vế số học JS = Python (phân số, đơn vị, mũ âm, %, nhân ngầm, vế có biến = null)', () => {
  const js = ['\\frac{500}{9} - \\frac{2000}{81}', '100 \\text{ dm}^2', '-2^2', '2^{-1}', '75%', 'x + 1', '3(2+1)'].map(ctx.giaTriVeSo_);
  js.forEach((v, i) => assert.ok(v === py.gt[i] || (v !== null && py.gt[i] !== null && Math.abs(v - py.gt[i]) < 1e-9), JSON.stringify([i, v, py.gt[i]])));
});
t('chuanKyHieuXacSuat_ JS = Python ("P >= 1 = 1 - P(0)" -> "P(X \\ge 1) = 1 - P(X = 0)")', () => {
  assert.deepStrictEqual(J(XS.map((x) => ctx.chuanKyHieuXacSuat_(x))), py.xs);
  assert.strictEqual(py.xs[0], 'P(X \\ge 1) = 1 - P(X = 0)');
});

console.log('3. Schema một nguồn chân lý');
t('schemaSanKhauDong_ khớp schema/kich_ban_bp2.json -> san_khau_dong', () => {
  const sc = JSON.parse(fs.readFileSync(path.join(GOC, 'schema', 'kich_ban_bp2.json'), 'utf8'));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ctx.schemaSanKhauDong_())), sc.san_khau_dong);
});
t('prompt sanKhauDong nêu luật cứng (đúng số lượng, >= 3 biến đổi, cấm sơ đồ chữ, khung 920×500)', () => {
  const p = ctx.huongDanSanKhauDong_({de_bai: 'Đề X', khung4tang: {buoc: [{nhan: 'Đề'}, {nhan: 'Tính'}, {nhan: 'Đáp án'}]}}, {});
  for (const cum of ['viewBox 0 0 920 500', 'SỐ LƯỢNG', '3 BƯỚC KHÁC NHAU', 'CẤM TUYỆT ĐỐI sơ đồ', 'BƯỚC 3']) assert.ok(p.includes(cum), cum);
});

console.log('4. lapSanKhauDong_: tự sửa tối đa 2 lần kèm lý do');
const kbMau = () => ({mon: 'XAC_SUAT', de_bai: 'Có 3 hộp...', khung4tang: {buoc: [{nhan: 'Đề'}, {nhan: 'B2'}, {nhan: 'B3'}, {nhan: 'B4'}, {nhan: 'B5'}]}});
t('lần đầu sơ đồ chữ -> gửi lý do SKD_SO_DO_CHU -> lần 2 đạt -> gắn kb.sanKhauDong', () => {
  const prompts = [];
  const tra = [MAU.so_do_chu, MAU.hop];
  ctx.goiGemini_ = (p) => { prompts.push(p); return JSON.parse(JSON.stringify(tra.shift())); };
  const kb = kbMau();
  assert.strictEqual(ctx.lapSanKhauDong_(kb, {id: 'VD1'}, {}), true);
  assert.strictEqual(prompts.length, 2);
  assert.ok(prompts[1].includes('SKD_SO_DO_CHU') && prompts[1].includes('LÝ DO CỤ THỂ'));
  assert.ok(kb.sanKhauDong && kb.sanKhauDong.phan_tu.length === 3 && ctx.coSanKhauDongHopLe_(kb));
});
t('hỏng cả 3 lượt -> dừng sau đúng 2 lần sửa, không gắn đặc tả rác', () => {
  let n = 0;
  ctx.goiGemini_ = () => { n++; return JSON.parse(JSON.stringify(MAU.dung_im)); };
  const kb = kbMau();
  assert.strictEqual(ctx.lapSanKhauDong_(kb, {id: 'VD2'}, {}), false);
  assert.strictEqual(n, 3);
  assert.ok(!kb.sanKhauDong && kb.skd_da_thu);
});
t('laBaiSanKhauDong_: chỉ TT / VD ngắn (bỏ Hình học, -10P)', () => {
  assert.ok(ctx.laBaiSanKhauDong_({}, kbMau()));
  assert.ok(ctx.laBaiSanKhauDong_({}, Object.assign(kbMau(), {mon: 'THUC_TE'})));
  assert.ok(!ctx.laBaiSanKhauDong_({}, Object.assign(kbMau(), {mon: 'HINH_PHANG'})));
  assert.ok(!ctx.laBaiSanKhauDong_({id: 'TT1-10P'}, Object.assign(kbMau(), {mon: 'THUC_TE', id: 'TT1-10P'})));
});

console.log('5. BP2: lỗi đẳng thức + cửa T2');
t('loiDangThucKb_ bắt đẳng thức lệch ở thẻ T3 + cảnh, chuẩn ký hiệu xác suất tại chỗ', () => {
  const kb = {khung4tang: {buoc: [{the: [{loai: 'cong_thuc', dong: ['S_2 = 100 = 500/9 - 2000/81', 'P >= 1 = 1 - P(0)']}]}]},
    canh: [{noi_dung_man_hinh: ['1 + 1 = 3']}]};
  const loi = ctx.loiDangThucKb_(kb);
  assert.strictEqual(loi.length, 2);
  assert.ok(loi.every((x) => /^TOAN_DANG_THUC_SAI/.test(x)));
  assert.strictEqual(kb.khung4tang.buoc[0].the[0].dong[1], 'P(X \\ge 1) = 1 - P(X = 0)');
});
t('TOAN_DANG_THUC_SAI không phải cửa cứng (chỉ kích 1 lượt AI sửa, sau đó cảnh báo)', () => {
  const l = ctx.locCuaCungBP2_(['TOAN_DANG_THUC_SAI: x']);
  assert.strictEqual(l.chan.length, 0);
});
t('congLocSomBP2_: XAC_SUAT có sanKhauDong hợp lệ -> không báo t2_trong', () => {
  const kb = Object.assign(kbMau(), {dap_an_cuoi: '1/3', sanKhauDong: JSON.parse(JSON.stringify(MAU.hop))});
  const loi = ctx.congLocSomBP2_(kb, {dap_an: '1/3', mon: 'XAC_SUAT'});
  assert.ok(!loi.some((x) => /^t2_trong/.test(x)), loi.join(' | '));
  const kb2 = Object.assign(kbMau(), {dap_an_cuoi: '1/3'});
  assert.ok(ctx.congLocSomBP2_(kb2, {dap_an: '1/3', mon: 'XAC_SUAT'}).some((x) => /^t2_trong/.test(x)));
});
t('BoPhan1.gs: lapSanKhauDong_ cắm sau apHopDongVaoKb_, lapTuSinh_ bỏ qua khi sanKhauDong hợp lệ, giữ đặc tả qua lượt sửa', () => {
  const s = fs.readFileSync(path.join(GOC, 'BoPhan1.gs'), 'utf8');
  const i = s.indexOf('apHopDongVaoKb_(kb, r);'), j = s.indexOf('lapSanKhauDong_(kb, r, sn)');
  assert.ok(i > 0 && j > i && j - i < 800);
  assert.ok((s.match(/!coSkd_\(\) && conDuGoiGemini_\(\)/g) || []).length >= 2);
  assert.ok(s.includes('TOAN_DANG_THUC_SAI') && s.includes('if (skdCu && !kb.sanKhauDong)'));
});

console.log('\nKẾT QUẢ: ' + dat + ' đạt, ' + hong + ' hỏng');
process.exit(hong ? 1 : 0);
