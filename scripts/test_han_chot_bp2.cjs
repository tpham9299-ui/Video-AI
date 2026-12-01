// v102.8 — TRẦN THỜI GIAN TỔNG BP2 (job kich_ban từng bị GitHub ép Cancelled ở 20m0s) — kiểm thử offline, 0 API thật:
//  1. han_chot.cjs: đọc trần (mặc định 14 phút, kẹp <= 19), mỗi lượt chờ retry <= 20 s, timeout tiến trình con <= thời gian còn lại
//  2. goi_gemini.js + máy chủ Gemini giả: 429 theo phút (retryDelay 30 s) / máy chủ treo -> trả về trước mốc dừng tổng
//  3. chay_bp1.js + máy chủ treo + BP2_HAN_CHOT_GIAY nhỏ -> dừng chủ động, log rõ chặng/model/mã lỗi, thoát mã 3, ket_qua có han_chot
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const assert = require('assert');
const {spawn} = require('child_process');

const GOC = path.join(__dirname, '..');
const HAN = require('./bophan1/han_chot.cjs');
let dat = 0, hong = 0;
async function t(ten, fn) {
  try { await fn(); dat++; console.log('  ✓ ' + ten); } catch (e) { hong++; console.log('  ✗ ' + ten + ' — ' + String(e && e.message || e).split('\n')[0]); }
}

// Máy chủ Gemini giả: che_do = 'phut' (429 retryDelay 30s) | 'treo' (không trả lời generateContent)
function mayChu(cheDo) {
  const treo = [];
  const sv = http.createServer((req, res) => {
    if (req.method === 'GET' && /\/v1beta\/models/.test(req.url)) {
      res.writeHead(200, {'Content-Type': 'application/json'});
      res.end(JSON.stringify({models: [{name: 'models/gemini-9.9-flash', supportedGenerationMethods: ['generateContent']}]}));
      return;
    }
    req.resume();
    if (cheDo === 'phut') {
      res.writeHead(429, {'Content-Type': 'application/json'});
      res.end(JSON.stringify({error: {code: 429, message: 'Resource exhausted per minute', details: [{retryDelay: '30s'}]}}).replace('"retryDelay":"30s"', '"retryDelay": "30s"'));
      return;
    }
    treo.push(res);   // 'treo': giữ socket mở, không bao giờ trả lời
  });
  return new Promise((ok) => sv.listen(0, '127.0.0.1', () => ok({
    goc: `http://127.0.0.1:${sv.address().port}`,
    dong: () => { treo.forEach((r) => { try { r.destroy(); } catch (e) { /* bỏ */ } }); sv.closeAllConnections?.(); sv.close(); },
  })));
}

function chay(args, env, tranMs) {
  return new Promise((ok) => {
    const t0 = Date.now();
    const p = spawn(process.execPath, args, {env: {...process.env, ...env}, cwd: GOC});
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    const giet = setTimeout(() => p.kill('SIGKILL'), tranMs);
    p.on('close', (code) => { clearTimeout(giet); ok({code, out, err, ms: Date.now() - t0}); });
  });
}

function tepCauHinh(o) {
  const tep = path.join(os.tmpdir(), `test_han_chot_${process.pid}_${Math.random().toString(36).slice(2)}.json`);
  fs.writeFileSync(tep, JSON.stringify(o));
  return tep;
}

(async () => {
  console.log('1. han_chot.cjs');
  await t('trần mặc định 14 phút, kẹp 1..19 phút, BP2_HAN_CHOT_GIAY ưu tiên (test)', () => {
    assert.strictEqual(HAN.docTongMs({}), 14 * 60000);
    assert.strictEqual(HAN.docTongMs({BP2_HAN_CHOT_PHUT: '25'}), 19 * 60000);
    assert.strictEqual(HAN.docTongMs({BP2_HAN_CHOT_PHUT: '10'}), 10 * 60000);
    assert.strictEqual(HAN.docTongMs({BP2_HAN_CHOT_GIAY: '7', BP2_HAN_CHOT_PHUT: '10'}), 7000);
    assert.ok(HAN.docTongMs({}) < 20 * 60000 - 3 * 60000, 'phải chừa >= 3 phút trước timeout-minutes 20 cho bước báo kết quả');
  });
  await t('mỗi lượt chờ retry <= 20 s, không vượt thời gian còn lại, không âm', () => {
    assert.strictEqual(HAN.choAnToan(121000), HAN.TRAN_NGU_MS);
    assert.ok(HAN.TRAN_NGU_MS <= 20000);
    assert.strictEqual(HAN.choAnToan(31000, 6000), 4000);
    assert.strictEqual(HAN.choAnToan(31000, 1000), 0);
    assert.strictEqual(HAN.choAnToan(5000, 60000), 5000);
    for (const ms of [0, 1, 6000, 15000, 25000, 75000, 300000, 1e9]) assert.ok(HAN.choAnToan(ms) <= 20000, String(ms));
  });
  await t('timeout tiến trình con = min(mong muốn, còn lại - lề); mô tả nêu chặng / model / mã lỗi', () => {
    const hc = HAN.taoHanChot({tongMs: 10000, batDau: Date.now()});
    assert.ok(hc.timeout(330000, 1000) <= 9000 && hc.timeout(330000, 1000) > 8000);
    assert.strictEqual(hc.timeout(5000), 5000);
    assert.ok(hc.du(5000) && !hc.du(11000));
    hc.datChang('KICH_BAN_SUA: HH261201 sửa ngay lần 1');
    hc.ghiGoi('gemini-9.9-pro', 'HTTP 503');
    const s = hc.moTa();
    assert.ok(/KICH_BAN_SUA/.test(s) && /gemini-9\.9-pro/.test(s) && /HTTP 503/.test(s), s);
    const het = HAN.taoHanChot({tongMs: 1000, batDau: Date.now() - 5000});
    assert.strictEqual(het.timeout(60000), 0);
    assert.strictEqual(het.cho(15000), 0);
  });
  await t('GEMINI_TIMEOUT_GIAY mặc định 150 s, kẹp 5..300', () => {
    assert.strictEqual(HAN.docGiayGoi({}), 150);
    assert.strictEqual(HAN.docGiayGoi({GEMINI_TIMEOUT_GIAY: '1000'}), 300);
    assert.strictEqual(HAN.docGiayGoi({GEMINI_TIMEOUT_GIAY: '60'}), 60);
  });

  console.log('2. goi_gemini.js (máy chủ giả, không gọi Google)');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'han_chot_'));
  const envSach = {TMPDIR: tmp, TEMP: tmp, TMP: tmp};
  await t('429 theo phút (retryDelay 30 s) + mốc dừng 6 s -> chờ <= phần còn lại, trả về trước mốc + 2,5 s (trước đây chờ 31 s)', async () => {
    const sv = await mayChu('phut');
    try {
      const tep = tepCauHinh({model: 'gemini-9.9-flash', models: [], tungModel: true, bodies: [{contents: [{parts: [{text: 'x'}]}]}],
        keys: ['k_test_1_aaaa', 'k_test_2_bbbb'], gioiHanGiay: 30, hanChotMs: Date.now() + 6000});
      const r = await chay([path.join(GOC, 'scripts', 'bophan1', 'goi_gemini.js'), tep], {...envSach, GEMINI_GOC: sv.goc}, 40000);
      const kq = JSON.parse(r.out || '[]');
      assert.ok(r.ms < 8500, `chạy ${r.ms} ms`);
      assert.ok(Array.isArray(kq) && kq.length === 1 && !kq[0].ok, r.out.slice(0, 200));
      const cho = [...r.err.matchAll(/chờ (\d+) giây/g)].map((m) => Number(m[1]));
      assert.ok(cho.every((x) => x <= 20), 'lượt chờ ' + cho.join(','));
    } finally { sv.dong(); }
  });
  await t('máy chủ treo (không trả lời) + mốc dừng 4 s -> hủy fetch, trả HET_GIO_TONG trước mốc + 2,5 s', async () => {
    const sv = await mayChu('treo');
    try {
      const tep = tepCauHinh({model: 'gemini-9.9-flash', models: [], tungModel: true, bodies: [{contents: [{parts: [{text: 'x'}]}]}, {contents: [{parts: [{text: 'y'}]}]}],
        keys: ['k_test_1_aaaa'], gioiHanGiay: 150, hanChotMs: Date.now() + 4000});
      const r = await chay([path.join(GOC, 'scripts', 'bophan1', 'goi_gemini.js'), tep], {...envSach, GEMINI_GOC: sv.goc}, 40000);
      assert.ok(r.ms < 6500, `chạy ${r.ms} ms`);
      const kq = JSON.parse(r.out || '[]');
      assert.ok(kq.length === 2 && kq.every((x) => x.raw === 'HET_GIO_TONG'), r.out.slice(0, 200));
      assert.ok(/HẾT GIỜ \(timeout\)|HET_GIO_TONG/.test(r.err), r.err.slice(-300));
    } finally { sv.dong(); }
  });
  await t('gioiHanGiay trần MỘT lời gọi: máy chủ treo, không mốc tổng, gioiHanGiay 2 s -> mỗi fetch bị hủy ~2 s', async () => {
    const sv = await mayChu('treo');
    try {
      const tep = tepCauHinh({model: 'gemini-9.9-flash', models: [], tungModel: true, bodies: [{contents: [{parts: [{text: 'x'}]}]}],
        keys: ['k_test_1_aaaa'], gioiHanGiay: 2});
      const r = await chay([path.join(GOC, 'scripts', 'bophan1', 'goi_gemini.js'), tep], {...envSach, GEMINI_GOC: sv.goc}, 40000);
      assert.ok(r.ms < 9000, `chạy ${r.ms} ms`);   // tối đa 2 vòng x 1 key x 2 s + khởi động
      const kq = JSON.parse(r.out || '[]');
      assert.ok(kq.length === 1 && !kq[0].ok);
    } finally { sv.dong(); }
  });

  console.log('3. chay_bp1.js — wall-clock deadline toàn job');
  await t('Gemini treo + BP2_HAN_CHOT_GIAY=20 -> dừng chủ động < 30 s, thoát mã 3, log chặng/model/mã lỗi, ket_qua.loi = HET_GIO', async () => {
    const sv = await mayChu('treo');
    const ra = path.join(tmp, 'ket_qua_bp1.json');
    try {
      const r = await chay([path.join(GOC, 'scripts', 'bophan1', 'chay_bp1.js')], {
        ...envSach, GEMINI_GOC: sv.goc, GEMINI_KEYS: 'k_test_1_aaaa,k_test_2_bbbb', GEMINI_API_KEY: '', BP1_DE: '', BP1_GIA_LAP: '',
        BP1_VIEC: 'giai', BP1_RA: ra, BP2_HAN_CHOT_GIAY: '20', BP2_HAN_CHOT_PHUT: '', GEMINI_TIMEOUT_GIAY: '150',
      }, 90000);
      const log = r.out + r.err;
      assert.strictEqual(r.code, 3, 'mã thoát ' + r.code + '\n' + log.slice(-600));
      assert.ok(r.ms < 30000, `chạy ${r.ms} ms`);
      assert.ok(/HET_HAN_CHOT|DỪNG CHỦ ĐỘNG/.test(log), 'thiếu log dừng chủ động');
      assert.ok(/chặng="[^"]+"/.test(log) && /model=/.test(log) && /mã lỗi cuối=/.test(log), 'log thiếu chặng/model/mã lỗi');
      assert.ok(/\[\d\d:\d\d:\d\dZ \+\d+\.\ds\]/.test(log), 'log thiếu mốc thời gian');
      assert.ok(/GEMINI_GOI: model=/.test(log), 'log thiếu dòng gọi Gemini');
      const kq = JSON.parse(fs.readFileSync(ra, 'utf8'));
      assert.strictEqual(kq.loi, 'HET_GIO');
      assert.strictEqual(kq.ok, false);
      assert.ok(kq.han_chot && kq.han_chot.chang && kq.han_chot.tran_giay === 20, JSON.stringify(kq.han_chot));
      assert.ok(kq.hang && /hết trần/.test(String(kq.hang.ghi_chu)) && !kq.hang.trang_thai, JSON.stringify(kq.hang));
    } finally { sv.dong(); }
  });

  console.log('4. viet-kich-ban.yml');
  await t('action Node 24 (checkout/setup-node >= v5), node-version 24, báo kết quả cả failure() lẫn cancelled(), trần 14 phút', () => {
    const y = fs.readFileSync(path.join(GOC, '.github', 'workflows', 'viet-kich-ban.yml'), 'utf8');
    const ver = (ten) => Number(((new RegExp('uses:\\s*actions/' + ten + '@v(\\d+)')).exec(y) || [])[1] || 0);
    assert.ok(ver('checkout') >= 5 && ver('setup-node') >= 5, `checkout@v${ver('checkout')} setup-node@v${ver('setup-node')}`);
    assert.ok(!/node-version:\s*20\b/.test(y), 'còn node-version 20');
    assert.ok(/failure\(\)\s*\|\|\s*cancelled\(\)/.test(y), 'bước báo lỗi thiếu failure() || cancelled()');
    const phut = Number((/BP2_HAN_CHOT_PHUT:\s*'?(\d+)/.exec(y) || [])[1]);
    const jobTo = Number((/^ {4}timeout-minutes:\s*(\d+)/m.exec(y) || [])[1]);
    const buocTo = Number((/chay_bp1\.js[\s\S]*?$/m.exec(y) && /timeout-minutes:\s*(\d+)\s*\n\s*run: node scripts\/bophan1\/chay_bp1\.js/.exec(y) || [])[1]);
    assert.ok(phut > 0 && phut + 3 <= jobTo && buocTo > phut && buocTo < jobTo, `trần ${phut} / bước ${buocTo} / job ${jobTo}`);
  });

  try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (e) { /* bỏ */ }
  console.log(`\nKẾT QUẢ: ${dat} đạt, ${hong} hỏng`);
  process.exit(hong ? 1 : 0);
})();
