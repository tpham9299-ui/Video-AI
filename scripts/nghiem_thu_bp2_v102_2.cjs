// v102.2 NGHIỆM THU BẰNG BÀI THẬT (live dry-run, 0 API): chạy ĐÚNG chuỗi hàm BP2 của mã .gs trên kịch bản mẫu thật
// (tái hiện các ca bị từ chối sáng 29/11), rồi chuanbi.py --gia-lap trên bản kịch bản BP2 sẽ lưu.
//   chuanBiKichBan_ (Auto-fix) -> danhGiaKichBan_ (kiểm tĩnh) -> [lọc 3 cửa cứng] -> congLocSomBP2_ (Pre-flight)
//   -> chotHinhHocTruocLuu_ (bộ giải Python thật) -> quyetDinhKichBanBP2_ (điểm AI mô phỏng theo log 29/11, máy không gọi Gemini)
// Dùng: node scripts/nghiem_thu_bp2_v102_2.cjs [thư_mục_mã_gốc] [--khong-chuanbi]
//   thư_mục_mã_gốc: mặc định repo này; truyền bản sạch (git worktree HEAD) để so TRƯỚC / SAU.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {execFileSync, spawnSync} = require('child_process');

const REPO = path.join(__dirname, '..');
const GOC = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : REPO);
const KHONG_CHUANBI = process.argv.includes('--khong-chuanbi');
const PY = process.platform === 'win32' ? 'python' : 'python3';
const B = String.fromCharCode(92);

function goiPy(tep, kb, them) {
  try {
    const ra = execFileSync(PY, [path.join(GOC, 'scripts', tep), '-', ...(them || [])],
      {input: JSON.stringify(kb), timeout: 90000, stdio: ['pipe', 'pipe', 'pipe'], env: {...process.env, PYTHONIOENCODING: 'utf-8'}});
    return JSON.parse(ra.toString('utf8'));
  } catch (e) {
    if (e && e.status === 2 && e.stdout) { try { return JSON.parse(e.stdout.toString('utf8')); } catch (e2) { /* rơi xuống */ } }
    if (e && e.status === 3) return null;
    return null;
  }
}

function taoNguCanh() {
  const props = {};
  const nk = [];
  const ctx = {
    console: {log() {}, error() {}, warn() {}}, JSON, Math, Date,
    SpreadsheetApp: {getActiveSpreadsheet: () => ({getSheetByName: () => null}), flush() {}},
    PropertiesService: {getScriptProperties: () => ({getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => ({...props})})},
    CacheService: {getScriptCache: () => ({get: () => null, put() {}, remove() {}})},
    LockService: {getScriptLock: () => ({tryLock: () => true, waitLock() {}, releaseLock() {}})},
    Utilities: {formatDate: () => '2026-11-29', sleep() {}, computeDigest: () => [1, 2, 3], DigestAlgorithm: {MD5: 'MD5'}},
    Logger: {log() {}},
    kiemHinhPhangMay_: (kb) => goiPy('giai_hinh_phang.py', kb, ['--chi-kiem']),
    kiemKhongGianMay_: (kb) => goiPy('giai_hinh_khong_gian.py', kb, ['--chi-kiem']),
    kiemTuSinhMay_: (kb) => goiPy('tu_sinh_svg.py', kb, ['--chi-kiem']),
    kiemSanKhau2DMay_: (kb) => goiPy('tu_sinh_svg.py', kb, ['--chi-kiem', '--kiem-2d']),
    duPhongT2May_: (kb) => goiPy('du_phong_t2.py', kb, []),
  };
  try { ctx.TEN_THUONG_HIEU_ = JSON.parse(fs.readFileSync(path.join(GOC, 'phong_cach.json'), 'utf8')).thuongHieu.ten; } catch (e) { ctx.TEN_THUONG_HIEU_ = 'Story Math'; }
  vm.createContext(ctx);
  for (const f of ['BoPhan1.gs', 'PromptKichBan.gs', 'KiemTraHinh.gs', 'NangCao.gs', 'SanPham.gs', 'HinhHoc.gs', 'SanKhau.gs']) {
    const p = path.join(GOC, f);
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, {filename: f});
  }
  ctx.__nk = nk;
  vm.runInContext(`
    nhatKy_ = function (m, nd) { __nk.push(m + ': ' + String(nd).slice(0, 300)); };
    guiZalo_ = function () {}; baoZaloDe_ = function () {};
    cauHinh_ = function (k) { return MAC_DINH[k]; };
    chNC_ = function () { return ''; };
    quyTacHocChoKiemDuyet_ = function () { return []; };
  `, ctx);
  return ctx;
}

const doc = (f) => JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8'));
// Ba mảng (+1 hình phẳng) tái hiện đúng các ca bị từ chối sáng 29/11
function caThu() {
  const xs = doc('mau/v98_1/cay_bayes.json');
  xs.dap_an_cuoi = B + 'frac{9}{11}';   // ca "2/3" != "2/3": đáp án phân số khác cách viết
  const tt = doc('mau/v99_1/koch_dao.json');
  const kg = doc('mau/v97/vuong_goc_sa.json');
  kg.hinh_khong_gian.buoc = kg.hinh_khong_gian.buoc.slice(-1);   // ca KG_THIEU_DAC_TA: chỉ còn 1 bước, thiếu bước mở đề toan_canh
  const hp = doc('mau/hinh_phang/am_vuong_de.json');
  const goc = hp.hinh_phang_chuan.phep_dung[0];
  hp.hinh_phang_chuan.phep_dung[0] = {id: goc.id || 'd1', loai: 'duong_tron', tam: goc.tam || 'O', khi_noi: goc.khi_noi};   // ca HP_DIEM_KHONG_TON_TAI (điểm A)
  // điểm AI mô phỏng đúng hồ sơ log 29/11: tổng ~88-92 % nhưng de_bai / bam_de / doi_chieu thấp
  const diem88 = {de_bai: 5, bam_de: 6, loi_giai: 10, dap_an: 10, thu_lai: 10, ke_chuyen: 10, nhieu_canh: 9, bo_cuc: 10, tham_my: 9};
  return [
    {mang: 'XÁC SUẤT', r: {id: 'NT-XS-BAYES', mon: 'XAC_SUAT', lop: '12', de_bai: xs.de_bai, dap_an: '9/11'}, kb: xs, diem: diem88, lechBanChat: true},
    {mang: 'THỰC TẾ', r: {id: 'NT-TT-KOCH', mon: 'THUC_TE', lop: '11', de_bai: tt.de_bai, dap_an: tt.dap_an || '138,6'}, kb: tt, diem: diem88},
    {mang: 'HÌNH KHÔNG GIAN', r: {id: 'NT-KG-SA', mon: 'HINH_HOC', lop: '11', de_bai: kg.de_bai, dap_an: kg.dap_an}, kb: kg, diem: diem88},
    {mang: 'HÌNH PHẲNG', r: {id: 'NT-HP-AMDE', mon: 'HINH_HOC', lop: '9', de_bai: hp.de_bai, dap_an: hp.dap_an}, kb: hp, diem: diem88},
  ];
}

function chayBP2(ctx, ca) {
  const kb = JSON.parse(JSON.stringify(ca.kb)), r = ca.r;
  const coLoc = typeof ctx.locCuaCungBP2_ === 'function';
  const loc = (ds) => (coLoc ? ctx.locCuaCungBP2_(ds) : {chan: ds.slice(), mem: []});
  kb.lop = r.lop; kb.id = r.id;
  if (r.mon === 'THUC_TE') kb.mon = 'THUC_TE';
  try { ctx.chuanBiKichBan_(kb, r, {y_tuong: ''}); } catch (e) { return {kb, loai: 'chuanBiKichBan_ lỗi: ' + e.message}; }
  const dg = ctx.danhGiaKichBan_(kb, r.dap_an, r.mon, '', null, r.de_bai, r.lop);
  const ldg = loc(dg.nang);
  let pf = ctx.congLocSomBP2_(kb, r);
  const lpf = loc(pf);
  kb.dap_an = r.dap_an;
  kb.mon = ctx.laMonHinhHoc_(r) ? 'HINH_HOC' : ctx.laMonThucTe_(r) ? 'THUC_TE' : 'XAC_SUAT';
  kb.luong = ctx.xacDinhLuong_(r);
  if (kb.luong === 'hinh_hoc_thuan') ctx.khoaLuongHinhHoc_(kb);
  const chot = ctx.chotHinhHocTruocLuu_(kb);
  const ds = ctx.tieuChiYeuCau_(false, 'kb');
  const j = {diem: Object.fromEntries(ds.map((t) => [t.id, ca.diem[t.id] !== undefined ? ca.diem[t.id] : 8])), van_de: []};
  const dy = ctx.tinhDapUngKb_(j, ds);
  if (ca.lechBanChat && !coLoc) { dy.dat = false; dy.nang.push('doi_chieu_canh'); }   // mã cũ: lech_ban_chat=true là cửa cứng
  const qd = ctx.quyetDinhKichBanBP2_(dy, []);
  const chan = [];
  if (ldg.chan.length) chan.push('kiểm tĩnh: ' + ldg.chan.map((x) => String(x).split(':')[0]).join(', '));
  if (lpf.chan.length) chan.push('Pre-flight: ' + lpf.chan.map((x) => String(x).slice(0, 90)).join(' | '));
  if (chot.length) chan.push('chốt hình học: ' + chot.map((x) => String(x).slice(0, 90)).join(' | '));
  if (!qd.dat) chan.push('AI ' + dy.phan_tram + '%: ' + qd.ly_do);
  return {kb, chan, mem: ldg.mem.concat(lpf.mem).map((x) => String(x).split(':')[0]), phan_tram: dy.phan_tram,
    tuVa: ctx.__nk.filter((x) => /AUTO_FIX/.test(x) && /toan_canh|HP_TU_SUY|SUY_DINH/.test(x)).slice(-2),
    vaKG: (kb.hinh_khong_gian && kb.hinh_khong_gian.buoc || []).map((b) => (b.xoay || []).map((x) => x.goc_nhin).join('+')).join(' | ')};
}

function chayChuanBi(kb, id) {
  const thu = path.join(REPO, 'out', 'v102_2', id);
  fs.mkdirSync(thu, {recursive: true});
  const tepKb = path.join(thu, 'kich_ban.json');
  fs.writeFileSync(tepKb, JSON.stringify(kb, null, 1));
  const kq = spawnSync(PY, ['-X', 'utf8', path.join(REPO, 'scripts', 'chuanbi.py'), tepKb, '--gia-lap', '--props-ra', path.join(thu, 'props.json')],
    {cwd: REPO, encoding: 'utf8', timeout: 300000, env: {...process.env, PYTHONIOENCODING: 'utf-8'}});
  const duoi = String(kq.stderr || kq.stdout || '').trim().split(/\r?\n/).slice(-2).join(' | ').slice(-240);
  let giay = '';
  try { const p = JSON.parse(fs.readFileSync(path.join(thu, 'props.json'), 'utf8')); giay = p.tongGiay || p.tong_giay || (p.durationInFrames ? (p.durationInFrames / 30).toFixed(1) : ''); } catch (e) { /* không có props */ }
  return {ma: kq.status, duoi, giay};
}

const ctx = taoNguCanh();
console.log('NGHIỆM THU BP2 v102.2 trên mã: ' + GOC + (typeof ctx.locCuaCungBP2_ === 'function' ? ' (MỚI)' : ' (CŨ)'));
let datBP2 = 0, datCB = 0;
for (const ca of caThu()) {
  const kq = chayBP2(ctx, ca);
  const dat = !kq.chan.length;
  if (dat) datBP2++;
  console.log('\n[' + ca.mang + '] ' + ca.r.id + ' -> BP2 ' + (dat ? 'ĐẬU' : 'RỚT') + ' (AI ' + kq.phan_tram + '%)');
  if (kq.chan.length) console.log('   lý do rớt: ' + kq.chan.join(' || '));
  if (kq.mem && kq.mem.length) console.log('   cảnh báo mềm (không loại): ' + [...new Set(kq.mem)].slice(0, 8).join(', '));
  if (kq.tuVa && kq.tuVa.length) console.log('   tự vá: ' + kq.tuVa.join(' ; '));
  if (ca.kb.hinh_khong_gian) console.log('   các bước camera KG sau BP2: ' + kq.vaKG);
  if (kq.kb.hinh_phang_chuan) console.log('   phep_dung[0] sau BP2: ' + JSON.stringify(kq.kb.hinh_phang_chuan.phep_dung[0]).slice(0, 120));
  if (dat && !KHONG_CHUANBI && GOC === REPO) {
    const cb = chayChuanBi(kq.kb, ca.r.id);
    if (cb.ma === 0) datCB++;
    console.log('   chuanbi.py --gia-lap: ' + (cb.ma === 0 ? 'ĐẠT (mã 0' + (cb.giay ? ', ' + cb.giay + ' s' : '') + ')' : 'LỖI mã ' + cb.ma + ' — ' + cb.duoi));
  }
}
console.log('\nTỔNG: BP2 ' + datBP2 + '/4 ĐẬU' + (GOC === REPO && !KHONG_CHUANBI ? ' | chuanbi.py --gia-lap ' + datCB + '/' + datBP2 + ' ĐẠT' : ''));
