// v103 (Phần 2/2) — SÂN KHẤU ĐỘNG TOÀN CHIỀU RỘNG: dựng TRỰC TIẾP đặc tả `sanKhauDong` (BP2 `SanKhau.gs lapSanKhauDong_`,
// kiểm định ở `scripts/san_khau_dong.py`) thành SVG động theo từng bước giải. Không còn bố cục "người que trái + hình mẫu phải":
// hình minh họa chiếm trọn bề rộng T2 trong một khung sân khấu mảnh Story Math, tự tính hộp bao + co giãn căn giữa.
// Mọi chuyển động tất định: useCurrentFrame() (qua `t`) + spring() + interpolate(). CẤM blur / Math.random().
import React from 'react';
import {interpolate, spring} from 'remotion';
import {FONT} from '../theme';

export type MauSKD = string;
export type PhanTuSKD = {
  loai: 'rect' | 'circle' | 'polygon' | 'line' | 'path' | 'arrow' | 'grid' | 'box_item' | 'tree_node' | 'label';
  id?: string; x?: number; y?: number; w?: number; h?: number; r?: number; x2?: number; y2?: number;
  d?: string; diem?: number[] | number[][];
  hang?: number; cot?: number; o_khoet?: number[]; o_to?: number[]; danh_so?: boolean; danhSoTuBuoc?: number;
  nhan?: string; mau?: MauSKD; bi?: string[]; the?: (string | {mau?: string; nhan?: string})[];
  trang_thai?: 'dong' | 'mo' | 'bi_loai' | 'chon'; doiTrangThai?: {buoc: number; trang_thai: string}[];
  cha?: string; xac_suat?: string;
  hienTuBuoc?: number; anTuBuoc?: number; nhanManhOBuoc?: number[] | number; gachBoOBuoc?: number[] | number;
  hieuUngVao?: 'fade' | 'pop' | 'slide_out' | 'draw';
};
// moc[s-1] = giây bắt đầu trạng thái bước s (moc[0] = 0); hetDe: hết phần đọc đề (giữ trạng thái bước 1)
export type DacTaSKD = {viewBox?: number[]; phan_tu: PhanTuSKD[]; moc: number[]; hetDe?: number; mo_ta?: string};

export const MAU_SKD = {nhan: '#5CE1E6', ket: '#FFB547', cu: '#7C8DA6', chu: '#E9EEF5', chu_mo: '#B8C4D6', mat: '#16324A', nen: '#0B1A26', dung: '#6BE38C', sai: '#FF6B6B'} as const;
const TOKEN: Record<string, keyof typeof MAU_SKD> = {cyan: 'nhan', nhan: 'nhan', xanh_duong: 'nhan', vang: 'ket', ket: 'ket', cam: 'ket',
  do: 'sai', sai: 'sai', hong: 'sai', xanh: 'dung', xanh_la: 'dung', dung: 'dung', ngoc: 'dung', xam: 'cu', cu: 'cu', trang: 'chu', chu: 'chu'};
const TOKEN_BI: Record<string, keyof typeof MAU_SKD> = {do: 'sai', xanh: 'nhan', xanh_duong: 'nhan', xanh_la: 'dung', vang: 'ket', trang: 'chu', den: 'cu', xam: 'cu'};
export const mauToken = (m: string | undefined, md: keyof typeof MAU_SKD = 'nhan', bang = TOKEN): string => {
  const k = String(m || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (/^#[0-9a-f]{3,8}$/i.test(k)) return k;
  return MAU_SKD[bang[k] || md];
};

export const CO_CHU_SKD = 26;
const NUT_R = 22;
const VW = 920, VH = 500;

// ───────── tiện ích bước ─────────
const so = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v) ? Number(v) : null);
export const dsBuoc = (v: unknown): number[] => {
  const a = Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v];
  return [...new Set(a.map(so).filter((x): x is number => x !== null && x >= 0).map((x) => Math.floor(x)))].sort((x, y) => x - y);
};
export const hienTu = (p: PhanTuSKD) => Math.max(1, Math.floor(so(p.hienTuBuoc) ?? 1));
export const buocTai = (moc: number[], t: number): number => {
  let s = 1;
  moc.forEach((m, k) => { if (k > 0 && m <= t) s = k + 1; });
  return s;
};
export const tBuoc = (moc: number[], s: number): number => (s <= 1 ? 0 : moc[Math.min(moc.length, s) - 1] ?? Infinity);
export function trangThaiHop(p: PhanTuSKD, s: number): {tt: string; tu: number} {
  let tt = ['dong', 'mo', 'bi_loai', 'chon'].includes(String(p.trang_thai)) ? String(p.trang_thai) : 'dong';
  let tu = 1;
  [...(p.doiTrangThai || [])].filter((d) => d && typeof d === 'object').sort((a, b) => (so(a.buoc) ?? 0) - (so(b.buoc) ?? 0)).forEach((d) => {
    const b = so(d.buoc);
    if (b !== null && b <= s && ['dong', 'mo', 'bi_loai', 'chon'].includes(String(d.trang_thai))) { tt = String(d.trang_thai); tu = b; }
  });
  return {tt, tu};
}
const diemPoly = (p: PhanTuSKD): [number, number][] => {
  const d = p.diem;
  if (!Array.isArray(d)) return [];
  if (d.length && Array.isArray(d[0])) return (d as number[][]).filter((q) => q.length >= 2).map((q) => [Number(q[0]), Number(q[1])]);
  const f = d as number[];
  const ra: [number, number][] = [];
  for (let k = 0; k + 1 < f.length; k += 2) ra.push([Number(f[k]), Number(f[k + 1])]);
  return ra;
};
const diemPath = (d: string): [number, number][] => {
  const ra: [number, number][] = [];
  let x = 0, y = 0;
  for (const m of d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/g)) {
    const n = (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number);
    const c = m[1];
    if (c === 'H') n.forEach((v) => { x = v; ra.push([x, y]); });
    else if (c === 'V') n.forEach((v) => { y = v; ra.push([x, y]); });
    else if (c === 'A') for (let k = 0; k + 6 < n.length + 0; k += 7) { x = n[k + 5]; y = n[k + 6]; ra.push([x, y]); }
    else for (let k = 0; k + 1 < n.length; k += 2) { x = n[k]; y = n[k + 1]; ra.push([x, y]); }
  }
  return ra;
};
export const rongChu = (s: string, co = CO_CHU_SKD) => [...String(s).normalize('NFC')].length * co * 0.56;

type Hop = {x0: number; y0: number; x1: number; y1: number};
export function hopPhanTu(p: PhanTuSKD): Hop | null {
  const x = so(p.x), y = so(p.y), w = so(p.w), h = so(p.h), r = so(p.r);
  switch (p.loai) {
    case 'rect': case 'grid': case 'box_item':
      return x !== null && y !== null && w && h ? {x0: x - (p.loai === 'box_item' ? 8 : 0), y0: y, x1: x + w + (p.loai === 'box_item' ? 8 : 0), y1: y + h} : null;
    case 'circle': return x !== null && y !== null && r ? {x0: x - r, y0: y - r, x1: x + r, y1: y + r} : null;
    case 'tree_node': return x !== null && y !== null ? {x0: x - NUT_R, y0: y - NUT_R, x1: x + NUT_R, y1: y + NUT_R} : null;
    case 'line': case 'arrow': {
      const x2 = so(p.x2), y2 = so(p.y2);
      return x !== null && y !== null && x2 !== null && y2 !== null ? {x0: Math.min(x, x2), y0: Math.min(y, y2), x1: Math.max(x, x2), y1: Math.max(y, y2)} : null;
    }
    case 'polygon': case 'path': {
      const pts = p.loai === 'polygon' ? diemPoly(p) : diemPath(String(p.d || ''));
      if (pts.length < 2) return null;
      return {x0: Math.min(...pts.map((q) => q[0])), y0: Math.min(...pts.map((q) => q[1])), x1: Math.max(...pts.map((q) => q[0])), y1: Math.max(...pts.map((q) => q[1]))};
    }
    case 'label': return x !== null && y !== null && p.nhan ? {x0: x - rongChu(p.nhan) / 2, y0: y - CO_CHU_SKD, x1: x + rongChu(p.nhan) / 2, y1: y + 6} : null;
  }
  return null;
}

// ───────── bố trí nhãn: chữ "tự do" (nhãn rời, nhãn cạnh, xác suất nhánh, chú thích hộp/lưới) được đẩy tránh mọi chữ khác ─────────
export type NhanSKD = {key: string; id: string; x: number; y: number; s: string; co: number; neo: 'middle' | 'start'; codinh: boolean; tu: number; den: number; alt?: [number, number][]};
// khoảng bước phần tử còn trên sân khấu: [hienTuBuoc, anTuBuoc)
export const khoangHien = (p: PhanTuSKD): [number, number] => {
  const an = so(p.anTuBuoc);
  return [hienTu(p), an !== null && an > hienTu(p) ? Math.floor(an) : 999];
};
const cungHien = (a: {tu: number; den: number}, b: {tu: number; den: number}) => a.tu < b.den && b.tu < a.den;
const hopNhan = (n: NhanSKD): Hop => {
  const w = rongChu(n.s, n.co);
  const x0 = n.neo === 'start' ? n.x : n.x - w / 2;
  return {x0: x0 - 4, y0: n.y - n.co * 0.95, x1: x0 + w + 4, y1: n.y + n.co * 0.3};
};
export const giaoNhau = (a: Hop, b: Hop) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

export function lapNhan(ds: PhanTuSKD[]): NhanSKD[] {
  const byId = new Map(ds.filter((p) => p.id).map((p) => [String(p.id), p]));
  const ra: NhanSKD[] = [];
  ds.forEach((p, i) => {
    const id = String(p.id || `${p.loai}${i}`);
    const nhan = String(p.nhan || '').trim().slice(0, 24);
    const h = hopPhanTu(p);
    if (!h) return;
    const [tu, den] = khoangHien(p);
    const add = (k: string, x: number, y: number, s: string, codinh: boolean, neo: 'middle' | 'start' = 'middle', alt?: [number, number][]) => ra.push({key: `${id}:${k}`, id, x, y, s, co: CO_CHU_SKD, neo, codinh, tu, den, alt});
    const x = so(p.x) ?? 0, y = so(p.y) ?? 0;
    if (p.loai === 'label' && nhan) add('n', x, y, nhan, false);
    else if ((p.loai === 'rect' || p.loai === 'circle' || p.loai === 'polygon') && nhan) add('n', (h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2 + CO_CHU_SKD * 0.35, nhan, true);
    else if ((p.loai === 'line' || p.loai === 'arrow') && nhan) {
      // nhãn cạnh: trên nét, không được thì DƯỚI nét (không bao giờ đè lên chính nét)
      const mx = (x + (so(p.x2) ?? x)) / 2, my = (y + (so(p.y2) ?? y)) / 2;
      add('n', mx, my - 14, nhan, false, 'middle', [[mx, my + CO_CHU_SKD + 12]]);
    }
    else if (p.loai === 'path' && nhan) add('n', (h.x0 + h.x1) / 2, h.y0 > CO_CHU_SKD + 12 ? h.y0 - 12 : h.y1 + CO_CHU_SKD + 4, nhan, false);
    else if (p.loai === 'grid' && nhan) add('n', (h.x0 + h.x1) / 2, h.y0 > CO_CHU_SKD + 14 ? h.y0 - 14 : h.y1 + CO_CHU_SKD + 6, nhan, false);
    else if (p.loai === 'box_item' && nhan) add('n', (h.x0 + h.x1) / 2, h.y1 + CO_CHU_SKD + 6, nhan, false);
    else if (p.loai === 'tree_node') {
      if (nhan) nhan.length <= 3 ? add('n', x, y + CO_CHU_SKD * 0.35, nhan, true) : add('n', x + NUT_R + 8, y + CO_CHU_SKD * 0.35, nhan, false, 'start');
      const cha = byId.get(String(p.cha || ''));
      const xs = String(p.xac_suat || '').trim();
      if (cha && xs) {
        const cx = so(cha.x) ?? x, cy = so(cha.y) ?? y;
        // đặt nhãn xác suất lệch vuông góc khỏi nhánh (không nằm đè lên nét)
        const dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy) || 1;
        const lech = dy <= 0 ? -1 : 1;
        add('xs', (cx + x) / 2 + (-dy / L) * 18 * lech, (cy + y) / 2 + (dx / L) * 18 * lech + 4, xs, false);
      }
    }
  });
  // vật cản: chữ cố định (số trong ô, nhãn nút) + hộp các hình đặc (lưới / hộp / chữ nhật / tròn / đa giác, nới thêm phần ô khoét
  // bật ra); chỉ tránh va giữa những thứ CÙNG HIỆN ở ít nhất một bước
  const daDat: NhanSKD[] = ra.filter((n) => n.codinh);
  const hinh = ds.flatMap((p) => {
    if (!['grid', 'box_item', 'rect', 'circle', 'polygon', 'tree_node'].includes(p.loai)) return [];
    const h = hopPhanTu(p);
    if (!h) return [];
    const [tu, den] = khoangHien(p);
    const no = p.loai === 'grid' && (p.o_khoet || []).length ? Math.min((h.x1 - h.x0) / Math.max(1, so(p.cot) ?? 1), (h.y1 - h.y0) / Math.max(1, so(p.hang) ?? 1)) * 0.3 + 6 : 4;
    return [{h: {x0: h.x0 - no, y0: h.y0 - no, x1: h.x1 + no, y1: h.y1 + no}, tu, den, id: String(p.id || '')}];
  });
  const va = (c: NhanSKD) => daDat.some((m) => cungHien(m, c) && giaoNhau(hopNhan(m), hopNhan(c)))
    || hinh.some((o) => o.id !== c.id && cungHien(o, c) && giaoNhau(o.h, hopNhan(c)));
  for (const n of ra) {
    if (n.codinh) continue;
    const goc = {x: n.x, y: n.y};
    const thu = [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [0, -2], [0, 2], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -3], [0, 3], [2, 0], [-2, 0]];
    const ung: [number, number][] = [[goc.x, goc.y], ...(n.alt || [])];
    thu.slice(1).forEach(([kx, ky]) => ung.push([goc.x + kx * (rongChu(n.s) / 2 + 10), goc.y + ky * (n.co + 6)]));
    let tot = goc;
    for (const [ux, uy] of ung) {
      const c = {...n, x: ux, y: uy};
      if (!va(c)) { tot = c; break; }
    }
    n.x = tot.x; n.y = tot.y;
    daDat.push(n);
  }
  return ra;
}

// hộp bao (mọi phần tử + nhãn) — `s` cho trước: chỉ những gì còn trên sân khấu ở bước s (camera theo bước)
export function hopToanCanh(ds: PhanTuSKD[], nhan: NhanSKD[], s?: number): Hop {
  const coO = (k: [number, number]) => s === undefined || (k[0] <= s && s < k[1]);
  const dsS = ds.filter((p) => coO(khoangHien(p)));
  const nS = nhan.filter((n) => coO([n.tu, n.den]));
  const hs = [...(dsS.length ? dsS : ds).map(hopPhanTu).filter((h): h is Hop => !!h), ...(dsS.length ? nS : nhan).map(hopNhan)];
  if (!hs.length) return {x0: 0, y0: 0, x1: VW, y1: VH};
  return {x0: Math.min(...hs.map((h) => h.x0)), y0: Math.min(...hs.map((h) => h.y0)), x1: Math.max(...hs.map((h) => h.x1)), y1: Math.max(...hs.map((h) => h.y1))};
}

// ───────── trạng thái động của 1 phần tử tại thời điểm t ─────────
type DongPT = {hien: number; vao: number; ve: number; sang: number; gach: number; s: number};
const lx = (f: number, fps: number, cfg = {damping: 18, stiffness: 140, mass: 0.7}) => (f < 0 ? 0 : spring({frame: f, fps, config: cfg}));
function dongPhanTu(p: PhanTuSKD, moc: number[], t: number, fps: number): DongPT {
  const s = buocTai(moc, t);
  const tH = tBuoc(moc, hienTu(p));
  if (t < tH) return {hien: 0, vao: 0, ve: 0, sang: 0, gach: 0, s};
  const vao = lx((t - tH) * fps, fps);
  const hu = p.hieuUngVao || 'fade';
  const ve = hu === 'draw' && tH > 0 ? interpolate(t - tH, [0, 0.9], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;
  const an = so(p.anTuBuoc);
  const ra = an !== null && an > hienTu(p) && t >= tBuoc(moc, an) ? lx((t - tBuoc(moc, an)) * fps, fps, {damping: 20, stiffness: 160, mass: 0.6}) : 0;
  const nm = dsBuoc(p.nhanManhOBuoc);
  const sang = nm.includes(s) ? lx((t - tBuoc(moc, s)) * fps, fps) : 0;
  const gb = dsBuoc(p.gachBoOBuoc);
  const gach = gb.length && s >= gb[0] ? lx((t - tBuoc(moc, gb[0])) * fps, fps, {damping: 15, stiffness: 120, mass: 0.8}) : 0;
  return {hien: Math.min(1, vao * 1.25) * (1 - ra), vao, ve, sang, gach, s};
}

const Cheo: React.FC<{h: Hop; p: number}> = ({h, p}) => (
  <g data-gach-bo stroke={MAU_SKD.sai} strokeWidth={5} strokeLinecap="round">
    <line x1={h.x0} y1={h.y0} x2={h.x0 + (h.x1 - h.x0) * p} y2={h.y0 + (h.y1 - h.y0) * p} />
    <line x1={h.x1} y1={h.y0} x2={h.x1 - (h.x1 - h.x0) * p} y2={h.y0 + (h.y1 - h.y0) * p} />
  </g>
);

const tamHop = (h: Hop) => [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2] as const;
const phong = (h: Hop, k: number) => {
  const [cx, cy] = tamHop(h);
  return `translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})`;
};

const Chu: React.FC<{n: NhanSKD; mau?: string; op?: number}> = ({n, mau = MAU_SKD.chu, op = 1}) => (
  <text data-va-cham="svg_text" x={n.x} y={n.y} fontSize={n.co} fontWeight={800} textAnchor={n.neo} fill={mau} opacity={op}
    stroke={MAU_SKD.nen} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">{n.s}</text>
);

// ───────── vẽ từng loại ─────────
function VePhanTu({p, d, t, fps, moc, nhan, byId}: {p: PhanTuSKD; d: DongPT; t: number; fps: number; moc: number[]; nhan: Map<string, NhanSKD>; byId: Map<string, PhanTuSKD>}) {
  const h = hopPhanTu(p);
  if (!h || d.hien <= 0.001) return null;
  const id = String(p.id || p.loai);
  const mau0 = mauToken(p.mau, p.loai === 'label' ? 'chu' : 'nhan');
  const coGachToan = d.gach > 0 && !(p.loai === 'grid' && (p.o_khoet || []).length);
  const mau = coGachToan ? MAU_SKD.sai : d.sang > 0.01 ? MAU_SKD.ket : mau0;
  const day = 4 + 3 * d.sang;
  const mo = coGachToan ? 0.10 : 0.16 + 0.14 * d.sang;
  const op = d.hien * (coGachToan ? 1 - 0.72 * d.gach : 1);
  const hu = p.hieuUngVao || 'fade';
  const kVao = hu === 'pop' ? 0.7 + 0.3 * d.vao : 1;
  const dyVao = hu === 'slide_out' ? (1 - d.vao) * 26 : 0;
  const k = kVao * (1 + 0.06 * d.sang);
  const n = nhan.get(`${id}:n`);
  const dash = d.ve < 1 ? {pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - d.ve} : {};
  // viền sáng: một nét rộng mờ phía dưới (không filter blur)
  const quang = (el: React.ReactElement) => (d.sang > 0.01 ? React.cloneElement(el, {stroke: MAU_SKD.ket, strokeWidth: day + 12, strokeOpacity: 0.22 * d.sang, fill: 'none'} as never) : null);
  let than: React.ReactNode = null;
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, hh = so(p.h) ?? 0, r = so(p.r) ?? 0;
  switch (p.loai) {
    case 'rect': {
      const el = <rect x={x} y={y} width={w} height={hh} rx={10} fill={mau} fillOpacity={mo} stroke={mau} strokeWidth={day} {...dash} />;
      than = <>{quang(el)}{el}{n ? <Chu n={n} /> : null}</>;
      break;
    }
    case 'circle': {
      const el = <circle cx={x} cy={y} r={r} fill={mau} fillOpacity={mo} stroke={mau} strokeWidth={day} {...dash} />;
      than = <>{quang(el)}{el}{n ? <Chu n={n} /> : null}</>;
      break;
    }
    case 'polygon': {
      const el = <polygon points={diemPoly(p).map((q) => q.join(',')).join(' ')} fill={mau} fillOpacity={mo} stroke={mau} strokeWidth={day} strokeLinejoin="round" {...dash} />;
      than = <>{quang(el)}{el}{n ? <Chu n={n} /> : null}</>;
      break;
    }
    case 'path': {
      const kin = /Z/.test(String(p.d));
      const el = <path d={String(p.d)} fill={kin ? mau : 'none'} fillOpacity={kin ? mo : 0} stroke={mau} strokeWidth={day} strokeLinejoin="round" strokeLinecap="round" {...dash} />;
      than = <>{quang(el)}{el}{n && d.ve > 0.6 ? <Chu n={n} op={interpolate(d.ve, [0.6, 1], [0, 1])} /> : null}</>;
      break;
    }
    case 'line': case 'arrow': {
      const x2 = so(p.x2) ?? x, y2 = so(p.y2) ?? y;
      const ex = x + (x2 - x) * d.ve, ey = y + (y2 - y) * d.ve;
      const g = Math.atan2(y2 - y, x2 - x);
      const el = <line x1={x} y1={y} x2={ex} y2={ey} stroke={mau} strokeWidth={Math.max(day, 5)} strokeLinecap="round" strokeDasharray={coGachToan ? '10 8' : undefined} />;
      than = <>
        {quang(el)}{el}
        {p.loai === 'arrow' && d.ve > 0.15 ? <polygon points={[[ex, ey], [ex - 20 * Math.cos(g - 0.45), ey - 20 * Math.sin(g - 0.45)], [ex - 20 * Math.cos(g + 0.45), ey - 20 * Math.sin(g + 0.45)]].map((q) => q.join(',')).join(' ')} fill={mau} /> : null}
        {n && d.ve > 0.6 ? <Chu n={n} mau={d.sang > 0.01 ? MAU_SKD.ket : MAU_SKD.chu} op={interpolate(d.ve, [0.6, 1], [0, 1])} /> : null}
      </>;
      break;
    }
    case 'label':
      than = n ? <Chu n={n} mau={d.sang > 0.01 ? MAU_SKD.ket : coGachToan ? MAU_SKD.sai : mau0} /> : null;
      break;
    case 'grid': than = <VeLuoi p={p} d={d} t={t} fps={fps} moc={moc} n={n} />; break;
    case 'box_item': than = <VeHop p={p} d={d} t={t} fps={fps} moc={moc} n={n} />; break;
    case 'tree_node': {
      const cha = byId.get(String(p.cha || ''));
      const dCha = cha ? dongPhanTu(cha, moc, t, fps) : null;
      const cx = cha ? so(cha.x) ?? x : x, cy = cha ? so(cha.y) ?? y : y;
      const ve = interpolate(d.vao, [0, 1], [0, 1]);
      const nx = nhan.get(`${id}:xs`);
      than = <>
        {cha && dCha && dCha.hien > 0 ? <line x1={cx} y1={cy} x2={cx + (x - cx) * ve} y2={cy + (y - cy) * ve} stroke={mau} strokeWidth={Math.max(day, 4)} strokeLinecap="round" strokeDasharray={coGachToan ? '10 8' : undefined} strokeOpacity={0.9} /> : null}
        {nx && ve > 0.7 ? <Chu n={nx} mau={d.sang > 0.01 ? MAU_SKD.ket : MAU_SKD.chu} op={interpolate(ve, [0.7, 1], [0, 1])} /> : null}
        <g transform={phong({x0: x - NUT_R, y0: y - NUT_R, x1: x + NUT_R, y1: y + NUT_R}, 0.6 + 0.4 * d.vao)}>
          {d.sang > 0.01 ? <circle cx={x} cy={y} r={NUT_R + 8} fill="none" stroke={MAU_SKD.ket} strokeWidth={6} strokeOpacity={0.3 * d.sang} /> : null}
          <circle cx={x} cy={y} r={NUT_R} fill={mau} fillOpacity={Math.max(mo, 0.25)} stroke={mau} strokeWidth={day} />
        </g>
        {n ? <Chu n={n} /> : null}
      </>;
      // nhánh tree_node không phóng toàn khối (giữ nét nối cha đúng chỗ)
      return <g data-skd={id} opacity={op}>{than}{coGachToan ? <Cheo h={{x0: x - NUT_R, y0: y - NUT_R, x1: x + NUT_R, y1: y + NUT_R}} p={d.gach} /> : null}</g>;
    }
  }
  return (
    <g data-skd={id} opacity={op} transform={`translate(0 ${dyVao}) ${phong(h, k)}`}>
      {than}
      {coGachToan && p.loai !== 'box_item' && p.loai !== 'label' ? <Cheo h={p.loai === 'circle' ? {x0: x - r * 0.7, y0: y - r * 0.7, x1: x + r * 0.7, y1: y + r * 0.7} : h} p={d.gach} /> : null}
    </g>
  );
}

// lưới m×n: ô khoét trượt tách ra ngoài + thu nhỏ + đỏ dần (spring), các ô còn lại đánh số nảy lần lượt
function VeLuoi({p, d, t, fps, moc, n}: {p: PhanTuSKD; d: DongPT; t: number; fps: number; moc: number[]; n?: NhanSKD}) {
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, h = so(p.h) ?? 0;
  const hang = Math.max(1, Math.floor(so(p.hang) ?? 1)), cot = Math.max(1, Math.floor(so(p.cot) ?? 1));
  const cw = w / cot, ch = h / hang;
  const khoet = new Set(dsBuoc(p.o_khoet)), to = new Set(dsBuoc(p.o_to));
  const tSo = tBuoc(moc, Math.max(hienTu(p), Math.floor(so(p.danhSoTuBuoc) ?? hienTu(p))));
  const sang = d.sang;
  const coChu = Math.min(CO_CHU_SKD * 1.25, Math.min(cw, ch) * 0.55);
  const tamX = x + w / 2, tamY = y + h / 2;
  let stt = 0;
  const o = [];
  for (let k = 0; k < hang * cot; k++) {
    const i = Math.floor(k / cot), j = k % cot;
    const ox = x + j * cw, oy = y + i * ch;
    if (khoet.has(k) && d.gach > 0) {
      const g = d.gach;
      const vx = ox + cw / 2 - tamX, vy = oy + ch / 2 - tamY, L = Math.hypot(vx, vy) || 1;
      const dx = (vx / L) * Math.min(cw, ch) * 0.3 * g, dy = (vy / L) * Math.min(cw, ch) * 0.3 * g;
      const hop = {x0: ox, y0: oy, x1: ox + cw, y1: oy + ch};
      o.push(
        <g key={k} data-o-khoet transform={`translate(${dx} ${dy}) ${phong(hop, 1 - 0.2 * g)}`}>
          <rect x={ox} y={oy} width={cw} height={ch} fill={MAU_SKD.sai} fillOpacity={0.12 + 0.2 * g} stroke={MAU_SKD.sai} strokeWidth={3} strokeDasharray="8 6" />
          <Cheo h={{x0: ox + cw * 0.22, y0: oy + ch * 0.22, x1: ox + cw * 0.78, y1: oy + ch * 0.78}} p={g} />
        </g>,
      );
      continue;
    }
    const laTo = to.has(k);
    const mauO = sang > 0.01 || laTo ? MAU_SKD.ket : mauToken(p.mau);
    o.push(<rect key={k} x={ox} y={oy} width={cw} height={ch} fill={mauO} fillOpacity={laTo ? 0.28 : 0.12 + 0.16 * sang} stroke={mauO} strokeWidth={3 + 2 * sang} />);
    if (p.danh_so && !khoet.has(k) && t >= tSo && coChu >= 14) {
      stt++;
      const sp = lx((t - tSo) * fps - 3 * (stt - 1), fps, {damping: 12, stiffness: 160, mass: 0.6});
      if (sp > 0.001) {
        const hop = {x0: ox, y0: oy, x1: ox + cw, y1: oy + ch};
        o.push(
          <g key={`s${k}`} transform={phong(hop, 0.4 + 0.6 * sp)} opacity={Math.min(1, sp * 1.4)}>
            <text data-va-cham="svg_text" x={ox + cw / 2} y={oy + ch / 2 + coChu * 0.36} fontSize={coChu} fontWeight={900} textAnchor="middle" fill={MAU_SKD.ket}
              stroke={MAU_SKD.nen} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">{stt}</text>
          </g>,
        );
      }
    } else if (p.danh_so && !khoet.has(k)) stt++;
  }
  return <>
    {sang > 0.01 ? <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx={6} fill="none" stroke={MAU_SKD.ket} strokeWidth={6} strokeOpacity={0.28 * sang} /> : null}
    {o}
    <rect x={x} y={y} width={w} height={h} fill="none" stroke={sang > 0.01 ? MAU_SKD.ket : mauToken(p.mau)} strokeWidth={4} strokeOpacity={0.9} />
    {n ? <Chu n={n} /> : null}
  </>;
}

// hộp / thẻ / bi thật: nắp bật mở quanh bản lề trái, vật bên trong trồi lên; bị loại -> gạch chéo
function VeHop({p, d, t, fps, moc, n}: {p: PhanTuSKD; d: DongPT; t: number; fps: number; moc: number[]; n?: NhanSKD}) {
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, h = so(p.h) ?? 0;
  const {tt, tu} = trangThaiHop(p, d.s);
  const tDoi = tBuoc(moc, tu);
  const spDoi = tu > 1 ? lx((t - tDoi) * fps, fps, {damping: 13, stiffness: 120, mass: 0.7}) : 1;
  const moRa = tt === 'mo' || tt === 'chon' || tt === 'bi_loai' ? spDoi : 0;
  const chon = tt === 'chon' ? spDoi : 0;
  const loai = (tt === 'bi_loai' ? spDoi : 0) || d.gach;
  const nap = 0.22 * h;
  const mau = loai > 0.01 ? MAU_SKD.sai : chon > 0.01 || d.sang > 0.01 ? MAU_SKD.ket : mauToken(p.mau);
  const day = 4 + 3 * Math.max(chon, d.sang);
  const bi = (p.bi || []).map((b) => String(b).trim().toLowerCase()).filter(Boolean).slice(0, 12);
  const the = (p.the || []).map((c) => (typeof c === 'string' ? {mau: c} : c || {})).slice(0, 6);
  const goc = -62 * moRa;   // nắp bật nghiêng quanh bản lề trái
  const yNap = y + nap * 0.35;
  return <g opacity={1 - 0.72 * loai}>
    {chon > 0.01 || d.sang > 0.01 ? <rect x={x - 8} y={y + nap - 8} width={w + 16} height={h - nap + 16} rx={14} fill="none" stroke={MAU_SKD.ket} strokeWidth={8} strokeOpacity={0.25 * Math.max(chon, d.sang)} /> : null}
    {/* vật bên trong (vẽ trước thân hộp phía trước để như nằm trong lòng hộp) */}
    {moRa > 0.01 && the.length ? the.map((c, k) => {
      const tw = Math.min(46, (w - 20) / the.length - 8), th = (h - nap) * 0.62;
      const cx = x + w / 2 + (k - (the.length - 1) / 2) * (tw + 8);
      const dy = (1 - moRa) * th * 0.7 + 4;
      return <g key={k} opacity={Math.min(1, moRa * 1.5)}>
        <rect x={cx - tw / 2} y={y + nap - th * 0.42 + dy} width={tw} height={th} rx={6} fill={mauToken(c.mau, 'nhan', TOKEN_BI)} stroke={MAU_SKD.nen} strokeWidth={3} />
        {c.nhan ? <text data-va-cham="svg_text" x={cx} y={y + nap - th * 0.42 + dy + th * 0.62} fontSize={Math.min(22, tw * 0.6)} fontWeight={900} textAnchor="middle" fill={MAU_SKD.nen}>{String(c.nhan).slice(0, 2)}</text> : null}
      </g>;
    }) : null}
    <rect x={x} y={y + nap} width={w} height={h - nap} rx={8} fill={MAU_SKD.mat} fillOpacity={0.92} stroke={mau} strokeWidth={day} />
    <rect x={x} y={y + nap} width={w} height={h - nap} rx={8} fill={mau} fillOpacity={0.14} />
    {moRa > 0.01 && bi.length ? (() => {
      const cotBi = Math.max(1, Math.min(bi.length, Math.floor((w - 16) / 30) || 1));
      const rb = Math.min(13, (w - 16) / (cotBi * 2.4));
      return bi.map((b, k) => {
        const i = Math.floor(k / cotBi), j = k % cotBi;
        const cx = x + 8 + rb * 1.2 + j * rb * 2.4, cy = y + h - 8 - rb * 1.2 - i * rb * 2.4 + (1 - moRa) * 14;
        if (cy - rb < y + nap) return null;
        return <circle key={k} cx={cx} cy={cy} r={rb} fill={mauToken(b, 'nhan', TOKEN_BI)} stroke={MAU_SKD.nen} strokeWidth={2} opacity={Math.min(1, moRa * 1.5)} />;
      });
    })() : null}
    {moRa < 0.99 && !the.length ? <text data-va-cham="svg_text" x={x + w / 2} y={y + nap + (h - nap) / 2 + CO_CHU_SKD * 0.4} fontSize={CO_CHU_SKD * 1.2} fontWeight={900} textAnchor="middle" fill={MAU_SKD.chu_mo} opacity={1 - moRa}>?</text> : null}
    {moRa < 0.99 && the.length ? <text data-va-cham="svg_text" x={x + w / 2} y={y + nap + (h - nap) / 2 + CO_CHU_SKD * 0.4} fontSize={CO_CHU_SKD * 1.2} fontWeight={900} textAnchor="middle" fill={MAU_SKD.chu_mo} opacity={1 - moRa}>?</text> : null}
    {/* nắp */}
    <g transform={`rotate(${goc} ${x - 6} ${yNap + nap * 0.65})`}>
      <rect x={x - 6} y={yNap} width={w + 12} height={nap * 0.65} rx={6} fill={MAU_SKD.mat} stroke={mau} strokeWidth={day} />
      <rect x={x + w / 2 - 14} y={yNap - 6} width={28} height={8} rx={3} fill={mau} />
    </g>
    {loai > 0.01 ? <Cheo h={{x0: x, y0: y + nap, x1: x + w, y1: y + h}} p={loai} /> : null}
    {n ? <Chu n={n} mau={chon > 0.01 ? MAU_SKD.ket : MAU_SKD.chu} /> : null}
  </g>;
}

// ───────── khung sân khấu Story Math (tối giản, góc vạch kiểu bản vẽ) ─────────
const KhungSanKhau: React.FC<{rong: number; cao: number}> = ({rong, cao}) => {
  const g = 26;
  return (
    <div data-khung-san-khau-dong style={{position: 'absolute', inset: 0, borderRadius: 26, border: '1.5px solid rgba(92,225,230,0.16)',
      background: 'linear-gradient(180deg, rgba(22,50,74,0.30), rgba(11,26,38,0.18))', pointerEvents: 'none'}}>
      {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([px, py], k) => (
        <div key={k} style={{position: 'absolute', width: g, height: g, left: px ? rong - g - 10 : 10, top: py ? cao - g - 10 : 10,
          borderColor: 'rgba(255,181,71,0.55)', borderStyle: 'solid', borderWidth: `${py ? 0 : 2}px ${px ? 2 : 0}px ${py ? 2 : 0}px ${px ? 0 : 2}px`}} />
      ))}
    </div>
  );
};

export const SanKhauDong: React.FC<{dac: DacTaSKD; t: number; fps: number; rong: number; cao: number; khung?: boolean; dem?: number}> = ({dac, t, fps, rong, cao, khung = true, dem = 30}) => {
  const ds = React.useMemo(() => (dac.phan_tu || []).filter((p) => p && typeof p === 'object' && hopPhanTu(p)), [dac.phan_tu]);
  const byId = React.useMemo(() => new Map(ds.filter((p) => p.id).map((p) => [String(p.id), p])), [ds]);
  const nhanDs = React.useMemo(() => lapNhan(ds), [ds]);
  const nhan = React.useMemo(() => new Map(nhanDs.map((n) => [n.key, n])), [nhanDs]);
  const moc = React.useMemo(() => (dac.moc && dac.moc.length ? dac.moc : [0]), [dac.moc]);
  // auto-fit THEO BƯỚC: hộp bao những gì đang trên sân khấu + lề 6 % -> viewBox cùng tỉ lệ khung (căn giữa trọn chiều rộng);
  // đổi bước thì "camera" trượt mượt giữa 2 hộp bằng spring (tất định)
  const vbBuoc = React.useMemo(() => moc.map((_, k) => {
    const h = hopToanCanh(ds, nhanDs, k + 1);
    const pw = (h.x1 - h.x0) * 0.06 + 12, ph = (h.y1 - h.y0) * 0.06 + 12;
    let x0 = h.x0 - pw, y0 = h.y0 - ph, bw = h.x1 - h.x0 + 2 * pw, bh = h.y1 - h.y0 + 2 * ph;
    const W = rong - 2 * dem, H = cao - 2 * dem;
    // không phóng quá 1,6 lần (hình nhỏ vẫn sắc nét, chữ không thành khổng lồ)
    const k2 = Math.min(1.6, Math.min(W / bw, H / bh));
    const bw2 = W / k2, bh2 = H / k2;
    x0 -= (bw2 - bw) / 2; y0 -= (bh2 - bh) / 2;
    return [x0, y0, bw2, bh2];
  }), [ds, nhanDs, moc, rong, cao, dem]);
  const tHien = dac.hetDe && t < dac.hetDe ? Math.min(t, tBuoc(moc, 2) - 0.01) : t;
  const sNay = buocTai(moc, tHien);
  const uCam = sNay > 1 ? lx((tHien - tBuoc(moc, sNay)) * fps, fps, {damping: 22, stiffness: 90, mass: 0.9}) : 1;
  const vbA = vbBuoc[Math.max(0, sNay - 2)] || vbBuoc[0], vbB = vbBuoc[sNay - 1] || vbBuoc[0];
  const vb = vbB.map((v, k) => (sNay > 1 ? vbA[k] + (v - vbA[k]) * Math.min(1, uCam) : v).toFixed(1)).join(' ');
  return (
    <div data-tu-sinh data-san-khau-dong style={{position: 'absolute', inset: 0}}>
      {khung ? <KhungSanKhau rong={rong} cao={cao} /> : null}
      <svg viewBox={vb} width={rong - 2 * dem} height={cao - 2 * dem} preserveAspectRatio="xMidYMid meet"
        style={{position: 'absolute', left: dem, top: dem, overflow: 'visible', fontFamily: FONT}}>
        {ds.map((p, k) => (
          <VePhanTu key={String(p.id || k)} p={p} d={dongPhanTu(p, moc, tHien, fps)} t={tHien} fps={fps} moc={moc} nhan={nhan} byId={byId} />
        ))}
      </svg>
    </div>
  );
};
