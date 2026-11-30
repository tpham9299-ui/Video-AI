import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import katex from 'katex';
import {dungImXacSuat} from './dung_im_xs.mjs';

const RONG = 1080, CAO = 1920, LE = 8;
const HAN_CHO_MS = 7000;

export function texHopLe(s) {
  const t = String(s || '').trim().replace(/^\$+|\$+$/g, '');
  if (!t || t.length >= 60) return false;
  try {
    katex.renderToString(t, {throwOnError: true, strict: false});
    return true;
  } catch (_e) {
    return false;
  }
}

export function soiHop(cacHop, frame, canh) {
  const hop = cacHop.filter(h => h.opacity > 0.15 && h.w > 0 && h.h > 0);
  const loi = [];
  const goiTen = h => h.text ? h.nhan + ' [' + h.text + ']' : h.nhan;
  const bao = (loai, a, b, chi_tiet) => loi.push({
    frame, canh, loai, phan_tu_1: goiTen(a), phan_tu_2: b ? goiTen(b) : null, chi_tiet,
  });
  const px = n => Math.round(n * 10) / 10;
  for (const [i, a] of hop.entries()) {
    const {x, y, w, h} = a;
    if (x < LE || y < LE || x + w > RONG - LE || y + h > CAO - LE) {
      bao('TRAN_KHUNG', a, null, 'Biên (trái, trên, phải, dưới) = ' + [x, y, x + w, y + h].map(px).join(', ') + ' px');
    } else if (a.cat) {
      bao('TRAN_KHUNG', a, null, a.cat);
    }
    for (const b of hop.slice(i + 1)) {
      if (a.cha?.includes(b.id) || b.cha?.includes(a.id)) continue;
      const ngang = Math.min(x + w, b.x + b.w) - Math.max(x, b.x);
      const doc = Math.min(y + h, b.y + b.h) - Math.max(y, b.y);
      if (ngang <= 0 || doc <= 0) continue;
      const tyLe = ngang * doc / Math.min(w * h, b.w * b.h);
      if (tyLe > 0.18 || (doc > 8 && ngang > 12)) {
        bao('DE_CHU', a, b, 'Vùng giao ' + px(ngang) + '×' + px(doc) + ' px (' + px(tyLe * 100) + '% ô nhỏ hơn)');
      }
    }
  }
  return loi;
}

// Kiểm tra DOM gộp từ kiem_duyet.mjs trong cùng 1 phiên Chromium Cửa 2:
// TEX_THO, KATEX_LOI, thuong_hieu (tên kênh cũ / tiêu đề intro tràn), t2_trong (THUC_TE ngắn).
export function soiDomPhu(dom, {frame = 0, canh = '', thucTe = false, boCuc = ''} = {}) {
  const loi = [];
  if (!dom || typeof dom !== 'object') return loi;
  const daCo = new Set();
  const them = (loai, pt1, chiTiet) => {
    const k = loai + '|' + pt1 + '|' + chiTiet;
    if (daCo.has(k)) return;
    daCo.add(k);
    loi.push({frame, canh, loai, phan_tu_1: pt1, phan_tu_2: null, chi_tiet: chiTiet});
  };
  for (const raw of dom.texTho || []) {
    const s = String(raw || '').trim();
    if (s) them('TEX_THO', 'DOM_Text', 'Hiện mã TeX thô trên màn hình: "' + s.slice(0, 60) + '"');
  }
  for (const raw of dom.katexLoi || []) {
    const s = String(raw || '').trim();
    if (s && !texHopLe(s)) them('KATEX_LOI', 'KaTeX', 'Công thức sai cú pháp LaTeX: "' + s.slice(0, 60) + '"');
  }
  if (boCuc === '4tang') {
    if (dom.kenhCu) them('thuong_hieu', 'Brand', 'Còn tên kênh cũ trên khung hình');
    if (dom.tranIntro) them('TRAN_KHUNG', 'intro_tieu_de', 'Tiêu đề Intro tràn vùng an toàn SAFE_ZONE_TIKTOK');
  }
  // v102.6: nhánh Hình học (KhungHinhHoc) chỉ được có DUY NHẤT 1 thẻ bước giải T3 tại mỗi thời điểm (thẻ Remotion + ô công thức
  // Manim/lớp phụ cùng hiện = lỗi đè 2 lớp HH261130-010024-0). Lớp phụ khai báo bằng [data-lop-t3] cũng được đếm.
  if (dom.hinhHoc && Number(dom.soTheT3) > 1) {
    them('DE_CHU', 'T3_HAI_LOP', 'Tầng 3 Hình học hiện ' + dom.soTheT3 + ' lớp thẻ cùng lúc (chỉ được 1)');
  }
  // v102.6: Outro Hình học không được còn hình / thẻ T3 của phần giải phía trên 3 thẻ tóm tắt
  if (dom.hinhHoc && dom.outroHien && Number(dom.soTheT3) > 0) {
    them('DE_CHU', 'OUTRO_DE_T3', 'Outro Hình học còn ' + dom.soTheT3 + ' thẻ bước giải của phần thân bài đè lên tóm tắt');
  }
  if (thucTe && dom.coVungT2 && dom.hinhT2 === false && /^(Bước |Nội dung)/.test(String(canh))) {
    them('t2_trong', 'Tang2', 'Không thấy hình minh họa hợp lệ trong vùng sân khấu T2');
  }
  // v102.7: khung chuyển bước (ngay sau mốc bước) — T2 trống hoặc chỉ còn dải mép (lớp quét 've' / clipPath trùng id)
  if (thucTe && dom.coVungT2 && /^Chuyển bước/.test(String(canh))) {
    if (dom.hinhT2 === false) them('t2_trong', 'Tang2', 'T2 trống ở khung chuyển bước (sân khấu biến mất sau Intro)');
    else if (Number(dom.t2PhuNgang) < 0.3) {
      them('t2_trong', 'Tang2', 'T2 vỡ: hình chỉ phủ ' + Math.round(Number(dom.t2PhuNgang) * 100) + '% bề ngang (dải mép trái, pill bị cắt)');
    }
  }
  // v102.7: Hình học — đỉnh / nhãn dưới cùng của hình không được chạm badge BƯỚC 0x / KẾT LUẬN
  if (dom.hinhHoc && Number(dom.hhDayHinh) > 0 && Number(dom.hhDinhBadge) > 0 && Number(dom.hhDayHinh) > Number(dom.hhDinhBadge) - 12) {
    them('DE_CHU', 'HINH_DE_NHAN_BUOC', 'Đáy hình T2 (' + Math.round(dom.hhDayHinh) + ' px) chạm badge BƯỚC của T3 (' + Math.round(dom.hhDinhBadge) + ' px)');
  }
  // v102.7: Outro Hình học — 3 thẻ tóm tắt tách hẳn khỏi hình (đường tròn / đa giác còn hiện)
  if (dom.hinhHoc && dom.outroHien && (dom.hopOutroHH || []).length && (dom.hopHinhHH || []).length) {
    const cham = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 6 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 6;
    if (dom.hopOutroHH.some((o) => dom.hopHinhHH.some((h) => cham(o, h)))) {
      them('DE_CHU', 'OUTRO_DE_HINH', 'Thẻ tóm tắt Outro Hình học chồng lên hình T2');
    }
  }
  return loi;
}

export function chonFrame(p, comp) {
  const fps = comp.fps;
  const lechBia = p.anhBiaDau ? 1 : 0;
  const lech = lechBia + (p.thuongHieu ? p.intro?.lech || 0 : 0);
  const canh = p.canh || [];
  const ket = p.outro?.batDau ?? comp.durationInFrames - lech;
  const k4 = p.khung4tang;
  const mocCau = k4?.mocCau || p.hinhPhang?.mocCau;
  const coIntroDuPhong = p.boCuc === '4tang' && !k4?.khongGian && !p.hinhPhang && !!k4?.buoc?.length;
  const G = mocCau || coIntroDuPhong ? Math.max(3.6, Math.min(mocCau?.giay || 5, 5, ket / fps * 0.4)) * fps : 0;
  const mau = new Map();
  const them = (f, ten) => {
    const frame = Math.max(0, Math.min(comp.durationInFrames - 1, Math.floor(f)));
    if (!mau.has(frame)) mau.set(frame, {frame, canh: ten});
  };
  const giua = (a, b) => (a + b) / 2;
  const bat = Math.ceil(G);
  const canhChot = canh.find(c => /^(dap_an|ket_qua|ket_luan|bai_hoc)$/.test(c.loai) && c.batDau < ket);
  const mocChot = k4?.tCongBo ?? p.hinhPhang?.moc_cong_bo;
  const chot = Math.min(ket - 1, Math.max(bat, Math.round(mocChot == null ? canhChot?.batDau ?? ket * 0.85 : mocChot * fps)));
  // Khung giữa Intro của bài có chữ cần đo, kể cả khi đứng sau Intro thương hiệu.
  if (G) them(lech + G / 2, 'Intro');
  else them(lech + Math.min(ket, canh[0]?.soFrame || fps) / 2, 'Intro');
  const mocBuoc = (k4?.buoc?.length ? k4.buoc.map(b => [Math.round(b.t * fps), b.tieu_de || b.nhan])
    : (p.hinhPhang?.dong_giai || []).map((b, i) => [Math.round((b.dong?.[0]?.t ?? i * 6) * fps), b.tieu_de]));
  const moc = mocBuoc.length ? mocBuoc : canh.map(c => [c.batDau, c.tieuDeCanh || c.loai]);
  const buoc = moc.map(([t, ten], i) => ({
    a: Math.max(bat, t), b: Math.min(chot, moc[i + 1]?.[0] ?? chot), ten: 'Bước ' + (i + 1) + (ten ? ' · ' + ten : ''),
  })).filter(b => b.b > b.a);
  // T12 kiểm toán phiên 3: khung CHUYỂN Intro → Bước 1 (lò xo 10 khung) — nơi phụ đề từng đè ô ĐỀ mà các khung giữa bước không thấy.
  // Giữ tổng 4–6 khung: có khung chuyển thì chỉ lấy 2 khung giữa bước.
  const coChuyen = G > 0 && buoc.length > 0 && buoc[0].b > bat + 8;
  if (coChuyen) them(lech + bat + 8, 'Chuyển Intro → Bước 1');
  const n = Math.min(coChuyen ? 2 : 3, buoc.length);
  const dsBuoc = coChuyen && buoc.length >= 3 ? buoc.slice(1) : buoc;   // bước 1 đã có khung chuyển gần đầu
  // v102.7: Khung 4 tầng ngắn — khung bước đầu tiên đo ngay SAU mốc bước (+6 khung, "Chuyển bước"): nơi lớp quét 've' từng làm T2
  // chỉ còn dải mép trái (mảnh pill "C" cụt). Giữ nguyên ngân sách 4–6 khung (thay khung giữa bước, không thêm).
  const doChuyenBuoc = p.boCuc === '4tang' && !k4?.khongGian;
  for (let i = 0; i < n; i++) {
    const b = dsBuoc[Math.round(i * (dsBuoc.length - 1) / Math.max(1, n - 1))];
    if (doChuyenBuoc && i === 0 && b.a + 6 < b.b && b.a > bat) them(lech + b.a + 6, 'Chuyển bước · ' + b.ten);
    else them(lech + giua(b.a, b.b), b.ten);
  }
  if (n < 2 && chot > bat + 3) {
    for (const tiLe of [1 / 3, 2 / 3]) {
      if (mau.size >= 3) break;
      them(lech + bat + (chot - bat) * tiLe, 'Nội dung');
    }
  }
  them(lech + giua(chot, Math.min(ket, Math.max(chot + fps, (canhChot?.batDau || 0) + (canhChot?.soFrame || 0)))), 'Kết luận');
  // v102.6: Hình học (KhungHinhHoc) — thêm 1 khung cuối bước giữa (đổi thẻ T3) để bắt lớp thẻ chồng nhau ở Bước 2..Thử lại
  const laHH = p.boCuc === 'hinh_phang' || !!p.hinhPhang || /^HINH_/.test(String(p.mon || '')) || k4?.cheDo === 'HINH_PHANG' || !!k4?.khongGian;
  if (laHH && buoc.length >= 3) {
    const b = buoc[Math.floor(buoc.length / 2)];
    them(lech + Math.max(b.a, b.b - Math.round(fps * 0.4)), b.ten + ' (cuối)');
  }
  if (p.outro) {
    // CTA xuất hiện sau ba dòng tóm tắt, thường muộn hơn giữa Outro.
    const sauCTA = Math.max(p.outro.soFrame * 0.8, 3.2 * fps);
    them(lech + ket + Math.min(p.outro.soFrame - 1, sauCTA), 'Outro');
  }
  return [...mau.values()].sort((a, b) => a.frame - b.frame);
}

// Hàm này chạy trong Chromium, cùng viewport với composition Video (Cửa 2: đo hộp va chạm + DOM bổ sung trong 1 phiên duy nhất).
async function doHopVaDomTrongTrang(opts) {
  await document.fonts.ready;
  const ds = [...document.querySelectorAll('[data-va-cham]')];
  const ids = new Map(ds.map((e, i) => [e, i]));
  const cat = /^(hidden|clip|auto|scroll)$/;
  // v102.3: bỏ qua lớp trang trí aria-hidden (lớp phát sáng tiêu đề Intro lặp lại cùng chữ) -> không còn "XX" nhân đôi trong báo cáo
  const chuThat = (el) => {
    let s = '';
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const an = n.parentElement && n.parentElement.closest('[aria-hidden="true"]');
      if (an && el.contains(an)) continue;
      s += n.textContent || '';
    }
    return s;
  };
  const hop = ds.flatMap((e, id) => {
    const {x, y, width: w, height: h} = e.getBoundingClientRect();
    const text = chuThat(e).replace(/\s+/g, ' ').trim();
    if (!text || !w || !h || getComputedStyle(e).visibility !== 'visible') return [];
    let opacity = 1;
    const cha = [];
    let biCat = '';
    for (let q = e; q; q = q.parentElement) {
      const css = getComputedStyle(q);
      opacity *= Number(css.opacity);
      if (q === e) {
        const dw = q.scrollWidth - q.clientWidth, dh = q.scrollHeight - q.clientHeight;
        const catX = q.clientWidth > 0 && (cat.test(css.overflowX) || q.style.width || q.style.maxWidth) && dw > 4;
        const catY = q.clientHeight > 0 && (cat.test(css.overflowY) || q.style.height || q.style.maxHeight) && dh > 4;
        if (catX || catY) biCat = 'Chữ vượt khối cố định' + (catX ? ' ngang ' + dw + ' px' : '') + (catY ? ' dọc ' + dh + ' px' : '');
      } else {
        if (ids.has(q)) cha.push(ids.get(q));
        // Nhãn SVG có thể còn trong khung video nhưng đã bị viewport sân khấu cắt mất.
        if (!biCat && (cat.test(css.overflowX) || cat.test(css.overflowY))) {
          const r = q.getBoundingClientRect();
          const ngang = cat.test(css.overflowX) ? Math.max(r.left - x, x + w - r.right) : 0;
          const doc = cat.test(css.overflowY) ? Math.max(r.top - y, y + h - r.bottom) : 0;
          if (ngang > 4 || doc > 4) biCat = 'Nhãn bị khối bao cắt' + (ngang > 4 ? ' ngang ' + Math.round(ngang) + ' px' : '') + (doc > 4 ? ' dọc ' + Math.round(doc) + ' px' : '');
        }
      }
    }
    if (opacity <= 0.15) return [];
    return [{id, nhan: e.dataset.vaCham, text: text.slice(0, 90), x, y, w, h, opacity, cha, cat: biCat}];
  });

  // Phần đo DOM gộp từ kiem_duyet.mjs (TEX_THO, KATEX_LOI, thương hiệu, T2 có hình, shape Xác suất)
  const doMo = (el) => {
    let m = 1;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      m *= Number(cs.opacity || 1);
    }
    return m;
  };
  const boQua = (el) => {
    for (let e = el; e; e = e.parentElement) {
      if (e.getAttribute && e.getAttribute('data-kd-bo') === '1') return true;
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    }
    return false;
  };

  const texTho = [];
  const katexLoi = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const chu = (n.textContent || '').replace(/\s+/g, ' ').trim();
    const cha = n.parentElement;
    if (!chu || !cha || boQua(cha) || cha.closest('.katex')) continue;
    if (cha.closest('svg') && cha.tagName.toLowerCase() !== 'text' && cha.tagName.toLowerCase() !== 'tspan') continue;
    if (doMo(cha) < 0.55) continue;
    if (/\\[a-zA-Z]{2,}|\\[{}]|\$[^$]*\$|\^\{|_\{|\\\\/.test(chu)) texTho.push(chu.slice(0, 60));
  }
  document.querySelectorAll('.katex-error, [data-tex-loi]').forEach((e) => {
    if (!boQua(e) && doMo(e) > 0.55) {
      const v = e.getAttribute('data-tex-loi');
      katexLoi.push((v === '1' ? e.textContent || '' : v || e.textContent || '').slice(0, 60));
    }
  });

  const tang = document.querySelector('[data-vung="t2"]');
  const coVungT2 = !!tang && doMo(tang) > 0.15;
  let hinhT2 = true;
  if (opts?.kiemT2 && coVungT2) {
    const coSvg = [...tang.querySelectorAll('path,polygon,polyline,line,circle,ellipse,rect')].some((el) => {
      if (el.closest('defs,clipPath,mask,.katex,[data-xung-t2],[data-lop="minh-hoa"],[data-san-khau-2d="tu_duy_dai_so"]')) return false;
      if (doMo(el) < 0.12) return false;
      const cs = getComputedStyle(el);
      const to = el.tagName !== 'line' && cs.fill !== 'none' && Number(cs.fillOpacity) > 0.1;
      if (!to && (cs.stroke === 'none' || Number(cs.strokeOpacity) < 0.1 || parseFloat(cs.strokeWidth) <= 0)) return false;
      const r = el.getBoundingClientRect();
      return Math.hypot(r.width, r.height) >= 40;
    });
    const coMedia = [...tang.querySelectorAll('canvas,img')].some((el) => {
      if (doMo(el) < 0.12) return false;
      const r = el.getBoundingClientRect();
      return r.width >= 40 && r.height >= 30;
    });
    hinhT2 = coSvg || coMedia;
  }
  // v102.7: độ phủ NGANG của hình T2 (hộp bao các nét nhìn thấy / bề rộng T2). Lỗi lớp quét 've' chỉ còn dải mép trái
  // (mảnh pill "C" cụt) -> độ phủ rất nhỏ dù vẫn "có hình".
  let t2PhuNgang = 1;
  if (opts?.kiemT2 && coVungT2) {
    const rT2 = tang.getBoundingClientRect();
    let x0 = Infinity, x1 = -Infinity;
    for (const el of tang.querySelectorAll('svg path, svg polygon, svg polyline, svg line, svg circle, svg ellipse, svg rect, svg text')) {
      if (el.closest('defs,clipPath,mask,.katex,[data-xung-t2]') || doMo(el) < 0.2) continue;
      const r = el.getBoundingClientRect();
      if (r.width + r.height < 6) continue;
      // phần bị clipPath cắt không hiện: lấy giao với hộp clip của tổ tiên gần nhất có clip-path
      const clip = el.closest('[clip-path]');
      let a = r.left, b = r.right;
      if (clip) {
        const id = (clip.getAttribute('clip-path') || '').match(/#([^)]+)/)?.[1];
        const rc = id && document.getElementById(id)?.querySelector('rect')?.getBoundingClientRect();
        if (rc) { a = Math.max(a, rc.left); b = Math.min(b, rc.right); }
      }
      if (b - a < 2) continue;
      x0 = Math.min(x0, a); x1 = Math.max(x1, b);
    }
    t2PhuNgang = x1 > x0 ? (x1 - x0) / Math.max(1, rT2.width) : 0;
  }

  let shape = '';
  if (opts?.doXacSuat && tang) {
    const objects = tang.querySelectorAll('[data-xs-object], [data-sk2d^="nut_"], [data-sk2d="vuong"] > div, [data-sk2d="tach_giao"], [data-sk2d^="cot_"]');
    const nodes = objects.length ? objects : tang.querySelectorAll('svg path, svg circle, svg ellipse, svg rect, svg polygon, svg line');
    shape = [...nodes].filter((el) => !el.closest('defs,clipPath,mask,.katex,[data-xung-t2]') && doMo(el) > 0.15)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return [el.tagName, ...[r.x, r.y, r.width, r.height].map(v => Math.round(v / 12)), Math.round(doMo(el) * 3), getComputedStyle(el).fill].join(',');
      }).join('|');
  }

  const tenTH = String(opts?.tenThuongHieu || 'Story Math');
  const chuCu = (document.body.innerText || '').split(tenTH + ' • Tư duy Xác suất').join('');
  const kenhCu = /@tuduyxacsuat|toán thầy trí|(?:^|\n|kênh |theo dõi )(?:tư duy toán|tư duy xác suất)(?=$|[.!\n])/im.test(chuCu);
  const tranIntro = [...document.querySelectorAll('[data-intro-title]')].some((el) => {
    if (doMo(el) <= 0.15) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && (r.left < 8 || r.right > 1072 || r.top < 8 || r.bottom > 1912);
  });

  const hinhHoc = !!document.querySelector('[data-khung-hinh-hoc]');
  const soTheT3 = [...document.querySelectorAll('[data-khung-hinh-hoc] [data-vung="t3"] [data-the-giai], [data-lop-t3]')]
    .filter((el) => doMo(el) > 0.15).length;
  const outroHien = [...document.querySelectorAll('[data-vung="outro"]')].some((el) => doMo(el) > 0.5);
  // v102.7: Hình học — đáy hình T2 (nét SVG + nhãn đỉnh) phải cách badge "BƯỚC 0x / KẾT LUẬN" của T3 >= 12 px
  let hhDayHinh = 0, hhDinhBadge = 0;
  const hopOutroHH = [], hopHinhHH = [];
  if (hinhHoc) {
    const t2hh = document.querySelector('[data-khung-hinh-hoc] [data-vung="t2"]');
    if (t2hh && doMo(t2hh) > 0.15) {
      // chỉ CHẤM ĐỈNH (circle nhỏ) + NHÃN chữ: đúng thứ có thể đè badge (nét lưới phối cảnh / quầng nền tràn T2 không tính)
      for (const el of t2hh.querySelectorAll('[data-vung-ve-hh] svg circle, [data-vung-ve-hh] svg text, [data-va-cham="nhan_dinh_t2"]')) {
        if (el.closest('defs,clipPath,mask') || doMo(el) < 0.2) continue;
        const r = el.getBoundingClientRect();
        if (r.width + r.height < 4 || (el.tagName === 'circle' && r.width > 40)) continue;
        hhDayHinh = Math.max(hhDayHinh, r.bottom);
        hopHinhHH.push([r.left, r.top, r.right, r.bottom]);
      }
    }
    const badge = [...document.querySelectorAll('[data-va-cham="badge_buoc_t3"]')].filter((el) => doMo(el) > 0.15);
    if (badge.length) hhDinhBadge = Math.min(...badge.map((el) => el.getBoundingClientRect().top));
    for (const el of document.querySelectorAll('[data-va-cham="outro_tom_tat"]')) {
      if (doMo(el) < 0.3) continue;
      const r = el.getBoundingClientRect();
      hopOutroHH.push([r.left, r.top, r.right, r.bottom]);
    }
  }
  return {hop, dom: {texTho, katexLoi, coVungT2, hinhT2, t2PhuNgang, shape, kenhCu, tranIntro, hinhHoc, soTheT3, outroHien,
    hhDayHinh, hhDinhBadge, hopOutroHH, hopHinhHH}};
}

export function chotBaoCao(loi, {boQua = '', soFrame = 0, soHop = 0} = {}) {
  const ds = [...loi];
  if (!boQua && soHop === 0) {
    ds.push({
      frame: 0,
      canh: 'Toàn video',
      loai: 'GIAO_DIEN_CU_KHONG_HOP_LE',
      phan_tu_1: 'Khung4Tang',
      phan_tu_2: null,
      chi_tiet: 'Đo được 0 hộp data-va-cham trong ' + soFrame + ' frame mẫu — giao diện cũ không hợp lệ',
    });
  }
  return {dat: ds.length === 0, loi: ds};
}

function loiChromium(e) {
  return /(?:browser|target|session|connection) (?:has been |is )?(?:closed|disconnected)|page crash|failed to launch|browser process|ERR_INSUFFICIENT_RESOURCES/i.test(String(e));
}

async function chay(tepProps, tepRa) {
  const batDau = performance.now();
  const inputProps = JSON.parse(await fs.readFile(tepProps, 'utf8'));
  if (!Array.isArray(inputProps.canh) || !Number.isFinite(inputProps.tongFrame)) throw new Error('Props thiếu canh hoặc tongFrame');
  const {openBrowser, selectComposition, RenderInternals} = await import('@remotion/renderer');
  const {bundle} = await import('@remotion/bundler');
  const {NoReactInternals} = await import('remotion/no-react');
  // Remotion 4.0.543 dùng hai hàm này khi render khung. Tái dùng một trang để seek
  // nhiều mốc, đo trực tiếp DOM (va chạm + TeX thô + KaTeX + T2 + thương hiệu) trong 1 lần mở Chromium duy nhất.
  const require = createRequire(import.meta.url);
  const dist = path.dirname(require.resolve('@remotion/renderer'));
  const {makePage} = require(path.join(dist, 'make-page.js'));
  const {seekToFrame} = require(path.join(dist, 'seek-to-frame.js'));
  let browser, tam, server, comp;
  const loi = [];
  const xsSamples = [];
  let boQua, soFrame = 0, soHop = 0;
  const mon = String(inputProps.mon || (/^T[TI]\d/i.test(inputProps.id || '') ? 'THUC_TE' : '')).toUpperCase();
  const dai10p = inputProps.kieu_video === 'DAI_10_PHUT' || /-10P$/i.test(String(inputProps.id || ''));
  const thucTe = mon === 'THUC_TE' && !dai10p && inputProps.boCuc === '4tang';
  const xsNgan = mon === 'XAC_SUAT' && !dai10p && inputProps.boCuc === '4tang';
  const lech = (inputProps.anhBiaDau ? 1 : 0) + (inputProps.thuongHieu ? inputProps.intro?.lech || 0 : 0);
  try {
    try {
      browser = await openBrowser('chrome', {browserExecutable: process.env.TRINH_DUYET || null, chromiumOptions: {gl: 'swangle'}, logLevel: 'error'});
    } catch (e) {
      boQua = 'Chromium không khởi chạy được: ' + e.message;
    }
    if (browser) {
      tam = await fs.mkdtemp(path.join(os.tmpdir(), 'soi-chu-'));
      const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), outDir: tam, symlinkPublicDir: true});
      const logLevel = 'error', indent = false;
      try {
        comp = await selectComposition({serveUrl, id: 'Video', inputProps, puppeteerInstance: browser, timeoutInMilliseconds: HAN_CHO_MS, logLevel});
        if (comp.width !== RONG || comp.height !== CAO) throw new Error('Composition Video phải có kích thước 1080×1920');
        server = await RenderInternals.prepareServer({
          webpackConfigOrServeUrl: serveUrl, remotionRoot: process.cwd(), logLevel, indent, offthreadVideoThreads: 1, sampleRate: 48000,
        });
        const serialize = props => NoReactInternals.serializeJSONWithSpecialTypes({data: props, indent: undefined, staticBase: null}).serializedString;
        const page = await makePage({
          context: server.sourceMap, initialFrame: 0, browserReplacer: {getBrowser: () => browser}, pagesArray: [],
          videoEnabled: true, muted: true, logLevel, indent, scale: 1, composition: comp, proxyPort: server.offthreadPort,
          serveUrl: server.serveUrl, timeoutInMilliseconds: HAN_CHO_MS, serializedInputPropsWithCustomSchema: serialize(inputProps),
          serializedResolvedPropsWithCustomSchema: serialize(comp.props), pageIndex: 0, isMainTab: true, sampleRate: 48000,
          preferredEffectBackend: 'auto', onLog: () => {},
        });
        const evalOpts = {
          kiemT2: thucTe || xsNgan,
          doXacSuat: xsNgan,
          tenThuongHieu: inputProps.thuongHieu?.ten || 'Story Math',
        };
        for (const {frame, canh} of chonFrame(inputProps, comp)) {
          await seekToFrame({page, frame, audioEnabled: false, videoEnabled: true, composition: comp.id,
            timeoutInMilliseconds: HAN_CHO_MS, indent, logLevel, attempt: 0});
          const {hop, dom} = await page.evaluate(doHopVaDomTrongTrang, evalOpts);
          soFrame++;
          soHop += hop.length;
          loi.push(...soiHop(hop, frame, canh));
          loi.push(...soiDomPhu(dom, {frame, canh, thucTe: thucTe || (xsNgan && /^Chuyển bước/.test(canh)), boCuc: inputProps.boCuc || ''}));
          if (xsNgan && dom?.shape !== undefined && /^(Bước |Nội dung|Chuyển bước)/.test(canh)) {
            xsSamples.push({frame: frame - lech, shape: dom.shape});
          }
        }
        if (xsNgan && xsSamples.length >= 2) {
          const steps = inputProps.khung4tang?.buoc || [];
          if (dungImXacSuat(xsSamples, steps, comp.fps)) {
            loi.push({
              frame: xsSamples[0].frame + lech,
              canh: 'Tầng 2 Xác suất',
              loai: 'hinh_dung_im',
              phan_tu_1: 'Tang2',
              phan_tu_2: null,
              chi_tiet: 'Hình học T2 Xác suất không đổi qua các bước giải hoặc > 12 giây',
            });
          }
        }
      } catch (e) {
        if (!loiChromium(e)) throw e;
        boQua = 'Chromium bị ngắt trong lúc soi chữ: ' + e.message;
      }
    }
  } finally {
    try {
      if (browser) {
        try { await browser.close({silent: true}); }
        catch (e) { if (!boQua && !loiChromium(e)) throw e; }
      }
    } finally {
      if (server) await server.closeServer(true);
      if (tam) await fs.rm(tam, {recursive: true, force: true});
    }
  }
  const bao = chotBaoCao(loi, {boQua, soFrame, soHop});
  await fs.mkdir(path.dirname(path.resolve(tepRa)), {recursive: true});
  await fs.writeFile(tepRa, JSON.stringify(bao, null, 2) + '\n');
  if (boQua) console.warn('::warning::Pre-Render Collision Gate: ' + boQua.replace(/\s+/g, ' ').slice(0, 300));
  console.log(JSON.stringify(bao));
  console.log('Pre-Render Collision Gate: ' + soFrame + ' frame, ' + soHop + ' hộp chữ, ' + ((performance.now() - batDau) / 1000).toFixed(2) + ' s');
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [, , props, bao = 'out/pre_render/bao_cao.json'] = process.argv;
  if (!props) {
    console.error('Dùng: node scripts/kiem_tra_de_chu_truoc_render.mjs <props.json> [bao_cao.json]');
    process.exitCode = 1;
  } else {
    chay(props, bao)
      .then(() => process.exit(process.exitCode || 0))
      .catch(e => { console.error(e); process.exit(1); });
  }
}
