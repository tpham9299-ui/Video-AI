// v102.2 "CẮT GIẢM CỔNG CHẶN & NGHIỆM THU BẰNG BÀI THẬT" — kiểm thử nhanh (0 API):
//  1. "2/3" khớp "2/3", "\frac{2}{3}", "0,67" (gốc lỗi DAP_AN_CUOI_SAI 29/11: Number("2/3") = NaN)
//  2. Kịch bản 88 % với de_bai = 5 ĐẬU; chỉ loi_giai <= 3 hoặc < 70 % mới rớt
//  3. KG_THIEU_DAC_TA (thiếu / 1 bước) tự chèn bước toan_canh và không còn chặn
//  4. LockService không tồn tại (Node vm) không làm sập voiKhoa_ / khoaScript_
//  5. Bài xét nghiệm y tế ("Biết rằng ...") không bị gán hop_bi (JS \bbi\b khớp nhầm "biết")
//  6. KB_CUT_CONG_THUC nhận cách đọc tiếng Việt "bốn trên ba"; chỉ còn là cảnh báo
//  7. Bộ lọc 3 cửa cứng BP2 + tự suy nạp đỉnh gốc hình phẳng + vi phạm lớp nhẹ chỉ cảnh báo
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const GOC = path.join(__dirname, '..');
const B = String.fromCharCode(92);   // dấu "\" (tránh lẫn escape)
let dat = 0, hong = 0;
function t(ten, fn) {
  try { fn(); dat++; console.log('  ✓ ' + ten); } catch (e) { hong++; console.log('  ✗ ' + ten + ' — ' + String(e && e.message || e).split('\n')[0]); }
}

// Ngữ cảnh KHÔNG có LockService (giống sinh_de_gh.js trước khi vá)
const props = {};
const ctx = {
  console, JSON, Math, Date,
  PropertiesService: {getScriptProperties: () => ({getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => ({...props})})},
  CacheService: {getScriptCache: () => ({get: () => null, put: () => {}, remove: () => {}})},
  Utilities: {formatDate: () => '2026-11-29', sleep: () => {}},
  Logger: {log: () => {}},
};
vm.createContext(ctx);
for (const f of ['BoPhan1.gs', 'PromptKichBan.gs', 'KiemTraHinh.gs', 'NangCao.gs', 'HinhHoc.gs', 'SanKhau.gs']) {
  vm.runInContext(fs.readFileSync(path.join(GOC, f), 'utf8'), ctx, {filename: f});
}
vm.runInContext('nhatKy_ = function () {}; cauHinh_ = function (k) { return MAC_DINH[k]; }; chNC_ = function () { return ""; };', ctx);

console.log('1. Chuẩn hóa đáp án toán học (DAP_AN_CUOI_SAI)');
t('"2/3" khớp "2/3", "\\frac{2}{3}", "\\dfrac{2}{3}", "0,67", chuỗi có ngoặc kép / ký tự ẩn', () => {
  for (const [a, b] of [['2/3', '2/3'], [B + 'frac{2}{3}', '2/3'], ['2/3', B + 'dfrac{2}{3}'], ['0,67', '2/3'], ['"2/3"', '2/3'], ['2/3​', '2/3'], ['P = 2/3 ≈ 0,67', '2/3'], ['12,5', '12.5'], ['75%', '0.75']]) {
    assert.ok(ctx.dapAnKhopToan_(a, b), JSON.stringify([a, b]));
  }
});
t('đáp án thật sự sai vẫn bị bắt: 3/4 ≠ 2/3, 47 ≠ 48', () => {
  assert.ok(!ctx.dapAnKhopToan_('3/4', '2/3'));
  assert.ok(!ctx.dapAnKhopToan_('47', '48'));
});
t('coDapSo_ nhận đáp án phân số (trước đây Number("2/3") = NaN -> luôn sai)', () => {
  assert.ok(ctx.coDapSo_('2/3', '2/3'));
  assert.ok(ctx.coDapSo_('P(A) = ' + B + 'frac{2}{3}', '2/3'));
});
t('congLocSomBP2_: dap_an "2/3" & dap_an_cuoi "2/3" -> KHÔNG báo DAP_AN_CUOI_SAI', () => {
  const kb = {mon: 'XAC_SUAT', dap_an: '2/3', dap_an_cuoi: '2/3', canh: [{loai: 'dap_an', loi_thoai: 'Xác suất bằng hai phần ba.', noi_dung_man_hinh: ['P = ' + B + 'frac{2}{3}']}],
    khung4tang: {buoc: [{tieu_de: 'Chốt', the: []}], san_khau: {loai: 'so_do_cay'}}};
  const loi = ctx.congLocSomBP2_(kb, {dap_an: '2/3', mon: 'XAC_SUAT'});
  assert.ok(!loi.some((x) => /^DAP_AN_CUOI_SAI/.test(x)), loi.join(' | '));
  const kbSai = JSON.parse(JSON.stringify(kb)); kbSai.dap_an_cuoi = '3/4';
  assert.ok(ctx.congLocSomBP2_(kbSai, {dap_an: '2/3', mon: 'XAC_SUAT'}).some((x) => /^DAP_AN_CUOI_SAI/.test(x)));
});

console.log('2. AI chấm: chỉ loi_giai <= 3 hoặc < 70 % mới rớt');
const ds = ctx.tieuChiYeuCau_(false, 'kb');
const ids = ds.map((x) => x.id);
const diemCho = (base, doi) => Object.fromEntries(ids.map((id) => [id, id in doi ? doi[id] : base]));
t('kịch bản ~88 % với de_bai = 5 (Hook ngắn, đề ghim Tầng 1) -> ĐẬU', () => {
  const kq = ctx.tinhDapUngKb_({diem: diemCho(9, {de_bai: 5, ke_chuyen: 8})}, ds);
  assert.ok(kq.phan_tram >= 85 && kq.phan_tram <= 92, String(kq.phan_tram));
  assert.equal(ctx.quyetDinhKichBanBP2_(kq, []).dat, true, JSON.stringify(kq.nang));
});
t('bam_de / doi_chieu / quy_tac_hoc / ke_chuyen / nhieu_canh thấp -> vẫn ĐẬU khi tổng >= 70 %', () => {
  const kq = ctx.tinhDapUngKb_({diem: diemCho(10, {bam_de: 4, ke_chuyen: 6, nhieu_canh: 6, de_bai: 4})}, ds);
  assert.ok(kq.phan_tram >= 70, String(kq.phan_tram));
  assert.equal(ctx.quyetDinhKichBanBP2_(kq, []).dat, true, JSON.stringify(kq.nang));
});
t('loi_giai = 3 -> RỚT cửa cứng; tổng < 70 % -> RỚT cửa mềm', () => {
  assert.equal(ctx.quyetDinhKichBanBP2_(ctx.tinhDapUngKb_({diem: diemCho(10, {loi_giai: 3})}, ds), []).cua, 'cung');
  const thap = ctx.tinhDapUngKb_({diem: diemCho(6, {loi_giai: 6})}, ds);
  assert.equal(ctx.quyetDinhKichBanBP2_(thap, []).cua, 'mem');
});

console.log('3. Bộ lọc 3 cửa cứng BP2');
t('giữ lại: hỏng cấu trúc, bộ giải hình, đáp án sai, vượt lớp rõ rệt', () => {
  for (const x of ['KHONG_CO_CANH: x', 'HP_DUNG_LOI: x', 'KG_DUNG_LOI: x', 'HP_DIEM_KHONG_TON_TAI: x', 'DAP_AN_CUOI_SAI: x', 'XS_SAI_DAP_SO: x', 'DAP_AN_NGAY: x', 'VI_PHAM_CHUONG_TRINH_LOP: x']) assert.ok(ctx.laCuaCungBP2_(x), x);
});
t('gỡ khỏi cửa cứng: HINH_THIEU_DIEM_*, KB_CUT_CONG_THUC, TEX_*, MA_THO_*, t2_trong, KB_DOC_LAP_DE, PHEP_TINH_SAI', () => {
  const l = ctx.locCuaCungBP2_(['HINH_THIEU_DIEM_CANH_3: P', 'HINH_THIEU_DIEM_DE: A', 'KB_CUT_CONG_THUC: cảnh 4', 'TEX_THIEU_NGOAC CANH_2: x', 'MA_THO_HIEN_THI: x', 't2_trong: x', 'KB_DOC_LAP_DE: x', 'PHEP_TINH_SAI_CANH_4: x', 'DAP_AN_CUOI_SAI: x']);
  assert.deepEqual(JSON.parse(JSON.stringify(l.chan)), ['DAP_AN_CUOI_SAI: x']);
  assert.equal(l.mem.length, 8);
});
t('BoPhan1.gs dùng locCuaCungBP2_ ở vòng kiểm tĩnh và Pre-flight', () => {
  const s = fs.readFileSync(path.join(GOC, 'BoPhan1.gs'), 'utf8');
  assert.ok((s.match(/locCuaCungBP2_\(/g) || []).length >= 4);
});

console.log('4. KG_THIEU_DAC_TA tự chèn bước toan_canh');
t('hinh_khong_gian chỉ 1 bước -> chèn bước 1 toan_canh, không còn KG_THIEU_DAC_TA', () => {
  const kb = {id: 'KG1', luong: 'hinh_hoc_thuan', mon: 'HINH_HOC', de_bai: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a.',
    canh: [{so: 1, loai: 'hook', loi_thoai: 'Khoảng cách này bằng bao nhiêu?'}, {so: 2, loai: 'de_bai', loi_thoai: 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a.'},
      {so: 3, loai: 'tinh_toan', loi_thoai: 'Ta dựng đường cao SH của hình chóp.'}],
    hinh_khong_gian: {khoi: {loai: 'chop', day: 'ABCD'}, buoc: [{canh: 3, nhan: 'Dựng', xoay: [{goc_nhin: 'nhin_day', moc_xoay: 'dựng đường cao SH'}]}]}};
  const kq = ctx.kiemKhongGian_(kb);
  assert.ok(!kq.nang.some((x) => /^KG_THIEU_DAC_TA/.test(x)), kq.nang.join(' | '));
  assert.equal(kb.hinh_khong_gian.buoc.length, 2);
  assert.equal(kb.hinh_khong_gian.buoc[0].xoay[0].goc_nhin, 'toan_canh');
  assert.equal(kb.hinh_khong_gian.buoc[0].canh, 2);
});
t('hinh_khong_gian không có bước nào -> chèn toan_canh (không loại bài)', () => {
  const kb = {de_bai: 'x', canh: [{so: 1, loai: 'de_bai', loi_thoai: 'Đề'}], hinh_khong_gian: {khoi: {loai: 'chop'}}};
  assert.ok(ctx.tuChenToanCanhKG_(kb));
  assert.equal(kb.hinh_khong_gian.buoc[0].xoay[0].goc_nhin, 'toan_canh');
});

console.log('5. LockService không tồn tại');
t('typeof LockService === "undefined" trong ngữ cảnh kiểm thử', () => assert.equal(vm.runInContext('typeof LockService', ctx), 'undefined'));
t('voiKhoa_ / khoaScript_ không sập, vẫn chạy hàm và trả kết quả', () => {
  assert.equal(ctx.voiKhoa_(1000, () => 42), 42);
  const k = ctx.khoaScript_();
  assert.equal(k.tryLock(10), true);
  k.releaseLock();
});
t('sinh_de_gh.js có mock LockService; chay_bp1.js ghi kịch bản lớn vào thư mục giả (không DRIVE_KICH_BAN)', () => {
  assert.ok(/LockService:\s*\{getScriptLock/.test(fs.readFileSync(path.join(GOC, 'scripts/bophan1/sinh_de_gh.js'), 'utf8')));
  assert.ok(/thuMucKhoKichBan_ = function \(\) \{ return __thuMuc; \}/.test(fs.readFileSync(path.join(GOC, 'scripts/bophan1/chay_bp1.js'), 'utf8')));
});
t('ghiKichBanAnToan_ với thư mục giả: JSON > 8.000 ký tự trả con trỏ DRIVE_JSON (không null)', () => {
  const tep = {};
  ctx.__tm = {createFile: (n, c) => { tep[n] = c; return {getId: () => n}; }};
  ctx.MimeType = {PLAIN_TEXT: 'text/plain'};
  vm.runInContext('thuMucKhoKichBan_ = function () { return __tm; };', ctx);
  const ra = ctx.ghiKichBanAnToan_('VD1', JSON.stringify({x: 'a'.repeat(9000)}));
  assert.ok(ra && /VD1\.json/.test(ra), String(ra));
  assert.ok(tep['VD1.json']);
});

console.log('6. Không gán hop_bi cho bài không có bi');
const deYTe = 'Biết rằng tỉ lệ người mắc bệnh là 2%. Xét nghiệm cho kết quả dương tính đúng 95% với người bệnh. Tính xác suất một người xét nghiệm dương tính thật sự mắc bệnh.';
t('laDeCoBi_: đề xét nghiệm y tế ("Biết rằng...") -> false; đề có bi thật -> true', () => {
  assert.equal(ctx.laDeCoBi_(deYTe.toLowerCase()), false);
  assert.equal(ctx.laDeCoBi_('Biết rằng hộp có 3 bi đỏ và 2 bi xanh'.toLowerCase()), true);
});
t('taoVatXacSuatTheoDe_ / mauTuSinhToiGian_ không chọn hop_bi cho bài xét nghiệm (VD261129-002219-0)', () => {
  const v = ctx.taoVatXacSuatTheoDe_(deYTe, 0);
  assert.ok(!v || v.loai !== 'hop_bi', JSON.stringify(v));
  const m = ctx.mauTuSinhToiGian_({mon: 'XAC_SUAT', de_bai: deYTe}, {de_bai: deYTe});
  assert.ok(!/hop_bi/.test(JSON.stringify(m)), JSON.stringify(m).slice(0, 200));
});
t('prompt không còn ví dụ mặc định "vd hop_bi -> luoi_o"', () => {
  const s = fs.readFileSync(path.join(GOC, 'PromptKichBan.gs'), 'utf8');
  assert.ok(!s.includes('(vd hop_bi -> luoi_o'));
  assert.ok(s.includes('TUYỆT ĐỐI KHÔNG hop_bi/tui'));
});

console.log('7. KB_CUT_CONG_THUC nhận cách đọc tiếng Việt');
t('"bốn trên ba", "4 phần 3", "một phẩy ba ba" khớp \\frac{4}{3}', () => {
  for (const loi of ['Tỉ số bằng bốn trên ba.', 'Ta được 4 phần 3.', 'Kết quả xấp xỉ 1,33.', 'Ta lấy 4 chia 3.']) assert.ok(ctx.loiNoiSo_(loi, B + 'frac{4}{3}'), loi);
});

console.log('8. Hình phẳng: tự suy nạp đỉnh gốc');
t('bước 1 chỉ (O), bước 2 dùng A, đề "tam giác ABC nội tiếp (O)" -> gộp thành tam_giac_noi_tiep ABC', () => {
  const kb = {de_bai: 'Cho tam giác ABC nội tiếp đường tròn (O). Gọi M là trung điểm của BC.', hinh_phang_chuan: {phep_dung: [
    {id: 'd1', loai: 'duong_tron', tam: 'O', khi_noi: 'đường tròn tâm O'}, {id: 'd2', loai: 'trung_diem', ten: 'M', doan: 'BC', khi_noi: 'trung điểm'}]}};
  const ra = ctx.tuSuyDinhGocHinhPhang_(kb);
  assert.ok(/HP_TU_SUY_DINH_GOC/.test(ra), ra);
  assert.equal(kb.hinh_phang_chuan.phep_dung[0].loai, 'tam_giac_noi_tiep');
  assert.equal(ctx.kiemThuTuPhepDungHinhPhang_(kb.hinh_phang_chuan.phep_dung), '');
});
t('đề không nêu tên hình gốc -> không tự bịa, giữ lỗi rõ ràng', () => {
  const kb = {de_bai: 'Cho đường tròn (O) và điểm A.', hinh_phang_chuan: {phep_dung: [{id: 'd1', loai: 'duong_tron', tam: 'O'}, {id: 'd2', loai: 'trung_diem', ten: 'M', doan: 'AB'}]}};
  assert.equal(ctx.tuSuyDinhGocHinhPhang_(kb), '');
});

console.log('9. Vi phạm lớp: nghi ngờ nhẹ chỉ cảnh báo');
t('lớp 10 nhắc "cấp số nhân" -> cảnh báo mềm; lớp 10 dùng đạo hàm -> lỗi cứng', () => {
  const kb = (s) => ({canh: [{loai: 'tinh_toan', loi_thoai: s, noi_dung_man_hinh: []}]});
  const nhe = ctx.danhGiaKichBan_(kb('Số tiền tăng theo cấp số nhân công bội 1,05.'), '1', 'THUC_TE', '', null, 'đề', '10');
  assert.ok(!nhe.nang.some((x) => /^VI_PHAM_CHUONG_TRINH_LOP/.test(x)));
  assert.ok(nhe.nhe.some((x) => /CANH_BAO_LOP_NHE/.test(x)));
  const cung = ctx.danhGiaKichBan_(kb("Ta tính đạo hàm f'(x) = 2x - 4 rồi cho bằng 0."), '1', 'THUC_TE', '', null, 'đề', '10');
  assert.ok(cung.nang.some((x) => /^VI_PHAM_CHUONG_TRINH_LOP/.test(x)), cung.nang.join(' | '));
});
t('prompt giải BP1 có dòng CHỐT LỚP 10 (không đạo hàm, không cấp số nhân)', () => {
  const s = ctx.yeuCauKienThucLop_('10', 'THUC_TE');
  assert.ok(/^CHỐT LỚP 10: KHÔNG đạo hàm/.test(s) && /cấp số nhân/.test(s));
});

console.log('\ntest_v102_2_cat_cong: ' + dat + ' đạt, ' + hong + ' hỏng');
process.exit(hong ? 1 : 0);
