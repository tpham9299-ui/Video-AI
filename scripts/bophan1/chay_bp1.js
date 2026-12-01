// BỘ PHẬN 1 TRÊN GITHUB: giải + kiểm chứng + viết kịch bản cho MỘT đề, dùng lại NGUYÊN mã Apps Script (BoPhan1.gs,
// PromptKichBan.gs, KiemTraHinh.gs, NangCao.gs, SanPham.gs) chạy trong Node với các dịch vụ Apps Script giả lập.
// Không còn giới hạn 6 phút / 90 phút mỗi ngày của Apps Script.
//
// Vào (biến môi trường):
//   BP1_DE       JSON {hang:{...dòng HANG_DOI}, cau_hinh:{...}, series, hook, goi_y}   (Apps Script gửi)
//   GEMINI_KEYS  các key Gemini, mỗi dòng một key (hoặc cách nhau bằng dấu phẩy); thiếu thì dùng GEMINI_API_KEY
//   BP1_ANH      (tùy chọn) đường dẫn ảnh đề đã tải từ Drive
//   BP1_GIA_LAP  =1: không gọi Gemini thật (chạy thử)
// Ra: tệp ket_qua_bp1.json {id, ok, hang:{các cột đã đổi}, kich_ban, nhat_ky:[...], zalo:[...], series_ghi, loi}
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const os = require('os');
const {execFileSync, spawnSync} = require('child_process');
// v102.8: TRẦN THỜI GIAN TỔNG (mặc định 14 phút < timeout-minutes 20 của job) + log có mốc giờ / giây đã chạy cho từng chặng
const {taoHanChot, docGiayGoi} = require('./han_chot.cjs');
const HC = taoHanChot();
const GIAY_GOI = docGiayGoi();
const _logGoc = console.log.bind(console);
const _loiGoc = console.error.bind(console);
console.log = (...a) => _logGoc(HC.tg(), ...a);
console.error = (...a) => _loiGoc(HC.tg(), ...a);
// Hết trần tổng -> ném đúng mã 'HET_GIO' mà mã .gs đã coi là "không phải lỗi của đề" (rethrow ở mọi tầng, giữ bản nháp)
function hetGio(lyDo) {
  HC.danhDauHet(lyDo);
  console.log('⛔ HET_HAN_CHOT: ' + lyDo + ' | ' + HC.moTa());
  const e = new Error('HET_GIO');
  e.hanChot = true;
  return e;
}
// Trình Python dùng được (dò MỘT lần, có timeout) -> không còn thử lại 'python' sau khi 'python3' đã chạy quá giờ
const DS_PY = ['python3', 'python'].filter((py) => {
  try { return spawnSync(py, ['--version'], {timeout: 5000, stdio: 'ignore'}).status === 0; } catch (e) { return false; }
}).slice(0, 1);
if (!DS_PY.length) DS_PY.push('python3');
// Mọi tiến trình con Python: timeout = min(mong muốn, thời gian còn lại - lề), hết giờ -> SIGKILL (không để treo / mồ côi)
function chayPython(py, tepDay, args, input, muonMs, extraEnv) {
  const tep = path.basename(tepDay);
  if (!HC.du(5000)) throw hetGio('không đủ thời gian chạy ' + tep);
  const t0 = Date.now();
  const tmo = HC.timeout(muonMs, 2000);
  try {
    const ra = execFileSync(py, [tepDay, ...args],
      {input, timeout: tmo, killSignal: 'SIGKILL', maxBuffer: 64 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'], env: {...process.env, ...(extraEnv || {})}});
    console.log(`PY_XONG: ${tep} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    return ra;
  } catch (e) {
    const quaGio = e && (e.code === 'ETIMEDOUT' || e.signal === 'SIGKILL');
    console.log(`PY_${quaGio ? 'QUA_GIO' : 'LOI'}: ${tep} ${((Date.now() - t0) / 1000).toFixed(1)}s (timeout ${(tmo / 1000).toFixed(0)}s, mã ${String(e && (e.status ?? e.signal ?? e.code))})`);
    if (quaGio && !HC.du(5000)) throw hetGio('tiến trình con ' + tep + ' chạy tới trần thời gian tổng');
    throw e;
  }
}

const GOC = path.resolve(__dirname, '..', '..');
const RA = process.env.BP1_RA || path.join(GOC, 'ket_qua_bp1.json');
// chạy tay không kèm đề (Actions > Run workflow): giải một đề mẫu để kiểm tra key Gemini
const DE_MAU = {hang: {id: 'THU-' + Date.now().toString(36), trang_thai: 'MOI', lop: '12', mon: 'THUC_TE', chu_de: 'Bể nước ít vật liệu', so_lan_loi: 0,
  de_bai: 'Xây một bể nước hình hộp chữ nhật không nắp, đáy là hình vuông, thể tích 32 m³. Tìm diện tích xây (đáy + 4 mặt bên) nhỏ nhất (m²).'}, cau_hinh: {}};
const de = process.env.BP1_DE ? JSON.parse(process.env.BP1_DE) : process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : DE_MAU;
const keys = [...new Set([process.env.GEMINI_KEYS, process.env.GEMINI_API_KEY].filter(Boolean).join(',').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean))];
const GIA_LAP = process.env.BP1_GIA_LAP === '1';
const out = {id: de.hang && de.hang.id, ok: false, hang: {}, kich_ban: null, nhat_ky: [], zalo: [], series_ghi: null, loi: ''};

// thiếu key: báo ngay để Apps Script tự làm đề này tại chỗ (không tính là lỗi của đề)
// KEY HẾT HẠN MỨC NGÀY đã biết từ các lần chạy trước (Apps Script nhớ, theo ngày giờ Thái Bình Dương): bỏ qua ngay, khỏi dò lại
const TEP_HET_NGAY = path.join(os.tmpdir(), 'gemini_key_het_ngay.txt');
const maKeyBp1 = (k) => k.slice(0, 6) + '_' + k.slice(-4);
try {
  const biet = new Set((de.het_ngay || []).map(String));
  const dong = [];
  for (const k of keys) for (const x of biet) { const [md, ma] = x.split('|'); if (ma === maKeyBp1(k)) dong.push(md + '|' + k); }
  if (dong.length) { fs.writeFileSync(TEP_HET_NGAY, dong.join('\n') + '\n'); console.log(`Đã biết ${dong.length} cặp model-key hết hạn mức hôm nay, bỏ qua ngay`); }
} catch (e) { /* bỏ */ }
if (!GIA_LAP && !keys.length) {
  out.loi = 'THIEU_GEMINI_API_KEY';
  out.hang = null;
  fs.writeFileSync(RA, JSON.stringify(out));
  console.error('Chưa có key Gemini: thêm Secret GEMINI_KEYS (mỗi dòng một key) trong GitHub > Settings > Secrets and variables > Actions');
  process.exit(1);
}

/* ---------------- sheet giả: HANG_DOI (một dòng), CAU_HINH, các sheet khác rỗng ---------------- */
function taoSheet(ten, data) {
  const sh = {
    data,
    getLastRow: () => data.length, getMaxRows: () => Math.max(1, data.length), getMaxColumns: () => 60, insertColumnsAfter() {},
    appendRow: (r) => data.push(r.slice()),
    getDataRange: () => ({getValues: () => data.map((r) => r.slice())}),
    getRange: (r, c, nr = 1, nc = 1) => {
      const api = {
        setValue: (v) => { while (data.length < r) data.push([]); data[r - 1][c - 1] = v; return api; },
        setValues: (vs) => { vs.forEach((row, i) => row.forEach((v, j) => { while (data.length < r + i) data.push([]); data[r + i - 1][c + j - 1] = v; })); return api; },
        getValues: () => Array.from({length: nr}, (_, i) => Array.from({length: nc}, (_, j) => ((data[r + i - 1] || [])[c + j - 1] ?? ''))),
        getValue: () => (data[r - 1] || [])[c - 1] ?? '',
      };
      return new Proxy(api, {get: (t, k) => t[k] || (() => api)});
    },
    deleteRow: (r) => data.splice(r - 1, 1), deleteRows: (r, n) => data.splice(r - 1, n), getName: () => ten,
  };
  return new Proxy(sh, {get: (t, k) => (k in t ? t[k] : () => sh)});
}
const props = {};
const cache = {};
const tep = {}; // tệp Drive giả trong thư mục kịch bản
const thuMuc = {
  getId: () => 'F',
  getFilesByName: (n) => { let da = false; return {hasNext: () => n in tep && !da, next: () => { da = true; return {setContent: (c) => { tep[n] = c; }, getBlob: () => ({getDataAsString: () => tep[n]}), setTrashed: () => { delete tep[n]; }, getId: () => n}; }}; },
  createFile: (n, c) => { tep[n] = c; return {getId: () => n}; },
  getParents: () => ({next: () => thuMuc, hasNext: () => true}),
  getFoldersByName: () => ({hasNext: () => false}), createFolder: () => thuMuc,
};

/* ---------------- gọi Gemini: tiến trình phụ gọi song song, đồng bộ với mã .gs ---------------- */
let vongKey = 0;
function goiTho(model, bodies, tungModel = false, cheDo = 'nang') {
  if (GIA_LAP) return bodies.map(giaLapGemini);
  // v102.8: trước MỖI lượt gọi Gemini kiểm trần tổng; không đủ ~15 s -> dừng chủ động (không chờ GitHub giết ở 20m0s)
  if (!HC.du(15000)) throw hetGio(`không đủ thời gian gọi Gemini ${model || '(tự chọn)'} [${cheDo}]`);
  const t = path.join(os.tmpdir(), `bp1_${process.pid}_${Date.now()}.json`);
  // Danh sách model linh hoạt: tự động đổi model ngay trong tiến trình gọi khi gặp lỗi (404, 400, 429 hết ngày, 500, 503, mạng)
  const ch = de.cau_hinh || {};
  const dsCauHinh = typeof ctx.danhSachModel_ === 'function' ? ctx.danhSachModel_() : [];
  // v98.2: không nối model cố định - goi_gemini.js tự ghép danh sách sống (ListModels) + dự phòng sạch
  const models = [...new Set([model, ...dsCauHinh].map((x) => String(x || '').trim()).filter(Boolean))];
  const hedgeGiay = String(ch.GOI_DU_PHONG_SONG_SONG).toUpperCase() === 'TAT' ? 0 : Number(ch.GIAY_GOI_DU_PHONG) || 0;
  // hanChotMs: goi_gemini.js tự dừng mọi fetch / lượt chờ trước mốc này; gioiHanGiay: trần MỘT lời gọi HTTP
  fs.writeFileSync(t, JSON.stringify({model, models, bodies, keys, batDauKey: vongKey, hedgeGiay, tungModel, cheDo,
    gioiHanGiay: GIAY_GOI, hanChotMs: HC.hanMs - 4000}), {mode: 0o600});
  const keyDau = vongKey;
  vongKey = (vongKey + bodies.length) % Math.max(1, keys.length);
  const t0 = Date.now();
  HC.ghiGoi(model || '(tự chọn)');
  console.log(`GEMINI_GOI: model=${model || '(tự chọn)'} chế độ=${cheDo} key bắt đầu #${keyDau + 1}/${keys.length} | ${bodies.length} yêu cầu | chặng: ${HC.chang || '(chưa rõ)'}`);
  try {
    const kq = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, 'goi_gemini.js'), t],
      {maxBuffer: 64 * 1024 * 1024, timeout: HC.timeout(330000, 1000), killSignal: 'SIGKILL'}).toString());
    const cuoi = kq.find((x) => !x.ok) || kq[kq.length - 1] || {};
    HC.ghiGoi(cuoi.model || model, cuoi.ok ? 'HTTP ' + cuoi.code : 'HTTP ' + cuoi.code + ' ' + String(cuoi.raw || '').replace(/\s+/g, ' ').slice(0, 80));
    console.log(`GEMINI_XONG: ${((Date.now() - t0) / 1000).toFixed(1)}s -> ` + kq.map((x) => (x.ok ? 'OK ' : 'HTTP ' + x.code + ' ') + (x.model || '')).join(', '));
    if (kq.some((x) => x && x.raw === 'HET_GIO_TONG')) throw hetGio('goi_gemini.js dừng ở trần thời gian tổng');
    return kq;
  } catch (e) {
    if (e && e.hanChot) throw e;
    const quaGio = e && (e.code === 'ETIMEDOUT' || e.signal === 'SIGKILL');
    console.log(`GEMINI_LOI_TIEN_TRINH: ${((Date.now() - t0) / 1000).toFixed(1)}s ${quaGio ? '(quá giờ, đã SIGKILL)' : ''} ${String(e && e.message).slice(0, 160)}`);
    if (quaGio && !HC.du(15000)) throw hetGio('tiến trình gọi Gemini chạy tới trần thời gian tổng');
    HC.ghiGoi(model, 'LOI_TIEN_TRINH');
    return bodies.map(() => ({ok: false, code: 0, raw: 'LOI_TIEN_TRINH: ' + String(e.message).slice(0, 200)}));
  } finally {
    try { fs.unlinkSync(t); } catch (e) {}
  }
}

/* ---------------- dịch vụ Apps Script giả lập ---------------- */
const ngu = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, ms));
function kiemSanKhauPython(kb, options) {
  for (const py of DS_PY) {
    try {
      const ra = chayPython(py, path.join(GOC, 'scripts', 'tu_sinh_svg.py'), ['-', '--chi-kiem', ...options], JSON.stringify(kb), 30000, {PYTHONIOENCODING: 'utf-8'});
      return JSON.parse(ra.toString('utf8'));
    } catch (e) {
      if (e && e.hanChot) throw e;
      if (e.code !== 'ENOENT' && e.status !== 2) console.error('Kiểm sân khấu Python:', String(e.stderr || e.message).slice(-600));
      if (e && e.status === 2 && e.stdout) { try { return JSON.parse(e.stdout.toString('utf8')); } catch (e2) { return null; } }
    }
  }
  return null;
}


// Bộ giải Python dừng bất thường (crash / hết giờ / JSON hỏng) -> lỗi cứng rõ ràng để BP2 không cho bài lọt sang BP3.
function loiBoGiaiPython(ma, e) {
  const duoi = String((e && (e.stderr || e.message)) || '').trim().split(/\r?\n/).slice(-2).join(' | ').slice(-240);
  return {dat: false, canh_bao: [], loi: [{ma, chi_tiet: 'bộ giải Python dừng bất thường (mã ' + String(e && (e.status ?? e.signal ?? e.code)) + '): ' + duoi,
    goi_y: 'Viết lại đặc tả hình đúng định dạng: mọi đường 2 điểm, mặt >= 3 điểm, góc 3 điểm, điểm phải dựng trước khi dùng.'}]};
}

const ctx = {
  console, JSON, Math, Date, Buffer,
  SpreadsheetApp: {
    getActiveSpreadsheet: () => ({getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = taoSheet(n, []))}),
    flush() {},
  },
  PropertiesService: {getScriptProperties: () => ({getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; }, getProperties: () => ({...props})})},
  CacheService: {getScriptCache: () => ({get: (k) => cache[k] || null, put: (k, v) => { cache[k] = String(v); }, remove: (k) => { delete cache[k]; }})},
  LockService: {getScriptLock: () => ({tryLock: () => true, waitLock() {}, releaseLock() {}})},
  Utilities: {
    sleep: ngu,
    formatDate: (d, tz, f) => {
      const x = new Date(new Date(d).getTime() + 7 * 3600e3);
      if (f === 'd/M') return `${x.getUTCDate()}/${x.getUTCMonth()+1}`;
      const P = (n) => String(n).padStart(2, '0');
      const m = {yyyy: x.getUTCFullYear(), yy: String(x.getUTCFullYear()).slice(2), MM: P(x.getUTCMonth() + 1), dd: P(x.getUTCDate()), HH: P(x.getUTCHours()), mm: P(x.getUTCMinutes()), ss: P(x.getUTCSeconds())};
      return f.replace(/yyyy|yy|MM|dd|HH|mm|ss/g, (k) => m[k]);
    },
    base64Encode: (b) => Buffer.from(b).toString('base64'),
    base64Decode: (s) => Array.from(Buffer.from(s, 'base64')),
    getUuid: () => require('crypto').randomUUID(),
    computeDigest: (_a, s) => Array.from(require('crypto').createHash('md5').update(String(s)).digest()).map((x) => (x > 127 ? x - 256 : x)),
    DigestAlgorithm: {MD5: 'MD5'},
  },
  Logger: {log: (s) => console.log(String(s))},
  MimeType: {PLAIN_TEXT: 'text/plain', JSON: 'application/json'},
  DriveApp: {getFolderById: () => thuMuc, getFileById: () => { throw new Error('KHONG_CO_DRIVE_TREN_GITHUB'); }},
  UrlFetchApp: {fetch: () => { throw new Error('KHONG_GOI_MANG_TU_MA_GS_TREN_GITHUB'); }},
  ScriptApp: {getProjectTriggers: () => [], newTrigger: () => new Proxy({}, {get: () => () => ({})}), deleteTrigger() {}},
  // kho key (thay tệp KhoKey.gs của Apps Script)
  khoDanhSachKey_: () => (GIA_LAP ? ['gia_lap'] : keys),
  khoGoi_: (_nhom, model, body, opts) => goiTho(model, [body], !!opts?.tungModel, opts?.cheDo)[0],
  khoGoiSong_: (_nhom, model, bodies) => goiTho(model, bodies),
  // v94: kiểm chứng hình phẳng chuẩn bằng tọa độ số thật (scripts/giai_hinh_phang.py --chi-kiem) ngay trong vòng duyệt BP2
  // -> lỗi HP_* kèm gợi ý quay lại cho AI sửa ở lượt retry. Không có Python -> null (BP3 vẫn chặn cứng).
  // v97: bộ giải hình không gian (KG_*) chạy thật bằng Python trên máy GitHub (Apps Script thật không có -> chuanbi.py chặn lại)
  kiemKhongGianMay_: (kb) => {
    for (const py of DS_PY) {
      try {
        const ra = chayPython(py, path.join(GOC, 'scripts', 'giai_hinh_khong_gian.py'), ['-', '--chi-kiem'], JSON.stringify(kb), 60000, {PYTHONIOENCODING: 'utf-8'});
        return JSON.parse(ra.toString('utf8'));
      } catch (e) {
        if (e && e.hanChot) throw e;
        if (e && e.status === 2 && e.stdout) { try { return JSON.parse(e.stdout.toString('utf8')); } catch (e2) { return loiBoGiaiPython('KG_DUNG_LOI', e); } }
        if (e && e.status === 3) return null;
        if (e && e.code !== 'ENOENT') return loiBoGiaiPython('KG_DUNG_LOI', e);
      }
    }
    return null;
  },
  // v99.1: hộp cát sân khấu tự sinh (scripts/tu_sinh_svg.py --chi-kiem): {ok, loi, so_lop}; không có Python -> null
  kiemTuSinhMay_: kb => kiemSanKhauPython(kb, []),
  kiemSanKhau2DMay_: kb => kiemSanKhauPython(kb, ['--kiem-2d']),
  // Lớp 3: bộ dựng hình Tầng 2 dự phòng tất định (scripts/du_phong_t2.py, 0 tốn API) -> {ok, tu_sinh, so_lop, manh, tu_cuu_t2: true}
  duPhongT2May_: (kb) => {
    for (const py of DS_PY) {
      try {
        const ra = chayPython(py, path.join(GOC, 'scripts', 'du_phong_t2.py'), ['-'], JSON.stringify(kb), 30000, {PYTHONIOENCODING: 'utf-8'});
        return JSON.parse(ra.toString('utf8'));
      } catch (e) {
        if (e && e.hanChot) throw e;
        if (e.code !== 'ENOENT') console.error('Dự phòng Tầng 2 Python:', String(e.stderr || e.message).slice(-400));
      }
    }
    return null;
  },
  // Pha 2B (Script-First): đạo diễn hình ảnh & đóng gói dữ liệu bằng Python (scripts/dao_dien_2b.py + xac_suat_dong.py + du_phong_t2.py)
  daoDien2BMay_: (kb2a, r, c1, c2) => {
    const deInfo = {
      id: r && r.id, lop: r && r.lop, mon: r && r.mon, chu_de: r && r.chu_de,
      de_bai: r && r.de_bai, dap_an: r && r.dap_an, dap_an_hien: r && r.dap_an_hien,
      chi_dao: r && r.chi_dao, cach_1: c1 || null, cach_2: c2 || null,
    };
    for (const py of DS_PY) {
      try {
        const ra = chayPython(py, path.join(GOC, 'scripts', 'dao_dien_2b.py'), ['-'], JSON.stringify({kb_2a: kb2a, de_info: deInfo}), 40000, {PYTHONIOENCODING: 'utf-8'});
        return JSON.parse(ra.toString('utf8'));
      } catch (e) {
        if (e && e.hanChot) throw e;
        if (e.code !== 'ENOENT') console.error('Đạo diễn Pha 2B Python:', String(e.stderr || e.message).slice(-400));
      }
    }
    return null;
  },
  kiemHinhPhangMay_: (kb) => {
    for (const py of DS_PY) {
      try {
        const ra = chayPython(py, path.join(GOC, 'scripts', 'giai_hinh_phang.py'), ['-', '--chi-kiem'], JSON.stringify(kb), 60000);
        return JSON.parse(ra.toString('utf8'));
      } catch (e) {
        if (e && e.hanChot) throw e;
        if (e && e.status === 2 && e.stdout) { try { return JSON.parse(e.stdout.toString('utf8')); } catch (e2) { return loiBoGiaiPython('HP_DUNG_LOI', e); } }
        if (e && e.status === 3) return null;
        if (e && e.code !== 'ENOENT') return loiBoGiaiPython('HP_DUNG_LOI', e);
      }
    }
    return null;
  },
};

const sheets = {};
try {
  ctx.TEN_THUONG_HIEU_ = require(path.join(GOC, 'phong_cach.json')).thuongHieu.ten || 'Story Math';
} catch (_e) {
  ctx.TEN_THUONG_HIEU_ = 'Story Math';
}
vm.createContext(ctx);
for (const f of ['BoPhan1.gs', 'PromptKichBan.gs', 'KiemTraHinh.gs', 'NangCao.gs', 'SanPham.gs', 'HinhHoc.gs', 'SanKhau.gs']) {
  const p = path.join(GOC, f);
  if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, {filename: f});
}
// v98.2: lấy danh sách model sống MỘT lần cho cả job (cache tệp theo key/ngày) rồi nạp sẵn cho danhSachModel_() của mã .gs
// (mã .gs trên GitHub không gọi mạng được). Lỗi -> đánh dấu để .gs dùng danh sách dự phòng sạch.
if (!GIA_LAP && keys.length) {
  try {
    const ds = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, 'model_gemini.cjs'), '--ds'],
      {env: {...process.env, GEMINI_KEYS: keys.join(',')}, timeout: HC.timeout(40000, 5000), killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'inherit']}).toString() || '[]');
    if (Array.isArray(ds) && ds.length) { cache.DS_MODEL_SONG = JSON.stringify(ds); console.log('MODEL_SONG: ' + ds.slice(0, 8).join(', ')); }
    else cache.DS_MODEL_SONG_LOI = '1';
  } catch (e) { cache.DS_MODEL_SONG_LOI = '1'; }
}
const COT = vm.runInContext('COT', ctx);
const hang = de.hang || {};
sheets[vm.runInContext('TEN_HANG_DOI', ctx)] = taoSheet('HANG_DOI', [COT.slice(), COT.map((k) => (hang[k] === undefined || hang[k] === null ? '' : hang[k]))]);
sheets[vm.runInContext('TEN_CAU_HINH', ctx)] = taoSheet('CAU_HINH', [['khoa', 'gia_tri'], ...Object.entries(de.cau_hinh || {}).map(([k, v]) => [k, v])]);
Object.assign(props, de.thong_ke || {}); // TB_*_MS... (ước lượng thời gian) nếu có
// v99.2b: danh sách model đã bị chặn vì 403 (Apps Script MODEL_CHAN_403) -> .gs (props) + goi_gemini.js (tệp tạm) bỏ qua ngay
const TEP_MODEL_CHAN = path.join(os.tmpdir(), 'gemini_model_chan_403.json');
const docChanTep = () => { try { return JSON.parse(fs.readFileSync(TEP_MODEL_CHAN, 'utf8')) || {}; } catch (e) { return {}; } };
if (de.model_chan && typeof de.model_chan === 'object') {
  const gop = {...docChanTep(), ...de.model_chan};
  try { fs.writeFileSync(TEP_MODEL_CHAN, JSON.stringify(gop)); } catch (e) { /* bỏ */ }
  props.MODEL_CHAN_403 = JSON.stringify(gop);
  if (Object.keys(gop).length) console.log('MODEL_CHAN_403: bỏ qua ' + Object.keys(gop).join(', '));
}
if (de.nhap && hang.id) tep['nhap_' + hang.id + '.json'] = String(de.nhap); // bản nháp đang sửa dở (vd. sửa theo góp ý /sua)

// Nạp Single Source of Truth Schema BP2 + Hệ thống Tự học 2 tầng (mau_vang/ + bai_hoc_edit.json) khi chạy BP2 trên GitHub/Node
let _schemaBP2 = null;
let _mauVangIdx = null;
let _baiHocEdit = null;
try { _schemaBP2 = JSON.parse(fs.readFileSync(path.join(GOC, 'schema', 'kich_ban_bp2.json'), 'utf8')); } catch (_e) {}
try { _mauVangIdx = JSON.parse(fs.readFileSync(path.join(GOC, 'mau_vang', 'index.json'), 'utf8')); } catch (_e) {}
try { _baiHocEdit = JSON.parse(fs.readFileSync(path.join(GOC, 'bai_hoc_edit.json'), 'utf8')); } catch (_e) {}
ctx.__schemaBP2 = _schemaBP2;
ctx.__tuHoc = {
  bocMauVang: (cm) => {
    try {
      const ds = (_mauVangIdx && Array.isArray(_mauVangIdx.mau) ? _mauVangIdx.mau : []).filter((m) => String(m.chuyen_muc || '').toUpperCase() === cm);
      if (!ds.length) return '';
      const chon = ds[ds.length - 1];
      const nd = JSON.parse(fs.readFileSync(path.join(GOC, 'mau_vang', chon.tep), 'utf8'));
      return 'MẪU VÀNG THAM KHẢO (1 mẫu chuẩn cùng chuyên mục ' + cm + ' — học nhịp & cấu trúc, KHÔNG chép đề):\n' + JSON.stringify(nd).slice(0, 1400) + '\n';
    } catch (_e) { return ''; }
  },
  docBaiHocCoDac: (cm, toiDa = 8) => {
    try {
      const ds = (_baiHocEdit && _baiHocEdit.chuyen_muc && Array.isArray(_baiHocEdit.chuyen_muc[cm]) ? _baiHocEdit.chuyen_muc[cm] : []);
      const hanMs = Date.now() - 14 * 86400000;
      const gioiHan = Math.max(1, Math.min(8, Number(toiDa) || 8));
      const loc = ds.filter((x) => {
        if (!x || !x.luat) return false;
        const ts = Date.parse(String(x.ngay_cap_nhat || ''));
        return !isNaN(ts) && ts >= hanMs;
      }).slice(0, gioiHan);
      if (!loc.length) return '';
      return 'SỔ TAY BÀI HỌC CÔ ĐẶC (' + cm + ', tối đa ' + gioiHan + ' luật còn hạn 14 ngày):\n' + loc.map((x) => '- ' + x.luat).join('\n') + '\n';
    } catch (_e) { return ''; }
  },
};

ctx.__out = out;
ctx.__hc = HC;
ctx.__thuMuc = thuMuc;
ctx.__pre = {series: de.series || null, hook: de.hook || '', goi_y: de.goi_y || '', hoc_edit: de.hoc_edit || '', quy_tac_hoc: de.quy_tac_hoc || '', quy_tac_kd: de.quy_tac_kd || [], phong_cach: de.phong_cach || null, cau_noi: de.cau_noi || []};
ctx.__anh = process.env.BP1_ANH && fs.existsSync(process.env.BP1_ANH) ? {mime: /\.png$/i.test(process.env.BP1_ANH) ? 'image/png' : 'image/jpeg', data: fs.readFileSync(process.env.BP1_ANH).toString('base64')} : null;
vm.runInContext(`
  // v102.8: ngân sách .gs = trần tổng - 60 s (trước đây 22 phút > timeout 20 phút của job -> .gs không bao giờ tự dừng kịp).
  // Giữ > 600000 để các nhánh "trenGitHub" (THOI_GIAN_TOI_DA_MS > 600000) của .gs không đổi; trần cứng do goiTho / chayPython giữ.
  THOI_GIAN_TOI_DA_MS = ${Math.max(600001, HC.tongMs - 60000)};
  KIEM_CHUNG_TOI_DA_MS = 60000;
  _bat_dau_chay_ = ${HC.batDau};
  nhatKy_ = function (muc, nd) { var s = muc + ': ' + String(nd).slice(0, 500); __out.nhat_ky.push([new Date().toISOString(), muc, String(nd).slice(0, 500)]); __hc.datChang(muc + ': ' + String(nd).slice(0, 120)); console.log(s); };
  guiZalo_ = function (t, muc, khoa) { __out.zalo.push({tat_ca: true, noi_dung: String(t), muc: muc || 'thap', khoa: khoa || ''}); };
  baoZaloDe_ = function (r, t, muc) { __out.zalo.push({id: r.id, noi_dung: String(t), muc: muc || 'thap'}); };
  xacDinhSeries_ = function () { return __pre.series; };
  chonKieuHook_ = function () { return __pre.hook; };
  goiYTuSoLieu_ = function () { return __pre.goi_y; };
  hocEditChoPrompt_ = function () { return __pre.hoc_edit; };
  mauVangChoPrompt_ = function (r) { var cm = typeof xacDinhChuyenMucTuHoc_ === 'function' ? xacDinhChuyenMucTuHoc_(r) : 'THUC_TE'; return __tuHoc.bocMauVang(cm); };
  baiHocEditCoDacChoPrompt_ = function (r, toiDa) { var cm = typeof xacDinhChuyenMucTuHoc_ === 'function' ? xacDinhChuyenMucTuHoc_(r) : 'THUC_TE'; return __tuHoc.docBaiHocCoDac(cm, toiDa); };
  quyTacHocChoPrompt_ = function () { return __pre.quy_tac_hoc; };
  quyTacHocChoKiemDuyet_ = function () { return __pre.quy_tac_kd; };
  chonPhongCachVideo_ = function () { return __pre.phong_cach; };
  cauNoiGanDay_ = function () { return __pre.cau_noi; };
  ghiTapCuoiSeries_ = function (se, tieuDe) { __out.series_ghi = {se: se, tieu_de: tieuDe}; };
  anhDeChoGemini_ = function () { return __anh; };
  thuMucKichBan_ = function () { return __thuMuc; };
  // v102.2: kịch bản > 8.000 ký tự đi qua thuMucKhoKichBan_ (DriveApp.getFoldersByName không có trên GitHub) -> DRIVE_KICH_BAN.
  // Ghi vào thư mục giả: out.kich_ban mang nguyên JSON về, Apps Script tự lưu Drive thật khi nhận webhook.
  thuMucKhoKichBan_ = function () { return __thuMuc; };
  dongBoBangDoc = function () {};
`, ctx);

/* ---------------- chạy tách luồng: giải đề (viec=giai: MOI -> DA_GIAI) HOẶC xây kịch bản (viec=kich_ban: DA_GIAI -> CO_KICH_BAN) ---------------- */
const sh = sheets.HANG_DOI;
const truoc = sh.data[1].slice();
const bc = {moi: 0, giai_ok: 0, loai: 0, kich_ban: 0, loi: 0};
const trangThai = () => sh.data[1][COT.indexOf('trang_thai')];
const viec = String(de.viec || process.env.BP1_VIEC || (hang.trang_thai === 'DA_GIAI' ? 'kich_ban' : 'giai')).toLowerCase();
console.log(`Bắt đầu Bộ phận 1 [${viec.toUpperCase()}]: ${out.id} (trạng thái đầu vào: ${trangThai()})`);
const cot = (k) => sh.data[1][COT.indexOf(k)];
if (/^DANG_/.test(String(cot('ghi_chu')))) { sh.data[1][COT.indexOf('so_lan_loi')] = 0; sh.data[1][COT.indexOf('ghi_chu')] = ''; }
let lan = 0, luot = 0;
// v102.8: trần số lượt làm tiếp trong MỘT job (kich_ban mặc định 2 lượt x TRAN_SUA_BP2=1 -> tối đa 2 vòng sửa HH/TT/VD);
// trước đây 4 lượt, mỗi lượt đặt lại `bat` -> vòng tự sửa Hình học có thể kéo quá 20 phút. Lượt mới chỉ bắt đầu khi còn >= BP2_UOC_LUOT_GIAY.
const TRAN_LUOT = Math.max(1, Number(process.env.BP2_TRAN_LUOT) || (viec === 'kich_ban' ? 2 : 4));
const UOC_LUOT_MS = Math.max(30, Number(process.env.BP2_UOC_LUOT_GIAY) || 180) * 1000;
for (;;) {
  try {
    const bat = Date.now();
    HC.datChang(`lượt ${luot + 1}/${TRAN_LUOT} [${viec}]`);
    console.log(`CHANG: bắt đầu lượt ${luot + 1}/${TRAN_LUOT} [${viec}] | còn ${(HC.conLai() / 1000).toFixed(0)}s trước trần tổng`);
    const ttTruoc = trangThai();
    if (viec === 'giai') {
      if (trangThai() === 'MOI') ctx.xuLyGiai_(sh, bc, bat, false);
    } else if (viec === 'kich_ban') {
      if (trangThai() === 'DA_GIAI') ctx.xuLyKichBan_(sh, bc, bat, false);
    } else {
      if (trangThai() === 'MOI') ctx.xuLyGiai_(sh, bc, bat, false);
      if (trangThai() === 'DA_GIAI') ctx.xuLyKichBan_(sh, bc, bat, false);
    }
    const gc = String(cot('ghi_chu') || '');
    const chuaXongViec = (viec === 'giai' && trangThai() === 'MOI') ||
      (viec === 'kich_ban' && trangThai() === 'DA_GIAI') ||
      (viec !== 'giai' && viec !== 'kich_ban' && (trangThai() === 'MOI' || trangThai() === 'DA_GIAI'));
    const conLam = chuaXongViec && gc && luot + 1 < TRAN_LUOT;
    console.log(`CHANG: xong lượt ${luot + 1} sau ${((Date.now() - bat) / 1000).toFixed(1)}s -> ${trangThai()}${gc ? ' (' + gc.slice(0, 100) + ')' : ''}`);
    if (conLam && !HC.du(UOC_LUOT_MS)) {
      console.log(`Chưa xong [${viec}] nhưng chỉ còn ${(HC.conLai() / 1000).toFixed(0)}s < ${UOC_LUOT_MS / 1000}s cho một lượt -> dừng, giữ bản nháp cho lần giao sau`);
    } else if (conLam) {
      luot++;
      console.log(`Chưa xong [${viec}] (${trangThai()}: ${gc.slice(0, 120)}) -> làm tiếp ngay, lượt ${luot + 1}/${TRAN_LUOT}`);
      if (ttTruoc === trangThai() && !/^Đang sửa kịch bản/.test(gc)) ngu(HC.cho(4000));
      continue;
    }
    out.ok = true;
    out.viec = viec;
    break;
  } catch (e) {
    const m = String(e && e.message);
    // v102.8: chờ quá tải tối đa 20 s/lượt (trước 25-75 s) và chỉ khi còn đủ thời gian cho một lượt
    const choQT = HC.cho(10000 * (lan + 1));
    if (m === 'QUA_TAI' && viec !== 'kich_ban' && lan < 3 && !HC.daHet && choQT > 0 && HC.du(UOC_LUOT_MS)) { lan++; console.log('Gemini quá tải, chờ ' + (choQT / 1000).toFixed(0) + ' giây rồi thử lại'); ngu(choQT); continue; }
    out.loi = m;
    out.viec = viec;
    console.log('LỖI: ' + m + '\n' + String(e && e.stack || '').slice(0, 800));
    break;
  }
}
// các cột đã đổi
COT.forEach((k, i) => {
  const a = truoc[i], b = sh.data[1][i];
  if (k === 'cap_nhat' || String(a ?? '') === String(b ?? '')) return;
  out.hang[k] = (k === 'dap_an' || k === 'dap_an_hien') ? ctx.dapAnVanBan_(b) : b instanceof Date ? b.toISOString() : b;
});
const tenKb = out.id + '.json';
if (tep[tenKb]) { out.kich_ban = tep[tenKb]; delete out.hang.file_kich_ban; }
const nhap = tep['nhap_' + out.id + '.json'];
if (nhap && !out.kich_ban) out.nhap = nhap; // bản nháp (nếu dừng giữa chừng) để Apps Script giữ lại
out.thong_ke = Object.fromEntries(Object.entries(props).filter(([k]) => /^TB_/.test(k)));
try {   // v99.2b: trả danh sách chặn 403 (gộp tệp goi_gemini.js + props của .gs) để Apps Script ghi lại
  let gs = {};
  try { gs = JSON.parse(props.MODEL_CHAN_403 || '{}') || {}; } catch (e) { gs = {}; }
  const bay = Date.now();
  out.model_chan = Object.fromEntries(Object.entries({...gs, ...docChanTep()}).filter(([, h]) => Number(h) > bay));
} catch (e) { /* bỏ */ }
out.bao_cao = bc;
// v102.8: dừng ở trần thời gian tổng (cứng: goiTho/chayPython, hoặc mềm: ngân sách .gs ném HET_GIO) -> KHÔNG bàn giao kịch bản
// có thể bị cắt ngang kiểm duyệt: trả bản nháp + giữ trạng thái đầu vào (Apps Script nhận 'HET_GIO' như "chờ lần chạy sau").
const hetTran = HC.daHet || out.loi === 'HET_GIO';
if (hetTran) {
  if (!HC.daHet) HC.danhDauHet('ngân sách thời gian của mã .gs (THOI_GIAN_TOI_DA_MS) đã cạn');
  const kbXong = tep[tenKb];
  out.ok = false;
  out.loi = 'HET_GIO';
  if (kbXong) { out.nhap = out.nhap || kbXong; out.kich_ban = null; }
  delete out.hang.trang_thai;
  delete out.hang.file_kich_ban;
  const iLoi = COT.indexOf('so_lan_loi');
  if (iLoi >= 0) out.hang.so_lan_loi = truoc[iLoi] === '' ? 0 : truoc[iLoi];   // hết giờ không phải lỗi của đề
  out.hang.ghi_chu = `Chờ lần chạy sau (hết trần ${Math.round(HC.tongMs / 60000)} phút ở: ${HC.chang.slice(0, 90)})`;
  out.han_chot = {chang: HC.chang, model: HC.model, ma_loi: HC.maLoi, ly_do: HC.lyDoHet,
    da_chay_giay: Math.round(HC.daChay() / 1000), tran_giay: Math.round(HC.tongMs / 1000)};
}
try { out.het_ngay = (fs.existsSync(TEP_HET_NGAY) ? fs.readFileSync(TEP_HET_NGAY, 'utf8') : '').split('\n').filter(Boolean).map((x) => { const i = x.indexOf('|'); return x.slice(0, i) + '|' + maKeyBp1(x.slice(i + 1)); }); } catch (e) { /* bỏ */ }
fs.writeFileSync(RA, JSON.stringify(out));
console.log(`Xong: ${out.id} -> ${out.hang.trang_thai || trangThai()} | ${JSON.stringify(bc)} | ${out.loi || 'không lỗi'} | tổng ${(HC.daChay() / 1000).toFixed(1)}s`);
if (hetTran) {
  console.error(`⛔ DỪNG CHỦ ĐỘNG Ở TRẦN THỜI GIAN TỔNG (${Math.round(HC.tongMs / 1000)}s): ${HC.lyDoHet} | ${HC.moTa()}`);
  process.exitCode = 3;   // != 0 để workflow đánh dấu thất bại; bước "Gửi kết quả" (always) vẫn báo về Apps Script
}

/* ---------------- chạy thử (BP1_GIA_LAP=1) ---------------- */
function giaLapGemini(body) {
  const p = ((body.contents[0].parts || []).find((x) => x.text) || {}).text || '';
  const tl = (o) => ({ok: true, code: 200, raw: JSON.stringify({candidates: [{content: {parts: [{text: JSON.stringify(o)}]}}]})});
  if (process.env.BP1_GIA_LAP_VAN_DE && /kiemChung\(\)/.test(p)) return tl({ma: 'function kiemChung(){var n=0,s=0;while(s+n+3<=260){s+=n+3;n++;}return {kieu:"gia_tri",gia_tri:n};}'});
  if (process.env.BP1_GIA_LAP_VAN_DE && /Bài toán thực tế|Giải bài sau|chấm thi/.test(p)) return tl({mo_hinh: 'cấp số cộng u1=3, d=1', cac_buoc: ['n(n+5)/2=260', 'n≈20,44'], gia_tri: 20, don_vi: 'tầng', dap_an_hien: '20 tầng, dư 10 ống', thu_nguoc: 'S20=250≠260', de_co_van_de: '260 ống không xếp vừa khít: 20 tầng dùng 250 ống, 21 tầng cần 273 ống; hiểu là xếp được 20 tầng trọn vẹn, dư 10 ống', y_tuong: 'cấp số cộng'});
  const xs = /xác suất/i.test(p) && !/thực tế/i.test(p);
  if (/kiemChung\(\)/.test(p) && xs) return tl({ma: 'function kiemChung(){var c=0,t=0;for(var i=0;i<8;i++)for(var j=i+1;j<8;j++){t++;if((i<5)==(j<5))c++;}return {kieu:"chinh_xac",tu:c,mau:t};}'});
  if (/kiemChung\(\)/.test(p)) return tl({ma: 'function kiemChung(){var m=1e9;for(var x=0.5;x<=20;x+=0.001){var s=x*x+128/x;if(s<m)m=s;}return {kieu:"gia_tri",gia_tri:m};}'});
  if (/ĐẠO DIỄN HÌNH ẢNH 3D/.test(p)) return tl(JSON.parse(fs.readFileSync(path.join(GOC, 'mau/kich_ban_thuc_te.json'), 'utf8')));
  if (/ĐẠO DIỄN HÌNH ẢNH/.test(p)) return tl(JSON.parse(fs.readFileSync(path.join(GOC, 'mau/kich_ban_mau.json'), 'utf8')));
  if (xs && process.env.BP1_GIA_LAP_LECH) {
    // chạy thử trọng tài: hai cách đầu SAI khác nhau, giải lại (suy nghĩ kỹ) mới đúng
    if (/chấm thi rất cẩn thận/.test(p)) return tl({cac_buoc: ['x'], tu: 13, mau: 28});
    if (/SUY LUẬN/.test(p)) return tl({cac_buoc: ['x'], tu: 1, mau: 2, y_tuong: 'sai'});
    return tl({cac_buoc: ['x'], tu: 3, mau: 7});
  }
  if (xs) return tl({cac_buoc: ['x'], tu: 13, mau: 28, y_tuong: 'cùng giới = 2 nam hoặc 2 nữ'});
  if (/Bài toán thực tế/.test(p)) return tl({mo_hinh: 'đáy x, cao h', cac_buoc: ['S=x^2+128/x'], gia_tri: 48, don_vi: 'm²', dap_an_hien: 'x = 4 m; S = 48 m²', y_tuong: 'khử h'});
  return tl({});
}
