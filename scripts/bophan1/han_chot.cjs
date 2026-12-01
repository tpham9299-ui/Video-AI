// TRẦN THỜI GIAN TỔNG (wall-clock deadline) cho job GitHub Actions của BP1/BP2 (chay_bp1.js + goi_gemini.js).
// Job `kich_ban` có timeout-minutes: 20 -> mọi việc (gọi Gemini, kiểm hình Python, vòng tự sửa HH/TT/VD) phải dừng CHỦ ĐỘNG
// trước mốc này (mặc định 14 phút) để còn thời gian gửi kết quả về Apps Script thay vì bị GitHub ép Cancelled ở 20m0s.
//   BP2_HAN_CHOT_PHUT  trần tổng (phút, 1..19, mặc định 14)
//   BP2_HAN_CHOT_GIAY  (chỉ dùng cho test) trần tổng tính bằng giây, ưu tiên hơn BP2_HAN_CHOT_PHUT
//   GEMINI_TIMEOUT_GIAY  trần MỘT lời gọi HTTP Gemini (mặc định 150 s; kịch bản model nặng + suy nghĩ cao cần > 60 s)
'use strict';

const TRAN_NGU_MS = 20000;            // mỗi lượt chờ retry (429 theo phút / quá tải) không bao giờ quá 20 s
const PHUT_MAC_DINH = 14;
const GIAY_GOI_MAC_DINH = 150;

function docTongMs(env = process.env) {
  const giay = Number(env.BP2_HAN_CHOT_GIAY);
  if (giay > 0) return Math.round(giay * 1000);
  const phut = Number(env.BP2_HAN_CHOT_PHUT);
  const p = phut > 0 ? Math.min(19, Math.max(1, phut)) : PHUT_MAC_DINH;
  return Math.round(p * 60000);
}

function docGiayGoi(env = process.env) {
  const g = Number(env.GEMINI_TIMEOUT_GIAY);
  return g > 0 ? Math.min(300, Math.max(5, g)) : GIAY_GOI_MAC_DINH;
}

// Chờ retry an toàn: không quá TRAN_NGU_MS, không vượt thời gian còn lại (trừ lề), không âm.
function choAnToan(ms, conLaiMs = Infinity, leMs = 2000) {
  const v = Math.min(Number(ms) || 0, TRAN_NGU_MS, conLaiMs - leMs);
  return Math.max(0, Math.floor(v));
}

function dongHo(batDau, bay = Date.now()) {
  const d = new Date(bay);
  const P = (n) => String(n).padStart(2, '0');
  return `[${P(d.getUTCHours())}:${P(d.getUTCMinutes())}:${P(d.getUTCSeconds())}Z +${((bay - batDau) / 1000).toFixed(1)}s]`;
}

function taoHanChot(opts = {}) {
  const batDau = Number(opts.batDau) || Date.now();
  const tongMs = Number(opts.tongMs) || docTongMs(opts.env);
  const hc = {
    batDau, tongMs, hanMs: batDau + tongMs,
    chang: '', model: '', maLoi: '', daHet: false, lyDoHet: '',
    conLai: (bay = Date.now()) => hc.hanMs - bay,
    daChay: (bay = Date.now()) => bay - batDau,
    // còn đủ thời gian cho một việc cần canMs không?
    du: (canMs = 0) => hc.conLai() - canMs > 0,
    // trần timeout cho một lời gọi / tiến trình con: min(mong muốn, còn lại - lề), >= 0
    timeout: (muonMs, leMs = 3000) => Math.max(0, Math.floor(Math.min(muonMs, hc.conLai() - leMs))),
    cho: (ms, leMs = 2000) => choAnToan(ms, hc.conLai(), leMs),
    datChang: (ten) => { if (ten) hc.chang = String(ten).slice(0, 160); },
    ghiGoi: (model, maLoi) => { if (model) hc.model = String(model); if (maLoi !== undefined) hc.maLoi = String(maLoi).slice(0, 160); },
    danhDauHet: (lyDo) => { if (!hc.daHet) { hc.daHet = true; hc.lyDoHet = String(lyDo || 'vượt trần thời gian tổng'); } },
    moTa: () => `chặng="${hc.chang || '(chưa rõ)'}" | model=${hc.model || '(chưa gọi)'} | mã lỗi cuối=${hc.maLoi || '(không)'} | đã chạy ${(hc.daChay() / 1000).toFixed(0)}s / trần ${(tongMs / 1000).toFixed(0)}s`,
    tg: (bay) => dongHo(batDau, bay),
  };
  return hc;
}

module.exports = {TRAN_NGU_MS, PHUT_MAC_DINH, GIAY_GOI_MAC_DINH, docTongMs, docGiayGoi, choAnToan, dongHo, taoHanChot};
