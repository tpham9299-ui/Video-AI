// v104 — SÂN KHẤU ĐỘNG TACTILE 2.5D (phong cách DUY NHẤT của THUC_TE & XAC_SUAT): dựng TRỰC TIẾP đặc tả `sanKhauDong`
// (BP2 `SanKhau.gs lapSanKhauDong_` | tự cứu 0-API `du_phong_t2.cuu_kb_skd`, kiểm định ở `scripts/san_khau_dong.py`) thành SVG động
// theo từng bước giải, chiếm trọn bề rộng T2 (820 px, SAFE_ZONE_TIKTOK). Không người que, không widget cũ.
// Ngôn ngữ thị giác "đồ chơi giấy bìa dưới đèn bàn": nguồn sáng trên-trái, mọi khối có cạnh đáy dày 6–9 px tối hơn ~28 %, mặt trên
// gradient sạch, chỉ sáng 1,5 px dọc mép trên, bóng tiếp đất bằng radialGradient (KHÔNG blur). 6 mô hình thực tế: land_fence,
// cylinder_tank, arch_bridge, route_motion, chart_25d, dim_line.
// Mọi chuyển động tất định: useCurrentFrame() (qua `t`) + spring() + interpolate() + Math.sin(t). CẤM filter làm nhòe / Math.random().
import React from 'react';
import {interpolate, spring} from 'remotion';
import {FONT} from '../theme';

export type MauSKD = string;
export type PhanTuSKD = {
  loai: 'rect' | 'circle' | 'polygon' | 'line' | 'path' | 'arrow' | 'grid' | 'box_item' | 'tree_node' | 'label'
    | 'land_fence' | 'cylinder_tank' | 'arch_bridge' | 'route_motion' | 'chart_25d' | 'dim_line';
  id?: string; x?: number; y?: number; w?: number; h?: number; r?: number; x2?: number; y2?: number;
  d?: string; diem?: number[] | number[][];
  hang?: number; cot?: number; o_khoet?: number[]; o_to?: number[]; danh_so?: boolean; danhSoTuBuoc?: number;
  nhan?: string; mau?: MauSKD; bi?: string[]; the?: (string | {mau?: string; nhan?: string})[];
  trang_thai?: 'dong' | 'mo' | 'bi_loai' | 'chon'; doiTrangThai?: {buoc: number; trang_thai: string}[];
  cha?: string; xac_suat?: string;
  hienTuBuoc?: number; anTuBuoc?: number; nhanManhOBuoc?: number[] | number; gachBoOBuoc?: number[] | number;
  hieuUngVao?: 'fade' | 'pop' | 'slide_out' | 'draw';
  // v104 — mô hình thực tế
  canhRao?: string[]; boSong?: string;
  chatLieu?: 'kim_loai' | 'kinh'; mucNuoc?: number; doiMucNuoc?: {buoc: number; muc: number}[];
  kieuVom?: 'parabol' | 'cau_treo' | 'dia_hinh'; trucDoiXung?: boolean;
  loaiPhuongTien?: 'xe' | 'tau' | 'flycam' | 'diem'; nhanMoc?: string[]; doiViTri?: {buoc: number; vi_tri: number}[];
  kieuBieuDo?: 'cot' | 'duong'; giaTri?: number[]; nhanCot?: string[]; donVi?: string; diemNhan?: number;
  lech?: number;
};
// moc[s-1] = giây bắt đầu trạng thái bước s (moc[0] = 0); hetDe: hết phần đọc đề (giữ trạng thái bước 1)
export type DacTaSKD = {viewBox?: number[]; phan_tu: PhanTuSKD[]; moc: number[]; hetDe?: number; mo_ta?: string};

export const MAU_SKD = {nhan: '#5CE1E6', ket: '#FFB547', cu: '#7C8DA6', chu: '#E9EEF5', chu_mo: '#B8C4D6', mat: '#16324A', nen: '#0B1A26', dung: '#6BE38C', sai: '#FF6B6B'} as const;
// vật liệu Tactile 2.5D (cỏ, đất, gỗ, nước, kim loại, đá, ngọc lam ô đánh số, xám lam phần tử bị loại)
export const VAT_SKD = {co1: '#6EE3A2', co2: '#2C9C64', dat: '#5A3D22', go: '#D9A066', goToi: '#7A4E26', nuoc1: '#67D2F7', nuoc2: '#1D6BA6',
  kim1: '#EEF3FA', kim2: '#7B8DA4', da1: '#D7DEE9', da2: '#8C99AD', ngoc1: '#3FE0C8', ngoc2: '#13958A', loai: '#8FA3BF', duong: '#2B3A4D'} as const;
const TOKEN: Record<string, keyof typeof MAU_SKD> = {cyan: 'nhan', nhan: 'nhan', xanh_duong: 'nhan', vang: 'ket', ket: 'ket', cam: 'ket',
  do: 'sai', sai: 'sai', hong: 'sai', xanh: 'dung', xanh_la: 'dung', dung: 'dung', ngoc: 'dung', xam: 'cu', cu: 'cu', trang: 'chu', chu: 'chu'};
const TOKEN_BI: Record<string, keyof typeof MAU_SKD> = {do: 'sai', xanh: 'nhan', xanh_duong: 'nhan', xanh_la: 'dung', vang: 'ket', trang: 'chu', den: 'cu', xam: 'cu'};
const KY_HIEU_THE: Record<string, string> = {xanh: 'X', xanh_la: 'X', xanh_duong: 'X', do: 'Đ', hong: 'Đ', vang: 'V', trang: 'T', den: 'Đe', xam: 'X'};
export const mauToken = (m: string | undefined, md: keyof typeof MAU_SKD = 'nhan', bang = TOKEN): string => {
  const k = String(m || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (/^#[0-9a-f]{3,8}$/i.test(k)) return k;
  return MAU_SKD[bang[k] || md];
};

// ───────── pha màu (tất định, không thư viện) ─────────
const hex3 = (h: string): [number, number, number] => {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s.slice(0, 6), 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [92, 225, 230];
};
export const tron = (a: string, b: string, k: number): string => {
  const A = hex3(a), B = hex3(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, k))).toString(16).padStart(2, '0')).join('');
};
const toi = (h: string, k: number) => tron(h, '#000000', k);
const sang = (h: string, k: number) => tron(h, '#ffffff', k);

export const CO_CHU_SKD = 26;
const NUT_R = 22;
const VW = 920, VH = 500;
const SONG_DAY = 46;
const DAY_CANH = 8;      // cạnh đáy 2.5D (đơn vị đặc tả ≈ 7 px trên khung 820)
const CHI_SANG = 'rgba(255,255,255,0.35)';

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
const giaTri = (p: PhanTuSKD): number[] => (Array.isArray(p.giaTri) ? p.giaTri.slice(0, 12) : []).map(so).filter((v): v is number => v !== null && v >= 0);
const lechVuong = (p: PhanTuSKD): [number, number] => {
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, x2 = so(p.x2) ?? 0, y2 = so(p.y2) ?? 0, l = so(p.lech) ?? 0;
  const L = Math.hypot(x2 - x, y2 - y) || 1;
  return [(-(y2 - y) / L) * l, ((x2 - x) / L) * l];
};
const CANH_RAO = ['tren', 'duoi', 'trai', 'phai'];

type Hop = {x0: number; y0: number; x1: number; y1: number};
const baoDiem = (pts: [number, number][]): Hop => ({x0: Math.min(...pts.map((q) => q[0])), y0: Math.min(...pts.map((q) => q[1])), x1: Math.max(...pts.map((q) => q[0])), y1: Math.max(...pts.map((q) => q[1]))});
export function hopPhanTu(p: PhanTuSKD): Hop | null {
  const x = so(p.x), y = so(p.y), w = so(p.w), h = so(p.h), r = so(p.r);
  switch (p.loai) {
    case 'rect': case 'grid': case 'box_item':
      // box_item: chừa khoảng nắp bật + thẻ trồi phía trên (camera căn giữa CẢ hộp đang mở)
      return x !== null && y !== null && w && h ? {x0: x - (p.loai === 'box_item' ? 8 : 0), y0: y - (p.loai === 'box_item' ? h * 0.3 : 0), x1: x + w + (p.loai === 'box_item' ? 14 : 0), y1: y + h + (p.loai === 'grid' ? DAY_CANH : 0)} : null;
    case 'circle': return x !== null && y !== null && r ? {x0: x - r, y0: y - r, x1: x + r, y1: y + r} : null;
    case 'tree_node': return x !== null && y !== null ? {x0: x - NUT_R, y0: y - NUT_R, x1: x + NUT_R, y1: y + NUT_R} : null;
    case 'line': case 'arrow': {
      const x2 = so(p.x2), y2 = so(p.y2);
      return x !== null && y !== null && x2 !== null && y2 !== null ? {x0: Math.min(x, x2), y0: Math.min(y, y2), x1: Math.max(x, x2), y1: Math.max(y, y2)} : null;
    }
    case 'polygon': case 'path': {
      const pts = p.loai === 'polygon' ? diemPoly(p) : diemPath(String(p.d || ''));
      if (pts.length < 2) return null;
      return baoDiem(pts);
    }
    case 'label': return x !== null && y !== null && p.nhan ? {x0: x - rongChu(p.nhan) / 2, y0: y - CO_CHU_SKD, x1: x + rongChu(p.nhan) / 2, y1: y + 6} : null;
    case 'land_fence': {
      const pl = diemPoly(p);
      const h0 = pl.length >= 3 ? baoDiem(pl) : x !== null && y !== null && w && h ? {x0: x, y0: y, x1: x + w, y1: y + h} : null;
      if (!h0) return null;
      const s = String(p.boSong || '');
      if (s === 'tren') h0.y0 -= SONG_DAY; else if (s === 'duoi') h0.y1 += SONG_DAY; else if (s === 'trai') h0.x0 -= SONG_DAY; else if (s === 'phai') h0.x1 += SONG_DAY;
      return {...h0, y1: h0.y1 + DAY_CANH};
    }
    case 'cylinder_tank': case 'arch_bridge':
      return x !== null && y !== null && w && h ? {x0: x, y0: y, x1: x + w, y1: y + h} : null;
    case 'chart_25d':
      return x !== null && y !== null && w && h && giaTri(p).length ? {x0: x, y0: y, x1: x + w, y1: y + h} : null;
    case 'route_motion': {
      const pts = diemPoly(p);
      if (pts.length < 2) return null;
      const b = baoDiem(pts);
      return {x0: b.x0 - 16, y0: b.y0 - 34, x1: b.x1 + 16, y1: b.y1 + 16};
    }
    case 'dim_line': {
      const x2 = so(p.x2), y2 = so(p.y2);
      if (x === null || y === null || x2 === null || y2 === null || (x === x2 && y === y2)) return null;
      const [dx, dy] = lechVuong(p);
      return baoDiem([[x, y], [x2, y2], [x + dx, y + dy], [x2 + dx, y2 + dy]]);
    }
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
// hộp chữ gồm cả thẻ pill bao quanh (đệm 0,45 cỡ chữ mỗi bên)
const hopNhan = (n: NhanSKD): Hop => {
  const w = rongChu(n.s, n.co);
  const x0 = n.neo === 'start' ? n.x : n.x - w / 2;
  const dem = n.codinh ? 4 : n.co * 0.45 + 2;
  return {x0: x0 - dem, y0: n.y - n.co * (n.codinh ? 0.95 : 1.08), x1: x0 + w + dem, y1: n.y + n.co * (n.codinh ? 0.3 : 0.42)};
};
export const giaoNhau = (a: Hop, b: Hop) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const CO_THUOC = 22;

export function lapNhan(ds: PhanTuSKD[]): NhanSKD[] {
  const byId = new Map(ds.filter((p) => p.id).map((p) => [String(p.id), p]));
  const ra: NhanSKD[] = [];
  ds.forEach((p, i) => {
    const id = String(p.id || `${p.loai}${i}`);
    const nhan = String(p.nhan || '').trim().slice(0, 24);
    const h = hopPhanTu(p);
    if (!h) return;
    const [tu, den] = khoangHien(p);
    const add = (k: string, x: number, y: number, s: string, codinh: boolean, neo: 'middle' | 'start' = 'middle', alt?: [number, number][], co = CO_CHU_SKD) => ra.push({key: `${id}:${k}`, id, x, y, s, co, neo, codinh, tu, den, alt});
    const x = so(p.x) ?? 0, y = so(p.y) ?? 0;
    if (p.loai === 'label' && nhan) add('n', x, y, nhan, false);
    else if ((p.loai === 'rect' || p.loai === 'circle' || p.loai === 'polygon') && nhan) add('n', (h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2 + CO_CHU_SKD * 0.35, nhan, true);
    else if (p.loai === 'arrow' && nhan) {
      // mũi tên cong: nhãn đặt PHÍA LỒI, vượt khỏi đỉnh cung (không nằm đè lên thân mũi tên)
      const x2 = so(p.x2) ?? x, y2 = so(p.y2) ?? y, L = Math.hypot(x2 - x, y2 - y) || 1;
      const nx = -(y2 - y) / L, ny = (x2 - x) / L, mx = (x + x2) / 2, my = (y + y2) / 2;
      const ra1 = 0.09 * L + CO_CHU_SKD * 0.9 + 10 + Math.abs(nx) * rongChu(nhan) * 0.5;
      add('n', mx + nx * ra1, my + ny * ra1 + CO_CHU_SKD * 0.35, nhan, false, 'middle', [[mx - nx * (CO_CHU_SKD + 10), my - ny * (CO_CHU_SKD + 10) + CO_CHU_SKD * 0.35]]);
    }
    else if (p.loai === 'line' && nhan) {
      // nhãn cạnh: trên nét, không được thì DƯỚI nét (không bao giờ đè lên chính nét)
      const mx = (x + (so(p.x2) ?? x)) / 2, my = (y + (so(p.y2) ?? y)) / 2;
      add('n', mx, my - 16, nhan, false, 'middle', [[mx, my + CO_CHU_SKD + 14]]);
    }
    else if (p.loai === 'path' && nhan) add('n', (h.x0 + h.x1) / 2, h.y0 > CO_CHU_SKD + 12 ? h.y0 - 14 : h.y1 + CO_CHU_SKD + 6, nhan, false);
    else if (p.loai === 'grid' && nhan) add('n', (h.x0 + h.x1) / 2, h.y0 > CO_CHU_SKD + 14 ? h.y0 - 16 : h.y1 + CO_CHU_SKD + 8, nhan, false);
    else if (p.loai === 'box_item' && nhan) add('n', (h.x0 + h.x1) / 2 - 3, h.y1 + CO_CHU_SKD + 12, nhan, false);
    else if ((p.loai === 'land_fence' || p.loai === 'cylinder_tank') && nhan) {
      const w = so(p.w) ?? 0, hh = so(p.h) ?? 0;
      add('n', x + w / 2, y + hh / 2 + CO_CHU_SKD * 0.35, nhan, true);
    }
    else if ((p.loai === 'arch_bridge' || p.loai === 'chart_25d') && nhan) add('n', (h.x0 + h.x1) / 2, h.y0 > CO_CHU_SKD + 14 ? h.y0 - 14 : h.y1 + CO_CHU_SKD + 8, nhan, false);
    else if (p.loai === 'route_motion') {
      const pts = diemPoly(p);
      (p.nhanMoc || []).slice(0, pts.length).forEach((m, k) => { if (String(m || '').trim()) add(`m${k}`, pts[k][0], pts[k][1] - 26, String(m).trim().slice(0, 8), false, 'middle', [[pts[k][0], pts[k][1] + CO_CHU_SKD + 22]]); });
    }
    else if (p.loai === 'dim_line' && nhan) {
      const [dx, dy] = lechVuong(p);
      const mx = (x + (so(p.x2) ?? x)) / 2 + dx, my = (y + (so(p.y2) ?? y)) / 2 + dy;
      add('n', mx, my + CO_THUOC * 0.36, nhan, true, 'middle', undefined, CO_THUOC);
    }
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
  // vật cản: chữ cố định (số trong ô, nhãn nút, thước đo) + hộp các hình đặc (nới thêm phần ô khoét bật ra);
  // chỉ tránh va giữa những thứ CÙNG HIỆN ở ít nhất một bước
  const daDat: NhanSKD[] = ra.filter((n) => n.codinh);
  const hinh = ds.flatMap((p) => {
    if (!['grid', 'box_item', 'rect', 'circle', 'polygon', 'tree_node', 'land_fence', 'cylinder_tank', 'chart_25d'].includes(p.loai)) return [];
    const h = hopPhanTu(p);
    if (!h) return [];
    const [tu, den] = khoangHien(p);
    const no = p.loai === 'grid' && (p.o_khoet || []).length ? Math.min((h.x1 - h.x0) / Math.max(1, so(p.cot) ?? 1), (h.y1 - h.y0) / Math.max(1, so(p.hang) ?? 1)) * 0.3 + 10 : 4;
    return [{h: {x0: h.x0 - no, y0: h.y0 - no, x1: h.x1 + no, y1: h.y1 + no}, tu, den, id: String(p.id || '')}];
  });
  const va = (c: NhanSKD) => daDat.some((m) => cungHien(m, c) && giaoNhau(hopNhan(m), hopNhan(c)))
    || hinh.some((o) => o.id !== c.id && cungHien(o, c) && giaoNhau(o.h, hopNhan(c)));
  for (const n of ra) {
    if (n.codinh) continue;
    const goc = {x: n.x, y: n.y};
    const thu = [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [0, -2], [0, 2], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -3], [0, 3], [2, 0], [-2, 0]];
    const ung: [number, number][] = [[goc.x, goc.y], ...(n.alt || [])];
    thu.slice(1).forEach(([kx, ky]) => ung.push([goc.x + kx * (rongChu(n.s) / 2 + 16), goc.y + ky * (n.co + 14)]));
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
  const sangB = nm.includes(s) ? lx((t - tBuoc(moc, s)) * fps, fps) : 0;
  const gb = dsBuoc(p.gachBoOBuoc);
  const gach = gb.length && s >= gb[0] ? lx((t - tBuoc(moc, gb[0])) * fps, fps, {damping: 15, stiffness: 120, mass: 0.8}) : 0;
  return {hien: Math.min(1, vao * 1.25) * (1 - ra), vao, ve, sang: sangB, gach, s};
}
// giá trị số đổi theo bước (mực nước / vị trí phương tiện): lò xo giữa giá trị cũ và mới
function giaTriTheoBuoc(ds: {buoc: number; v: number}[], md: number, moc: number[], t: number, fps: number): number {
  const s = buocTai(moc, t);
  let cu = md, moi = md, tu = 0;
  [...ds].filter((d) => Number.isFinite(d.buoc) && Number.isFinite(d.v)).sort((a, b) => a.buoc - b.buoc).forEach((d) => {
    if (d.buoc <= s) { cu = moi; moi = d.v; tu = d.buoc; }
  });
  if (!tu || tu <= 1) return Math.max(0, Math.min(1, moi));
  const u = lx((t - tBuoc(moc, tu)) * fps, fps, {damping: 16, stiffness: 70, mass: 1});
  return Math.max(0, Math.min(1, cu + (moi - cu) * u));
}

const tamHop = (h: Hop) => [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2] as const;
const phong = (h: Hop, k: number) => {
  const [cx, cy] = tamHop(h);
  return `translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})`;
};

// ───────── nguyên liệu dùng chung ─────────
type Ctx = {idp: string; t: number; fps: number; moc: number[]};
const Cheo: React.FC<{h: Hop; p: number; mau?: string; day?: number}> = ({h, p, mau = MAU_SKD.sai, day = 5}) => (
  <g data-gach-bo stroke={mau} strokeWidth={day} strokeLinecap="round" strokeOpacity={0.92}>
    <line x1={h.x0} y1={h.y0} x2={h.x0 + (h.x1 - h.x0) * p} y2={h.y0 + (h.y1 - h.y0) * p} />
    <line x1={h.x1} y1={h.y0} x2={h.x1 - (h.x1 - h.x0) * p} y2={h.y0 + (h.y1 - h.y0) * p} />
  </g>
);
// bóng tiếp đất: elip radialGradient đen -> trong suốt (không blur)
const BongDat: React.FC<{cx: number; cy: number; rx: number; ry?: number; idp: string; op?: number}> = ({cx, cy, rx, ry = 12, idp, op = 1}) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${idp}-bong)`} opacity={op} />
);
// gradient mặt trên: sáng trên-trái -> sẫm dưới-phải
const GradMat: React.FC<{id: string; mau: string; dam?: number}> = ({id, mau, dam = 0}) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor={sang(mau, 0.22 - dam * 0.1)} />
    <stop offset="0.55" stopColor={mau} />
    <stop offset="1" stopColor={toi(mau, 0.22 + dam * 0.1)} />
  </linearGradient>
);
// vệt sáng quét chéo cho phần tử đang được nhấn (shimmer theo t, clip theo hộp)
const Shimmer: React.FC<{h: Hop; ctx: Ctx; id: string; u: number; r?: number}> = ({h, ctx, id, u, r = 10}) => {
  if (u <= 0.01) return null;
  const ph = ((ctx.t * 0.55) % 1.4) - 0.2;
  return <g opacity={u} pointerEvents="none">
    <defs>
      <linearGradient id={`${id}-sh`} x1={ph - 0.25} y1={0} x2={ph + 0.25} y2={1}>
        <stop offset="0" stopColor="#ffffff" stopOpacity={0} />
        <stop offset="0.5" stopColor="#ffffff" stopOpacity={0.26} />
        <stop offset="1" stopColor="#ffffff" stopOpacity={0} />
      </linearGradient>
      <clipPath id={`${id}-shc`}><rect x={h.x0} y={h.y0} width={h.x1 - h.x0} height={h.y1 - h.y0} rx={r} /></clipPath>
    </defs>
    <rect x={h.x0} y={h.y0} width={h.x1 - h.x0} height={h.y1 - h.y0} fill={`url(#${id}-sh)`} clipPath={`url(#${id}-shc)`} />
  </g>;
};
// khối phẳng 2.5D: bóng đất + cạnh đáy dày + mặt gradient + chỉ sáng mép trên + viền
const Khoi: React.FC<{x: number; y: number; w: number; h: number; rx?: number; mau: string; id: string; idp: string; vien?: string; dayVien?: number; day?: number; bong?: boolean; mo?: number}> = (
  {x, y, w, h, rx = 10, mau, id, idp, vien, dayVien = 3, day = DAY_CANH, bong = true, mo = 1}) => (
  <g opacity={mo}>
    <defs><GradMat id={`${id}-m`} mau={mau} /></defs>
    {bong ? <BongDat cx={x + w / 2 + 6} cy={y + h + day + 4} rx={w * 0.56} ry={Math.max(8, h * 0.06)} idp={idp} /> : null}
    <rect x={x} y={y + day} width={w} height={h} rx={rx} fill={toi(mau, 0.3)} />
    <rect x={x} y={y} width={w} height={h} rx={rx} fill={`url(#${id}-m)`} stroke={vien || sang(mau, 0.25)} strokeWidth={dayVien} />
    <line x1={x + rx} y1={y + 1.6} x2={x + w - rx} y2={y + 1.6} stroke={CHI_SANG} strokeWidth={1.5} strokeLinecap="round" />
  </g>
);
// nhãn: thẻ pill bo tròn tương phản cao (nhãn tự do) | chữ có viền chìm (nhãn nằm trong hình)
const Chu: React.FC<{n: NhanSKD; mau?: string; op?: number; pill?: boolean}> = ({n, mau = MAU_SKD.chu, op = 1, pill}) => {
  const coPill = pill ?? !n.codinh;
  if (!coPill) {
    return <text data-va-cham="svg_text" x={n.x} y={n.y} fontSize={n.co} fontWeight={800} textAnchor={n.neo} fill={mau} opacity={op}
      stroke={MAU_SKD.nen} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">{n.s}</text>;
  }
  const w = rongChu(n.s, n.co) + n.co * 0.9, hh = n.co * 1.42;
  const x0 = n.neo === 'start' ? n.x - n.co * 0.45 : n.x - w / 2;
  return <g opacity={op}>
    <rect x={x0} y={n.y - n.co * 0.98} width={w} height={hh} rx={hh / 2} fill="rgba(8,18,30,0.9)" stroke={mau} strokeOpacity={0.55} strokeWidth={1.6} />
    <line x1={x0 + hh / 2} y1={n.y - n.co * 0.98 + 1.4} x2={x0 + w - hh / 2} y2={n.y - n.co * 0.98 + 1.4} stroke="rgba(255,255,255,0.18)" strokeWidth={1.2} />
    <text data-va-cham="svg_text" x={n.x} y={n.y} fontSize={n.co} fontWeight={800} textAnchor={n.neo} fill={mau}>{n.s}</text>
  </g>;
};

// ───────── vẽ từng loại ─────────
type VeProps = {p: PhanTuSKD; d: DongPT; ctx: Ctx; nhan: Map<string, NhanSKD>; byId: Map<string, PhanTuSKD>};
function VePhanTu({p, d, ctx, nhan, byId}: VeProps) {
  const h = hopPhanTu(p);
  if (!h || d.hien <= 0.001) return null;
  const {t, fps, moc, idp} = ctx;
  const id = String(p.id || p.loai);
  const uid = `${idp}-${id.replace(/[^A-Za-z0-9_-]/g, '_')}`;
  const mau0 = mauToken(p.mau, p.loai === 'label' ? 'chu' : 'nhan');
  const coGachToan = d.gach > 0 && !(p.loai === 'grid' && (p.o_khoet || []).length);
  // phần tử bị loại: tông XÁM LAM rõ viền (không đỏ chói, không mờ biến mất)
  const mau = coGachToan ? tron(mau0, VAT_SKD.loai, d.gach) : d.sang > 0.01 ? tron(mau0, MAU_SKD.ket, Math.min(1, d.sang)) : mau0;
  // box_item tự xử lý độ mờ khi bị loại (thân ~0,55, nhãn rõ) -> không nhân đôi độ mờ ở lớp ngoài
  const op = d.hien * (coGachToan && p.loai !== 'box_item' ? 1 - 0.48 * d.gach : 1);
  const hu = p.hieuUngVao || 'fade';
  const kVao = hu === 'pop' ? 0.7 + 0.3 * d.vao : 1;
  const dyVao = hu === 'slide_out' ? (1 - d.vao) * 26 : 0;
  const k = kVao * (1 + 0.04 * d.sang);
  const n = nhan.get(`${id}:n`);
  const dash = d.ve < 1 ? {pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - d.ve} : {};
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, hh = so(p.h) ?? 0, r = so(p.r) ?? 0;
  // quầng nhấn: nét rộng mờ dưới hình (không blur)
  const quang = (el: React.ReactElement) => (d.sang > 0.01 ? React.cloneElement(el, {stroke: MAU_SKD.ket, strokeWidth: 16, strokeOpacity: 0.2 * d.sang, fill: 'none', key: 'q'} as never) : null);
  let than: React.ReactNode = null;
  switch (p.loai) {
    case 'rect': {
      than = <>
        {quang(<rect x={x - 4} y={y - 4} width={w + 8} height={hh + DAY_CANH + 8} rx={14} />)}
        <Khoi x={x} y={y} w={w} h={hh} mau={tron(mau, MAU_SKD.mat, 0.45)} vien={mau} id={uid} idp={idp} />
        <Shimmer h={{x0: x, y0: y, x1: x + w, y1: y + hh}} ctx={ctx} id={uid} u={d.sang} />
        {n ? <Chu n={n} /> : null}
      </>;
      break;
    }
    case 'circle': {
      than = <>
        <defs>
          <radialGradient id={`${uid}-c`} cx="0.36" cy="0.32" r="0.75">
            <stop offset="0" stopColor={sang(mau, 0.55)} />
            <stop offset="0.45" stopColor={mau} />
            <stop offset="1" stopColor={toi(mau, 0.55)} />
          </radialGradient>
        </defs>
        <BongDat cx={x + r * 0.15} cy={y + r + 6} rx={r * 0.9} ry={Math.max(5, r * 0.22)} idp={idp} />
        {quang(<circle cx={x} cy={y} r={r + 4} />)}
        <circle cx={x} cy={y} r={r} fill={`url(#${uid}-c)`} fillOpacity={0.9} stroke={sang(mau, 0.2)} strokeWidth={2.5} {...dash} />
        <ellipse cx={x - r * 0.32} cy={y - r * 0.38} rx={r * 0.28} ry={r * 0.16} fill="#ffffff" opacity={0.35} />
        {n ? <Chu n={n} /> : null}
      </>;
      break;
    }
    case 'polygon': {
      const pts = diemPoly(p).map((q) => q.join(',')).join(' ');
      const ptsDay = diemPoly(p).map((q) => `${q[0]},${q[1] + DAY_CANH}`).join(' ');
      than = <>
        <defs><GradMat id={`${uid}-m`} mau={tron(mau, MAU_SKD.mat, 0.4)} /></defs>
        <BongDat cx={(h.x0 + h.x1) / 2 + 6} cy={h.y1 + DAY_CANH + 4} rx={(h.x1 - h.x0) * 0.5} idp={idp} />
        <polygon points={ptsDay} fill={toi(mau, 0.62)} strokeLinejoin="round" />
        {quang(<polygon points={pts} />)}
        <polygon points={pts} fill={`url(#${uid}-m)`} stroke={mau} strokeWidth={3 + 2 * d.sang} strokeLinejoin="round" {...dash} />
        {n ? <Chu n={n} /> : null}
      </>;
      break;
    }
    case 'path': {
      const kin = /Z/.test(String(p.d));
      than = <>
        {kin ? <defs><GradMat id={`${uid}-m`} mau={tron(mau, MAU_SKD.mat, 0.4)} /></defs> : null}
        <path d={String(p.d)} transform="translate(0 4)" fill={kin ? toi(mau, 0.62) : 'none'} stroke={toi(mau, 0.55)} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" {...dash} />
        {quang(<path d={String(p.d)} />)}
        <path d={String(p.d)} fill={kin ? `url(#${uid}-m)` : 'none'} stroke={mau} strokeWidth={4.5 + 2 * d.sang} strokeLinejoin="round" strokeLinecap="round" {...dash} />
        {n && d.ve > 0.6 ? <Chu n={n} op={interpolate(d.ve, [0.6, 1], [0, 1])} /> : null}
      </>;
      break;
    }
    case 'line': case 'arrow': {
      const x2 = so(p.x2) ?? x, y2 = so(p.y2) ?? y;
      const L = Math.hypot(x2 - x, y2 - y) || 1;
      if (p.loai === 'line') {
        const ex = x + (x2 - x) * d.ve, ey = y + (y2 - y) * d.ve;
        than = <>
          <line x1={x} y1={y + 3.5} x2={ex} y2={ey + 3.5} stroke={toi(mau, 0.6)} strokeWidth={7} strokeLinecap="round" />
          {quang(<line x1={x} y1={y} x2={ex} y2={ey} />)}
          <line x1={x} y1={y} x2={ex} y2={ey} stroke={mau} strokeWidth={5 + 2 * d.sang} strokeLinecap="round" strokeDasharray={coGachToan ? '10 8' : undefined} />
          {n && d.ve > 0.6 ? <Chu n={n} mau={d.sang > 0.01 ? MAU_SKD.ket : MAU_SKD.chu} op={interpolate(d.ve, [0.6, 1], [0, 1])} /> : null}
        </>;
      } else {
        // mũi tên CONG Bézier (bậc 2, lệch 18 % độ dài) — đầu mũi tên theo tiếp tuyến cuối
        const cx = (x + x2) / 2 - ((y2 - y) / L) * L * 0.18, cy = (y + y2) / 2 + ((x2 - x) / L) * L * 0.18;
        const u = d.ve;
        const bx = (s: number) => (1 - s) * (1 - s) * x + 2 * (1 - s) * s * cx + s * s * x2;
        const by = (s: number) => (1 - s) * (1 - s) * y + 2 * (1 - s) * s * cy + s * s * y2;
        const ex = bx(u), ey = by(u);
        const tx = 2 * (1 - u) * (cx - x) + 2 * u * (x2 - cx), ty = 2 * (1 - u) * (cy - y) + 2 * u * (y2 - cy);
        const g = Math.atan2(ty, tx);
        const dP = `M ${x} ${y} Q ${cx} ${cy} ${x2} ${y2}`;
        than = <>
          <path d={dP} fill="none" stroke={toi(mau, 0.6)} strokeWidth={7} strokeLinecap="round" transform="translate(0 3)" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - u} />
          <path d={dP} fill="none" stroke={mau} strokeWidth={5 + 2 * d.sang} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - u} />
          {u > 0.15 ? <polygon points={[[ex + 6 * Math.cos(g), ey + 6 * Math.sin(g)], [ex - 18 * Math.cos(g - 0.5), ey - 18 * Math.sin(g - 0.5)], [ex - 18 * Math.cos(g + 0.5), ey - 18 * Math.sin(g + 0.5)]].map((q) => q.join(',')).join(' ')} fill={mau} stroke={toi(mau, 0.4)} strokeWidth={1.5} strokeLinejoin="round" /> : null}
          {n && u > 0.6 ? <Chu n={n} mau={d.sang > 0.01 ? MAU_SKD.ket : MAU_SKD.chu} op={interpolate(u, [0.6, 1], [0, 1])} /> : null}
        </>;
      }
      break;
    }
    case 'label':
      than = n ? <Chu n={n} mau={d.sang > 0.01 ? MAU_SKD.ket : coGachToan ? VAT_SKD.loai : mau0} /> : null;
      if (n && d.sang > 0.01) {
        const w2 = rongChu(n.s, n.co) + n.co * 0.9;
        than = <>{than}<Shimmer h={{x0: n.x - w2 / 2, y0: n.y - n.co * 0.98, x1: n.x + w2 / 2, y1: n.y + n.co * 0.44}} ctx={ctx} id={uid} u={d.sang} r={n.co * 0.7} /></>;
      }
      break;
    case 'grid': than = <VeLuoi p={p} d={d} ctx={ctx} n={n} uid={uid} />; break;
    case 'box_item': than = <VeHop p={p} d={d} ctx={ctx} n={n} uid={uid} />; break;
    case 'land_fence': than = <VeVuon p={p} d={d} ctx={ctx} n={n} uid={uid} />; break;
    case 'cylinder_tank': than = <VeTru p={p} d={d} ctx={ctx} n={n} uid={uid} />; break;
    case 'arch_bridge': than = <VeVom p={p} d={d} ctx={ctx} n={n} uid={uid} />; break;
    case 'route_motion': than = <VeTuyen p={p} d={d} ctx={ctx} nhan={nhan} uid={uid} />; break;
    case 'chart_25d': than = <VeBieuDo p={p} d={d} ctx={ctx} n={n} uid={uid} />; break;
    case 'dim_line': than = <VeThuoc p={p} d={d} n={n} />; break;
    case 'tree_node': {
      const cha = byId.get(String(p.cha || ''));
      const dCha = cha ? dongPhanTu(cha, moc, t, fps) : null;
      const cx = cha ? so(cha.x) ?? x : x, cy = cha ? so(cha.y) ?? y : y;
      const ve = interpolate(d.vao, [0, 1], [0, 1]);
      const nx = nhan.get(`${id}:xs`);
      than = <>
        <defs>
          <radialGradient id={`${uid}-c`} cx="0.36" cy="0.32" r="0.75">
            <stop offset="0" stopColor={sang(mau, 0.5)} /><stop offset="0.5" stopColor={tron(mau, MAU_SKD.mat, 0.25)} /><stop offset="1" stopColor={toi(mau, 0.6)} />
          </radialGradient>
        </defs>
        {cha && dCha && dCha.hien > 0 ? <>
          <line x1={cx} y1={cy + 3} x2={cx + (x - cx) * ve} y2={cy + (y - cy) * ve + 3} stroke={toi(mau, 0.6)} strokeWidth={7} strokeLinecap="round" />
          <line x1={cx} y1={cy} x2={cx + (x - cx) * ve} y2={cy + (y - cy) * ve} stroke={mau} strokeWidth={4.5 + 2 * d.sang} strokeLinecap="round" strokeDasharray={coGachToan ? '10 8' : undefined} />
        </> : null}
        {nx && ve > 0.7 ? <Chu n={nx} mau={d.sang > 0.01 ? MAU_SKD.ket : MAU_SKD.chu} op={interpolate(ve, [0.7, 1], [0, 1])} /> : null}
        <g transform={phong({x0: x - NUT_R, y0: y - NUT_R, x1: x + NUT_R, y1: y + NUT_R}, 0.6 + 0.4 * d.vao)}>
          {d.sang > 0.01 ? <circle cx={x} cy={y} r={NUT_R + 9} fill="none" stroke={MAU_SKD.ket} strokeWidth={6} strokeOpacity={0.3 * d.sang} /> : null}
          <ellipse cx={x + 3} cy={y + NUT_R + 4} rx={NUT_R * 0.9} ry={6} fill={`url(#${idp}-bong)`} />
          <circle cx={x} cy={y + 4} r={NUT_R} fill={toi(mau, 0.55)} />
          <circle cx={x} cy={y} r={NUT_R} fill={`url(#${uid}-c)`} stroke={sang(mau, 0.15)} strokeWidth={2.5} />
          <ellipse cx={x - 7} cy={y - 9} rx={7} ry={4} fill="#ffffff" opacity={0.32} />
        </g>
        {n ? <Chu n={n} /> : null}
      </>;
      // nhánh tree_node không phóng toàn khối (giữ nét nối cha đúng chỗ)
      return <g data-skd={id} opacity={op}>{than}{coGachToan ? <Cheo h={{x0: x - NUT_R, y0: y - NUT_R, x1: x + NUT_R, y1: y + NUT_R}} p={d.gach} /> : null}</g>;
    }
  }
  const coCheoRieng = ['box_item', 'label', 'grid', 'dim_line', 'route_motion'].includes(p.loai);
  return (
    <g data-skd={id} opacity={op} transform={`translate(0 ${dyVao}) ${phong(h, k)}`}>
      {than}
      {coGachToan && !coCheoRieng ? <Cheo h={p.loai === 'circle' ? {x0: x - r * 0.7, y0: y - r * 0.7, x1: x + r * 0.7, y1: y + r * 0.7} : h} p={d.gach} /> : null}
    </g>
  );
}

type VeCon = {p: PhanTuSKD; d: DongPT; ctx: Ctx; n?: NhanSKD; uid: string};

// lưới m×n 2.5D: tấm bìa dày, ô khoét TÁCH TRƯỢT ra 12–18 đơn vị theo hướng góc + xoay 6–10° (spring), để lại lỗ khoét viền đứt;
// ô còn lại đánh số trên nền ngọc lam với chữ số trong huy hiệu tròn, nảy lần lượt
function VeLuoi({p, d, ctx, n, uid}: VeCon) {
  const {t, fps, moc, idp} = ctx;
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, h = so(p.h) ?? 0;
  const hang = Math.max(1, Math.floor(so(p.hang) ?? 1)), cot = Math.max(1, Math.floor(so(p.cot) ?? 1));
  const cw = w / cot, ch = h / hang;
  const khoet = new Set(dsBuoc(p.o_khoet)), to = new Set(dsBuoc(p.o_to));
  const tSo = tBuoc(moc, Math.max(hienTu(p), Math.floor(so(p.danhSoTuBuoc) ?? hienTu(p))));
  const sangU = d.sang;
  const mauG = mauToken(p.mau);
  const coSo = Math.min(CO_CHU_SKD * 1.05, Math.min(cw, ch) * 0.36);
  const tamX = x + w / 2, tamY = y + h / 2;
  const dayL = Math.max(4, Math.min(DAY_CANH, Math.min(cw, ch) * 0.12));
  let stt = 0;
  const nen: React.ReactNode[] = [], o: React.ReactNode[] = [], bay: React.ReactNode[] = [];
  const mauO = tron(mauG, MAU_SKD.mat, 0.42);
  for (let k = 0; k < hang * cot; k++) {
    const i = Math.floor(k / cot), j = k % cot;
    const ox = x + j * cw, oy = y + i * ch;
    if (khoet.has(k) && d.gach > 0) {
      const g = d.gach;
      const vx = ox + cw / 2 - tamX, vy = oy + ch / 2 - tamY, L = Math.hypot(vx, vy) || 1;
      const dd = Math.max(5, Math.min(18, Math.min(cw, ch) * 0.17)) * g;   // 12–18 đơn vị với ô thường, co theo ô tí hon
      const xoay = (vx * vy >= 0 ? 1 : -1) * (Math.min(cw, ch) >= 50 ? 8 : 6) * g;
      const hop = {x0: ox, y0: oy, x1: ox + cw, y1: oy + ch};
      // lỗ khoét ở chỗ cũ: lòng tối + viền cắt đứt nét
      nen.push(<rect key={`l${k}`} data-lo-khoet x={ox + 2} y={oy + 2} width={cw - 4} height={ch - 4} rx={3} fill="#050B12" fillOpacity={0.55 * g} stroke={MAU_SKD.sai} strokeOpacity={0.85} strokeWidth={2.5} strokeDasharray="7 6" />);
      bay.push(
        <g key={k} data-o-khoet transform={`translate(${(vx / L) * dd} ${(vy / L) * dd}) rotate(${xoay} ${ox + cw / 2} ${oy + ch / 2}) ${phong(hop, 1 - 0.12 * g)}`}>
          <BongDat cx={ox + cw / 2 + 4} cy={oy + ch + dayL + 3} rx={cw * 0.5} ry={Math.max(4, ch * 0.08)} idp={idp} op={g} />
          <rect x={ox} y={oy + dayL} width={cw} height={ch} rx={4} fill={toi(tron(mauO, MAU_SKD.sai, 0.55), 0.35)} />
          <rect x={ox} y={oy} width={cw} height={ch} rx={4} fill={tron(mauO, MAU_SKD.sai, 0.55 * g)} stroke={tron(sang(mauG, 0.2), MAU_SKD.sai, g)} strokeWidth={2.5} />
          <line x1={ox + 4} y1={oy + 1.5} x2={ox + cw - 4} y2={oy + 1.5} stroke={CHI_SANG} strokeWidth={1.5} />
          <Cheo h={{x0: ox + cw * 0.26, y0: oy + ch * 0.26, x1: ox + cw * 0.74, y1: oy + ch * 0.74}} p={g} day={4} />
        </g>,
      );
      continue;
    }
    const laTo = to.has(k);
    const coDanh = p.danh_so && !khoet.has(k) && t >= tSo;
    const uSo = coDanh ? lx((t - tSo) * fps - 3 * stt, fps, {damping: 12, stiffness: 160, mass: 0.6}) : 0;
    const mauNen = laTo ? tron(MAU_SKD.ket, MAU_SKD.mat, 0.35) : coDanh ? tron(mauO, VAT_SKD.ngoc2, Math.min(1, uSo)) : mauO;
    o.push(
      <g key={k}>
        <defs>
          <linearGradient id={`${uid}-o${k}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={sang(coDanh ? tron(mauNen, VAT_SKD.ngoc1, 0.5 * uSo) : mauNen, 0.14)} />
            <stop offset="1" stopColor={toi(mauNen, 0.18)} />
          </linearGradient>
        </defs>
        <rect x={ox + 1.5} y={oy + 1.5} width={cw - 3} height={ch - 3} rx={3} fill={`url(#${uid}-o${k})`} stroke={sangU > 0.01 || laTo ? MAU_SKD.ket : sang(mauG, 0.1)} strokeOpacity={0.9} strokeWidth={2.2 + 1.5 * sangU} />
        <line x1={ox + 5} y1={oy + 3} x2={ox + cw - 5} y2={oy + 3} stroke={CHI_SANG} strokeWidth={1.5} />
      </g>,
    );
    if (p.danh_so && !khoet.has(k)) {
      stt++;
      if (coDanh && uSo > 0.001 && coSo >= 11) {
        const hop = {x0: ox, y0: oy, x1: ox + cw, y1: oy + ch};
        const rb = Math.min(cw, ch) * 0.27;
        o.push(
          <g key={`s${k}`} transform={phong(hop, 0.4 + 0.6 * uSo)} opacity={Math.min(1, uSo * 1.4)}>
            <circle cx={ox + cw / 2} cy={oy + ch / 2 + 2.5} r={rb} fill={toi(VAT_SKD.ngoc2, 0.55)} />
            <circle cx={ox + cw / 2} cy={oy + ch / 2} r={rb} fill="#0A1A26" stroke={MAU_SKD.ket} strokeWidth={2.5} />
            <text data-va-cham="svg_text" x={ox + cw / 2} y={oy + ch / 2 + coSo * 0.36} fontSize={coSo} fontWeight={900} textAnchor="middle" fill="#FFE2A8">{stt}</text>
          </g>,
        );
      }
    }
  }
  return <>
    <BongDat cx={x + w / 2 + 8} cy={y + h + dayL + 6} rx={w * 0.55} ry={Math.max(8, h * 0.05)} idp={idp} />
    {/* cạnh đáy dày của tấm bìa */}
    <rect x={x} y={y + dayL} width={w} height={h} rx={5} fill={toi(mauG, 0.68)} />
    {sangU > 0.01 ? <rect x={x - 7} y={y - 7} width={w + 14} height={h + dayL + 14} rx={8} fill="none" stroke={MAU_SKD.ket} strokeWidth={6} strokeOpacity={0.28 * sangU} /> : null}
    <rect x={x} y={y} width={w} height={h} rx={5} fill={tron(mauG, '#07121C', 0.78)} />
    {nen}
    {o}
    <rect x={x} y={y} width={w} height={h} rx={5} fill="none" stroke={sangU > 0.01 ? MAU_SKD.ket : sang(mauG, 0.15)} strokeWidth={3.5} strokeOpacity={0.95} pathLength={d.ve < 1 ? 1 : undefined} strokeDasharray={d.ve < 1 ? '1 1' : undefined} strokeDashoffset={d.ve < 1 ? 1 - d.ve : undefined} />
    <Shimmer h={{x0: x, y0: y, x1: x + w, y1: y + h}} ctx={ctx} id={uid} u={sangU} r={5} />
    {bay}
    {n ? <Chu n={n} /> : null}
  </>;
}

// hộp / túi 2.5D: thân dày + mặt bên + nắp có độ dày bật quanh bản lề trái, luồng sáng hắt từ miệng hộp khi mở;
// thẻ bài bo góc viền trắng + dải sáng chéo + ký hiệu; bi cầu bóng 3D (radialGradient lệch tâm); bị loại -> xám lam rõ viền
function VeHop({p, d, ctx, n, uid}: VeCon) {
  const {t, fps, moc, idp} = ctx;
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, h = so(p.h) ?? 0;
  const {tt, tu} = trangThaiHop(p, d.s);
  const tDoi = tBuoc(moc, tu);
  const spDoi = tu > 1 ? lx((t - tDoi) * fps, fps, {damping: 13, stiffness: 120, mass: 0.7}) : 1;
  const moRa = tt === 'mo' || tt === 'chon' || tt === 'bi_loai' ? spDoi : 0;
  const chon = tt === 'chon' ? spDoi : 0;
  const loai = Math.max(tt === 'bi_loai' ? spDoi : 0, d.gach);
  const nap = 0.22 * h;
  const mauGoc = mauToken(p.mau);
  const nhanManh = Math.max(chon, d.sang);
  const vien = loai > 0.01 ? tron(sang(mauGoc, 0.1), '#DCE6F3', loai) : nhanManh > 0.01 ? tron(sang(mauGoc, 0.1), MAU_SKD.ket, nhanManh) : sang(mauGoc, 0.1);
  const than = tron(tron(mauGoc, MAU_SKD.mat, 0.5), '#7489A8', loai);
  const bi = (p.bi || []).map((b) => String(b).trim().toLowerCase()).filter(Boolean).slice(0, 12);
  const the = (p.the || []).map((c) => (typeof c === 'string' ? {mau: c} : c || {})).slice(0, 6);
  const goc = -64 * moRa;   // nắp bật nghiêng quanh bản lề trái
  const yNap = y + nap * 0.3;
  const dx = 12, dy = 10;   // chiều sâu mặt bên
  const yMieng = y + nap;
  // bị loại: cả hộp (thân + nắp) giữ ~0,52 độ đậm, viền xám lam rõ; nhãn "Hộp n" vẽ NGOÀI lớp mờ (đọc rõ)
  return <><g opacity={1 - 0.47 * loai}>
    <BongDat cx={x + w / 2 + 10} cy={y + h + 8} rx={w * 0.62} ry={13} idp={idp} />
    {nhanManh > 0.01 ? <rect x={x - 10} y={yMieng - 10} width={w + dx + 20} height={h - nap + 22} rx={16} fill="none" stroke={MAU_SKD.ket} strokeWidth={8} strokeOpacity={0.24 * nhanManh} /> : null}
    {/* luồng sáng hình thang hắt từ miệng hộp lên (opacity 0,26 -> 0) */}
    {moRa > 0.01 && loai < 0.5 ? <g opacity={moRa * (1 - loai)}>
      <defs>
        <linearGradient id={`${uid}-tia`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={nhanManh > 0.01 ? '#FFE2A8' : '#E6FBFF'} stopOpacity={0.26} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={`${x + 10},${yMieng} ${x + w - 10},${yMieng} ${x + w + 26},${yMieng - h * 0.62} ${x - 26},${yMieng - h * 0.62}`} fill={`url(#${uid}-tia)`} />
    </g> : null}
    {/* lòng hộp tối khi mở */}
    {moRa > 0.01 ? <polygon points={`${x},${yMieng} ${x + dx},${yMieng - dy} ${x + w + dx},${yMieng - dy} ${x + w},${yMieng}`} fill="#03080E" opacity={0.85 * moRa} /> : null}
    {/* thẻ bài bên trong: trồi lên khỏi miệng hộp */}
    {moRa > 0.01 && the.length ? the.map((c, kk) => {
      const tw = Math.min(50, (w - 22) / the.length - 10), th = (h - nap) * 0.66;
      const cx = x + w / 2 + (kk - (the.length - 1) / 2) * (tw + 10);
      const yT = yMieng - th * 0.46 + (1 - moRa) * th * 0.75 + 4;
      const mT = tron(mauToken(c.mau, 'nhan', TOKEN_BI), VAT_SKD.loai, loai * 0.7);
      const kh = String(c.nhan || KY_HIEU_THE[String(c.mau || '').toLowerCase()] || '').slice(0, 2);
      return <g key={kk} opacity={Math.min(1, moRa * 1.5)} transform={`rotate(${(kk - (the.length - 1) / 2) * 5 * moRa} ${cx} ${yT + th})`}>
        <rect x={cx - tw / 2 + 2} y={yT + 4} width={tw} height={th} rx={7} fill={toi(mT, 0.6)} />
        <rect x={cx - tw / 2} y={yT} width={tw} height={th} rx={7} fill={mT} stroke="rgba(255,255,255,0.85)" strokeWidth={1.6} />
        <polygon points={`${cx - tw / 2 + 4},${yT + th * 0.34} ${cx + tw / 2 - 4},${yT + th * 0.12} ${cx + tw / 2 - 4},${yT + th * 0.24} ${cx - tw / 2 + 4},${yT + th * 0.46}`} fill="#ffffff" opacity={0.28} />
        {kh ? <text data-va-cham="svg_text" x={cx} y={yT + th * 0.4 + Math.min(24, tw * 0.62) * 0.36} fontSize={Math.min(24, tw * 0.62)} fontWeight={900} textAnchor="middle" fill="#0B1A26">{kh}</text> : null}
      </g>;
    }) : null}
    {/* mặt bên (chiều sâu) + cạnh đáy dày + mặt trước */}
    <polygon points={`${x + w},${yMieng} ${x + w + dx},${yMieng - dy} ${x + w + dx},${y + h - dy} ${x + w},${y + h}`} fill={toi(than, 0.42)} stroke={vien} strokeOpacity={0.5} strokeWidth={1.5} />
    <rect x={x} y={yMieng + DAY_CANH} width={w} height={h - nap} rx={8} fill={toi(than, 0.35)} />
    <defs><GradMat id={`${uid}-m`} mau={than} /></defs>
    <rect x={x} y={yMieng} width={w} height={h - nap} rx={8} fill={`url(#${uid}-m)`} stroke={vien} strokeWidth={3 + 2.5 * nhanManh} />
    <line x1={x + 8} y1={yMieng + 2} x2={x + w - 8} y2={yMieng + 2} stroke={CHI_SANG} strokeWidth={1.5} />
    <Shimmer h={{x0: x, y0: yMieng, x1: x + w, y1: y + h}} ctx={ctx} id={uid} u={d.sang} r={8} />
    {moRa > 0.01 && bi.length ? (() => {
      const cotBi = Math.max(1, Math.min(bi.length, Math.floor((w - 16) / 34) || 1));
      const rb = Math.min(15, (w - 16) / (cotBi * 2.4));
      return bi.map((b, kk) => {
        const i = Math.floor(kk / cotBi), j = kk % cotBi;
        const cx = x + 8 + rb * 1.2 + j * rb * 2.4 + (w - 16 - cotBi * rb * 2.4) / 2, cy = y + h - 10 - rb * 1.2 - i * rb * 2.4 + (1 - moRa) * 14;
        if (cy - rb < yMieng) return null;
        const key = TOKEN_BI[b] ? b : 'xanh';
        return <g key={kk} opacity={Math.min(1, moRa * 1.5)}>
          <circle cx={cx} cy={cy} r={rb} fill={`url(#${ctx.idp}-bi-${key})`} stroke="rgba(0,0,0,0.35)" strokeWidth={1.2} />
          <ellipse cx={cx - rb * 0.32} cy={cy - rb * 0.38} rx={rb * 0.3} ry={rb * 0.18} fill="#ffffff" opacity={0.55} />
        </g>;
      });
    })() : null}
    {moRa < 0.99 ? <text data-va-cham="svg_text" x={x + w / 2} y={yMieng + (h - nap) / 2 + CO_CHU_SKD * 0.45} fontSize={CO_CHU_SKD * 1.3} fontWeight={900} textAnchor="middle" fill={sang(mauGoc, 0.35)} opacity={(1 - moRa) * 0.85}>?</text> : null}
    {/* nắp có độ dày */}
    <g transform={`rotate(${goc} ${x - 6} ${yNap + nap * 0.62})`}>
      <polygon points={`${x - 6},${yNap} ${x - 6 + dx},${yNap - dy} ${x + w + 6 + dx},${yNap - dy} ${x + w + 6},${yNap}`} fill={sang(than, 0.12)} stroke={vien} strokeOpacity={0.6} strokeWidth={1.5} />
      <rect x={x - 6} y={yNap + 6} width={w + 12} height={nap * 0.62} rx={6} fill={toi(than, 0.4)} />
      <rect x={x - 6} y={yNap} width={w + 12} height={nap * 0.62} rx={6} fill={tron(than, '#ffffff', 0.06)} stroke={vien} strokeWidth={3 + 2 * nhanManh} />
      <line x1={x + 2} y1={yNap + 1.6} x2={x + w + 4} y2={yNap + 1.6} stroke={CHI_SANG} strokeWidth={1.5} />
      <rect x={x + w / 2 - 16} y={yNap - 6} width={32} height={9} rx={4} fill={vien} />
    </g>
    {loai > 0.01 ? <Cheo h={{x0: x + 10, y0: yMieng + 10, x1: x + w - 10, y1: y + h - 10}} p={loai} day={4.5} /> : null}
  </g>
  {n ? <Chu n={n} mau={chon > 0.01 ? MAU_SKD.ket : loai > 0.01 ? '#C9D6E8' : MAU_SKD.chu} op={1 - 0.2 * loai} /> : null}
  </>;
}

// mảnh đất / vườn: thảm cỏ gradient 2 tông + vệt cắt cỏ, cạnh đất dày, hàng rào cọc gỗ trên các cạnh chỉ định (mọc lần lượt),
// dải sông với sóng uốn theo Math.sin(t)
function VeVuon({p, d, ctx, n, uid}: VeCon) {
  const {t, idp} = ctx;
  const pl = diemPoly(p);
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, h = so(p.h) ?? 0;
  const pts: [number, number][] = pl.length >= 3 ? pl : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const b = baoDiem(pts);
  const song = String(p.boSong || '');
  const ptsS = pts.map((q) => q.join(',')).join(' ');
  const ptsDay = pts.map((q) => `${q[0]},${q[1] + DAY_CANH}`).join(' ');
  // cạnh có rào: chữ nhật theo canhRao (cạnh giáp sông không rào); đa giác: mọi cạnh
  const canh: [number, number, number, number][] = pl.length >= 3
    ? pts.map((q, i) => [q[0], q[1], pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1]])
    : (p.canhRao && p.canhRao.length ? p.canhRao : CANH_RAO.filter((c) => c !== song)).filter((c) => CANH_RAO.includes(c) && c !== song).map((c) =>
      c === 'tren' ? [x, y, x + w, y] : c === 'duoi' ? [x, y + h, x + w, y + h] : c === 'trai' ? [x, y, x, y + h] : [x + w, y, x + w, y + h]);
  const tongDai = canh.reduce((a, c) => a + Math.hypot(c[2] - c[0], c[3] - c[1]), 0) || 1;
  const coc: React.ReactNode[] = [], thanh: React.ReactNode[] = [];
  let daDi = 0;
  canh.forEach((c, ci) => {
    const L = Math.hypot(c[2] - c[0], c[3] - c[1]);
    const nC = Math.max(2, Math.round(L / 34));
    const uDau = daDi / tongDai, uCuoi = (daDi + L) / tongDai;
    const pRao = Math.max(0, Math.min(1, (d.ve - uDau) / Math.max(0.01, uCuoi - uDau)));
    daDi += L;
    if (pRao <= 0) return;
    const ex = c[0] + (c[2] - c[0]) * pRao, ey = c[1] + (c[3] - c[1]) * pRao;
    thanh.push(<g key={`t${ci}`} stroke={VAT_SKD.go} strokeLinecap="round">
      <line x1={c[0]} y1={c[1] - 15} x2={ex} y2={ey - 15} stroke={VAT_SKD.goToi} strokeWidth={5} transform="translate(0 2)" />
      <line x1={c[0]} y1={c[1] - 15} x2={ex} y2={ey - 15} strokeWidth={4} />
      <line x1={c[0]} y1={c[1] - 6} x2={ex} y2={ey - 6} strokeWidth={4} />
    </g>);
    for (let k = 0; k <= nC; k++) {
      if (k / nC > pRao + 1e-6) break;
      const cx = c[0] + ((c[2] - c[0]) * k) / nC, cy = c[1] + ((c[3] - c[1]) * k) / nC;
      coc.push(<g key={`c${ci}_${k}`}>
        <rect x={cx - 3.5 + 1.5} y={cy - 22 + 2} width={7} height={24} rx={2} fill={VAT_SKD.goToi} />
        <rect x={cx - 3.5} y={cy - 22} width={7} height={24} rx={2} fill={VAT_SKD.go} stroke={VAT_SKD.goToi} strokeWidth={1.2} />
        <polygon points={`${cx - 3.5},${cy - 22} ${cx},${cy - 27} ${cx + 3.5},${cy - 22}`} fill={sang(VAT_SKD.go, 0.25)} />
      </g>);
    }
  });
  // dải sông nằm NGOÀI mảnh đất
  let songEl: React.ReactNode = null;
  if (CANH_RAO.includes(song) && pl.length < 3) {
    const doc = song === 'trai' || song === 'phai';
    const sx = song === 'trai' ? x - SONG_DAY : song === 'phai' ? x + w : x;
    const sy = song === 'tren' ? y - SONG_DAY : song === 'duoi' ? y + h : y;
    const sw = doc ? SONG_DAY : w, sh = doc ? h : SONG_DAY;
    const song3: React.ReactNode[] = [];
    for (let kk = 0; kk < 3; kk++) {
      const pa: string[] = [];
      const dai = doc ? sh : sw;
      for (let s = 0; s <= dai; s += 12) {
        const lech = 4 * Math.sin((s / 70) * Math.PI * 2 + t * 2.2 + kk * 1.7);
        const base = (kk + 1) * (SONG_DAY / 4);
        pa.push(doc ? `${sx + base + lech},${sy + s}` : `${sx + s},${sy + base + lech}`);
      }
      song3.push(<polyline key={kk} points={pa.join(' ')} fill="none" stroke="#ffffff" strokeOpacity={0.32 - kk * 0.06} strokeWidth={2} strokeLinecap="round" />);
    }
    songEl = <g data-song>
      <defs>
        <linearGradient id={`${uid}-nuoc`} x1="0" y1="0" x2={doc ? 1 : 0} y2={doc ? 0 : 1}>
          <stop offset="0" stopColor={VAT_SKD.nuoc1} /><stop offset="1" stopColor={VAT_SKD.nuoc2} />
        </linearGradient>
      </defs>
      <rect x={sx} y={sy} width={sw} height={sh} rx={6} fill={`url(#${uid}-nuoc)`} opacity={0.92} />
      {song3}
    </g>;
  }
  // vệt cắt cỏ chéo (dải sáng trong suốt, clip theo mảnh đất)
  const vet: React.ReactNode[] = [];
  for (let s = b.x0 - (b.y1 - b.y0); s < b.x1; s += 46) vet.push(<polygon key={s} points={`${s},${b.y1} ${s + 22},${b.y1} ${s + 22 + (b.y1 - b.y0)},${b.y0} ${s + (b.y1 - b.y0)},${b.y0}`} fill="#ffffff" opacity={0.06} />);
  return <>
    <defs>
      <linearGradient id={`${uid}-co`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={VAT_SKD.co1} /><stop offset="1" stopColor={VAT_SKD.co2} />
      </linearGradient>
      <clipPath id={`${uid}-cl`}><polygon points={ptsS} /></clipPath>
    </defs>
    <BongDat cx={(b.x0 + b.x1) / 2 + 8} cy={b.y1 + DAY_CANH + 6} rx={(b.x1 - b.x0) * 0.56} ry={14} idp={idp} />
    {songEl}
    <polygon points={ptsDay} fill={VAT_SKD.dat} />
    {d.sang > 0.01 ? <polygon points={ptsS} fill="none" stroke={MAU_SKD.ket} strokeWidth={14} strokeOpacity={0.22 * d.sang} strokeLinejoin="round" /> : null}
    <polygon points={ptsS} fill={`url(#${uid}-co)`} stroke={d.sang > 0.01 ? tron(sang(VAT_SKD.co1, 0.3), MAU_SKD.ket, d.sang) : sang(VAT_SKD.co1, 0.3)} strokeWidth={2.5} strokeLinejoin="round" />
    <g clipPath={`url(#${uid}-cl)`}>{vet}</g>
    <line x1={pts[0][0] + 6} y1={pts[0][1] + 1.6} x2={pts[1][0] - 6} y2={pts[1][1] + 1.6} stroke={CHI_SANG} strokeWidth={1.5} />
    <Shimmer h={{x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1}} ctx={ctx} id={uid} u={d.sang} r={4} />
    {thanh}
    {coc}
    {n ? <Chu n={n} /> : null}
  </>;
}

// khối trụ / bể / lon 2.5D: đáy elip, thân chuyển sắc ánh kim hoặc kính bán trong suốt, mực nước dâng/hạ bằng spring + mặt thoáng gợn
function VeTru({p, d, ctx, n, uid}: VeCon) {
  const {t, fps, moc, idp} = ctx;
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, h = so(p.h) ?? 0;
  const rx = w / 2, ry = Math.min(h * 0.18, w * 0.16);
  const cx = x + rx, yt = y + ry, yb = y + h - ry;
  const kim = p.chatLieu === 'kim_loai';
  const mucMd = Math.max(0, Math.min(1, so(p.mucNuoc) ?? 0));
  const muc = giaTriTheoBuoc((p.doiMucNuoc || []).map((q) => ({buoc: Number(q.buoc), v: Number(q.muc)})), mucMd, moc, t, fps);
  const vien = d.sang > 0.01 ? tron(kim ? VAT_SKD.kim1 : MAU_SKD.nhan, MAU_SKD.ket, d.sang) : kim ? VAT_SKD.kim1 : sang(MAU_SKD.nhan, 0.2);
  const thanD = `M ${x} ${yt} L ${x} ${yb} A ${rx} ${ry} 0 0 0 ${x + w} ${yb} L ${x + w} ${yt} A ${rx} ${ry} 0 0 1 ${x} ${yt} Z`;
  const yw = yb - (yb - yt) * muc;
  const gon = 1 + 0.06 * Math.sin(t * 3.1);
  const nuocD = `M ${x} ${yw} L ${x} ${yb} A ${rx} ${ry} 0 0 0 ${x + w} ${yb} L ${x + w} ${yw} A ${rx} ${ry * gon} 0 0 1 ${x} ${yw} Z`;
  return <>
    <defs>
      <linearGradient id={`${uid}-than`} x1="0" y1="0" x2="1" y2="0">
        {kim ? <>
          <stop offset="0" stopColor={toi(VAT_SKD.kim2, 0.35)} /><stop offset="0.28" stopColor={VAT_SKD.kim1} />
          <stop offset="0.5" stopColor={VAT_SKD.kim2} /><stop offset="0.82" stopColor={toi(VAT_SKD.kim2, 0.25)} /><stop offset="1" stopColor={toi(VAT_SKD.kim2, 0.5)} />
        </> : <>
          <stop offset="0" stopColor={MAU_SKD.nhan} stopOpacity={0.30} /><stop offset="0.25" stopColor="#ffffff" stopOpacity={0.22} />
          <stop offset="0.55" stopColor={MAU_SKD.nhan} stopOpacity={0.10} /><stop offset="1" stopColor={MAU_SKD.nhan} stopOpacity={0.32} />
        </>}
      </linearGradient>
      <linearGradient id={`${uid}-nuoc`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={VAT_SKD.nuoc2} /><stop offset="0.35" stopColor={VAT_SKD.nuoc1} /><stop offset="1" stopColor={toi(VAT_SKD.nuoc2, 0.2)} />
      </linearGradient>
    </defs>
    <BongDat cx={cx + 10} cy={yb + ry + 4} rx={rx * 1.15} ry={ry * 0.8 + 6} idp={idp} />
    {d.sang > 0.01 ? <path d={thanD} fill="none" stroke={MAU_SKD.ket} strokeWidth={16} strokeOpacity={0.2 * d.sang} /> : null}
    {/* lòng trụ phía sau (đáy trong) */}
    {!kim ? <ellipse cx={cx} cy={yb} rx={rx} ry={ry} fill="#06111B" opacity={0.55} /> : null}
    {muc > 0.002 ? <g data-muc-nuoc>
      <path d={nuocD} fill={`url(#${uid}-nuoc)`} opacity={kim ? 0.5 : 0.82} />
      <ellipse cx={cx} cy={yw} rx={rx - 1.5} ry={ry * gon} fill={sang(VAT_SKD.nuoc1, 0.25)} opacity={0.9} />
      <ellipse cx={cx} cy={yw} rx={(rx - 1.5) * (0.55 + 0.12 * Math.sin(t * 2.4))} ry={ry * gon * (0.55 + 0.12 * Math.sin(t * 2.4))} fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.6} />
    </g> : null}
    <path d={thanD} fill={`url(#${uid}-than)`} stroke={vien} strokeWidth={3 + 2 * d.sang} strokeLinejoin="round" pathLength={d.ve < 1 ? 1 : undefined} strokeDasharray={d.ve < 1 ? '1 1' : undefined} strokeDashoffset={d.ve < 1 ? 1 - d.ve : undefined} />
    {/* vệt phản chiếu dọc thân */}
    <rect x={x + w * 0.16} y={yt + 6} width={w * 0.06} height={yb - yt - 6} rx={w * 0.03} fill="#ffffff" opacity={kim ? 0.45 : 0.22} />
    {/* miệng trên */}
    <ellipse cx={cx} cy={yt} rx={rx} ry={ry} fill={kim ? sang(VAT_SKD.kim2, 0.25) : 'rgba(10,26,38,0.35)'} stroke={vien} strokeWidth={3 + 2 * d.sang} />
    {kim ? <ellipse cx={cx} cy={yt} rx={rx * 0.84} ry={ry * 0.8} fill="none" stroke={toi(VAT_SKD.kim2, 0.2)} strokeWidth={2} /> : null}
    <path d={`M ${x + 6} ${yt - 2} A ${rx - 6} ${ry - 2} 0 0 1 ${x + w - 6} ${yt - 2}`} fill="none" stroke={CHI_SANG} strokeWidth={1.5} />
    <Shimmer h={{x0: x, y0: y, x1: x + w, y1: y + h}} ctx={ctx} id={uid} u={d.sang} r={rx * 0.3} />
    {n ? <Chu n={n} /> : null}
  </>;
}

// cổng vòm parabol / cầu treo / mặt cắt địa hình: đường cong Bézier có độ dày vật liệu, trụ chân đế, trục đối xứng đứt nét, đỉnh phát sáng
function VeVom({p, d, ctx, n, uid}: VeCon) {
  const {t, idp} = ctx;
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, h = so(p.h) ?? 0;
  const kieu = p.kieuVom || 'parabol';
  const T = Math.max(12, Math.min(22, w * 0.035));
  const yC = y + h;
  const ngoai = `M ${x} ${yC} Q ${x + w / 2} ${y - h} ${x + w} ${yC}`;
  const trong = `L ${x + w - T} ${yC} Q ${x + w / 2} ${y - h + 2 * T} ${x + T} ${yC} Z`;
  const vien = d.sang > 0.01 ? tron(VAT_SKD.da1, MAU_SKD.ket, d.sang) : VAT_SKD.da1;
  const uVe = d.ve;
  const yParab = (xx: number) => { const u = (xx - x) / w; return yC - 4 * h * u * (1 - u); };
  const giaTreo: React.ReactNode[] = [];
  const yMat = y + h * 0.66;
  if (kieu === 'cau_treo') {
    for (let xx = x + 30; xx < x + w - 20; xx += 34) {
      const yy = yParab(xx);
      if (yy < yMat - 4) giaTreo.push(<line key={xx} x1={xx} y1={yy} x2={xx} y2={yMat} stroke={VAT_SKD.kim2} strokeWidth={2} opacity={uVe} />);
    }
  }
  const nhip = 0.5 + 0.5 * Math.sin(t * 3);
  return <>
    <defs>
      <linearGradient id={`${uid}-da`} x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0" stopColor={VAT_SKD.da1} /><stop offset="1" stopColor={VAT_SKD.da2} />
      </linearGradient>
      <linearGradient id={`${uid}-dh`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={VAT_SKD.co1} stopOpacity={0.75} /><stop offset="1" stopColor={VAT_SKD.dat} stopOpacity={0.9} />
      </linearGradient>
    </defs>
    <BongDat cx={x + w / 2 + 10} cy={yC + 10} rx={w * 0.58} ry={14} idp={idp} />
    {/* nền đất */}
    <rect x={x - 24} y={yC} width={w + 48} height={9} rx={4} fill={toi(VAT_SKD.da2, 0.45)} />
    <line x1={x - 24} y1={yC + 1} x2={x + w + 24} y2={yC + 1} stroke={CHI_SANG} strokeWidth={1.5} />
    {kieu === 'dia_hinh' ? <path d={`${ngoai} Z`} fill={`url(#${uid}-dh)`} opacity={uVe} /> : null}
    {kieu === 'cau_treo' ? <>
      {giaTreo}
      <rect x={x - 10} y={yMat} width={w + 20} height={12} rx={4} fill={toi(VAT_SKD.duong, 0.2)} opacity={uVe} />
      <rect x={x - 10} y={yMat - 6} width={w + 20} height={10} rx={4} fill={VAT_SKD.duong} stroke={VAT_SKD.kim2} strokeWidth={1.5} opacity={uVe} />
      {d.sang > 0.01 ? <path d={ngoai} fill="none" stroke={MAU_SKD.ket} strokeWidth={14} strokeOpacity={0.2 * d.sang} /> : null}
      <path d={ngoai} fill="none" stroke={vien} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - uVe} />
    </> : <>
      {/* bản vòm có độ dày: cạnh tối lệch xuống + mặt sáng */}
      <path d={`${ngoai} ${trong}`} transform="translate(0 6)" fill={toi(VAT_SKD.da2, 0.5)} opacity={uVe} />
      {d.sang > 0.01 ? <path d={ngoai} fill="none" stroke={MAU_SKD.ket} strokeWidth={16} strokeOpacity={0.2 * d.sang} /> : null}
      <path d={`${ngoai} ${trong}`} fill={`url(#${uid}-da)`} opacity={uVe} stroke={vien} strokeWidth={2} strokeLinejoin="round" />
      <path d={ngoai} fill="none" stroke={vien} strokeWidth={3.5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - uVe} />
      <path d={`M ${x + w * 0.2} ${yParab(x + w * 0.2) + 2} Q ${x + w / 2} ${y - h + 4} ${x + w * 0.8} ${yParab(x + w * 0.8) + 2}`} fill="none" stroke={CHI_SANG} strokeWidth={1.5} opacity={uVe} />
    </>}
    {/* trụ chân đế tiếp đất */}
    {[x - 4, x + w - T - 8].map((px, kk) => <g key={kk}>
      <rect x={px + 2} y={yC - 34 + 4} width={T + 12} height={34} rx={3} fill={toi(VAT_SKD.da2, 0.5)} />
      <rect x={px} y={yC - 34} width={T + 12} height={34} rx={3} fill={VAT_SKD.da2} stroke={VAT_SKD.da1} strokeWidth={1.5} />
      <line x1={px + 3} y1={yC - 32.5} x2={px + T + 9} y2={yC - 32.5} stroke={CHI_SANG} strokeWidth={1.5} />
    </g>)}
    {p.trucDoiXung ? <line x1={x + w / 2} y1={y - 6} x2={x + w / 2} y2={yC} stroke={MAU_SKD.chu_mo} strokeOpacity={0.75} strokeWidth={2} strokeDasharray="8 7" /> : null}
    {/* đỉnh vòm phát sáng (vòng đồng tâm, không blur) */}
    {uVe > 0.85 ? <g>
      <circle cx={x + w / 2} cy={y} r={16 + 4 * nhip} fill={MAU_SKD.ket} opacity={0.12} />
      <circle cx={x + w / 2} cy={y} r={10 + 2 * nhip} fill={MAU_SKD.ket} opacity={0.25} />
      <circle cx={x + w / 2} cy={y} r={6} fill="#FFE2A8" stroke={MAU_SKD.ket} strokeWidth={2} />
    </g> : null}
    {n ? <Chu n={n} /> : null}
  </>;
}

// tuyến đường / sông có mốc A, B, C; phương tiện cách điệu 2.5D chạy mượt theo bước (doiViTri) + mũi tên hướng chuyển động
function VeTuyen({p, d, ctx, nhan, uid}: {p: PhanTuSKD; d: DongPT; ctx: Ctx; nhan: Map<string, NhanSKD>; uid: string}) {
  const {t, fps, moc, idp} = ctx;
  const pts = diemPoly(p);
  const id = String(p.id || p.loai);
  const loaiPT = p.loaiPhuongTien || 'diem';
  const song = loaiPT === 'tau';
  const dai = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  const tong = dai.reduce((a, b) => a + b, 0) || 1;
  const taiU = (u: number): {x: number; y: number; g: number} => {
    let con = Math.max(0, Math.min(1, u)) * tong;
    for (let i = 0; i < dai.length; i++) {
      if (con <= dai[i] || i === dai.length - 1) {
        const k = dai[i] ? Math.min(1, con / dai[i]) : 0;
        return {x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k, g: Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])};
      }
      con -= dai[i];
    }
    return {x: pts[pts.length - 1][0], y: pts[pts.length - 1][1], g: 0};
  };
  const u = giaTriTheoBuoc((p.doiViTri || []).map((q) => ({buoc: Number(q.buoc), v: Number(q.vi_tri)})), 0, moc, t, fps);
  const uTruoc = giaTriTheoBuoc((p.doiViTri || []).map((q) => ({buoc: Number(q.buoc), v: Number(q.vi_tri)})), 0, moc, t - 1 / fps, fps);
  const dangChay = Math.abs(u - uTruoc) > 1e-4;
  const vt = taiU(u);
  const lat = Math.cos(vt.g) < -0.01;
  const ptsS = pts.map((q) => q.join(',')).join(' ');
  const dash = {pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - d.ve};
  const mui = taiU(Math.min(1, u + 0.07));
  const xe = (() => {
    if (loaiPT === 'xe') return <g>
      <ellipse cx={0} cy={13} rx={30} ry={6} fill={`url(#${idp}-bong)`} />
      <rect x={-28} y={-12} width={56} height={20} rx={7} fill={toi(MAU_SKD.nhan, 0.45)} transform="translate(0 3)" />
      <rect x={-28} y={-12} width={56} height={20} rx={7} fill={MAU_SKD.nhan} stroke={sang(MAU_SKD.nhan, 0.4)} strokeWidth={1.5} />
      <path d="M -14 -12 L -8 -24 L 12 -24 L 18 -12 Z" fill={sang(MAU_SKD.nhan, 0.2)} stroke={sang(MAU_SKD.nhan, 0.4)} strokeWidth={1.5} />
      <path d="M -9 -13 L -5 -21 L 2 -21 L 2 -13 Z M 5 -13 L 5 -21 L 10 -21 L 14 -13 Z" fill="#0B1A26" opacity={0.75} />
      <line x1={-24} y1={-10} x2={24} y2={-10} stroke={CHI_SANG} strokeWidth={1.5} />
      {[-16, 16].map((wx) => <g key={wx}><circle cx={wx} cy={9} r={7.5} fill="#11161D" /><circle cx={wx} cy={9} r={3} fill={VAT_SKD.kim1} /></g>)}
    </g>;
    if (loaiPT === 'tau') {
      const bob = 2 * Math.sin(t * 3.2);
      return <g transform={`translate(0 ${bob})`}>
        <path d="M -32 0 L 32 0 L 22 14 L -24 14 Z" fill={toi(MAU_SKD.ket, 0.25)} stroke={sang(MAU_SKD.ket, 0.3)} strokeWidth={1.5} />
        <rect x={-12} y={-16} width={26} height={16} rx={3} fill={MAU_SKD.chu} stroke={MAU_SKD.chu_mo} strokeWidth={1.2} />
        <rect x={-7} y={-12} width={6} height={6} rx={1.5} fill="#0B1A26" /><rect x={3} y={-12} width={6} height={6} rx={1.5} fill="#0B1A26" />
        <line x1={-30} y1={1.5} x2={30} y2={1.5} stroke={CHI_SANG} strokeWidth={1.5} />
      </g>;
    }
    if (loaiPT === 'flycam') {
      const nay = 3 * Math.sin(t * 4), quay = 0.35 + 0.65 * Math.abs(Math.sin(t * 22));
      return <g transform={`translate(0 ${-16 + nay})`}>
        <ellipse cx={0} cy={30 - nay} rx={18} ry={5} fill={`url(#${idp}-bong)`} />
        {[[-20, -12], [20, -12], [-20, 12], [20, 12]].map(([ax, ay]) => <g key={`${ax}${ay}`}>
          <line x1={0} y1={0} x2={ax} y2={ay * 0.5} stroke={VAT_SKD.kim2} strokeWidth={3} />
          <ellipse cx={ax} cy={ay * 0.5 - 3} rx={11 * quay} ry={2.6} fill={MAU_SKD.nhan} opacity={0.6} />
        </g>)}
        <rect x={-9} y={-6} width={18} height={12} rx={4} fill={VAT_SKD.kim1} stroke={VAT_SKD.kim2} strokeWidth={1.5} />
        <circle cx={0} cy={5} r={3} fill="#0B1A26" />
      </g>;
    }
    const nh = 0.5 + 0.5 * Math.sin(t * 4);
    return <g>
      <circle r={18 + 4 * nh} fill={MAU_SKD.ket} opacity={0.14} />
      <circle r={11} fill={MAU_SKD.ket} opacity={0.3} />
      <circle r={7} fill="#FFE2A8" stroke={MAU_SKD.ket} strokeWidth={2.5} />
    </g>;
  })();
  return <>
    {/* nền tuyến: cạnh tối lệch xuống (độ dày) + mặt đường / mặt sông */}
    <polyline points={ptsS} fill="none" stroke={song ? toi(VAT_SKD.nuoc2, 0.45) : '#0A131D'} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 5)" {...dash} />
    {d.sang > 0.01 ? <polyline points={ptsS} fill="none" stroke={MAU_SKD.ket} strokeWidth={40} strokeOpacity={0.16 * d.sang} strokeLinecap="round" strokeLinejoin="round" /> : null}
    <polyline points={ptsS} fill="none" stroke={song ? VAT_SKD.nuoc2 : VAT_SKD.duong} strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" {...dash} />
    <polyline points={ptsS} fill="none" stroke={song ? VAT_SKD.nuoc1 : '#3C4E66'} strokeWidth={song ? 16 : 20} strokeOpacity={song ? 0.75 : 1} strokeLinecap="round" strokeLinejoin="round" {...dash} />
    {d.ve >= 1 ? <polyline points={ptsS} fill="none" stroke="#ffffff" strokeOpacity={song ? 0.35 : 0.7} strokeWidth={2.5} strokeDasharray={song ? '6 14' : '14 12'} strokeDashoffset={song ? -t * 30 : 0} strokeLinecap="round" strokeLinejoin="round" /> : null}
    {/* quãng đã đi */}
    {u > 0.001 ? <polyline points={ptsS} fill="none" stroke={MAU_SKD.ket} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${u} 1`} opacity={0.9} /> : null}
    {/* mốc A, B, C */}
    {pts.map((q, k) => (String((p.nhanMoc || [])[k] || '').trim() || k === 0 || k === pts.length - 1) && d.ve >= k / Math.max(1, pts.length - 1) - 1e-6 ? <g key={`m${k}`}>
      <ellipse cx={q[0] + 2} cy={q[1] + 12} rx={12} ry={4} fill={`url(#${idp}-bong)`} />
      <circle cx={q[0]} cy={q[1] + 3} r={11} fill={toi(MAU_SKD.ket, 0.5)} />
      <circle cx={q[0]} cy={q[1]} r={11} fill={MAU_SKD.ket} stroke="#FFF3D6" strokeWidth={2.5} />
      <circle cx={q[0] - 3} cy={q[1] - 3.5} r={3.2} fill="#ffffff" opacity={0.6} />
    </g> : null)}
    {(p.nhanMoc || []).map((_, k) => { const nm = nhan.get(`${id}:m${k}`); return nm ? <Chu key={`n${k}`} n={nm} mau={MAU_SKD.ket} /> : null; })}
    {/* mũi tên hướng chuyển động */}
    {d.ve >= 1 && u < 0.995 ? <g transform={`translate(${mui.x} ${mui.y - (loaiPT === 'flycam' ? 34 : 26)}) rotate(${(mui.g * 180) / Math.PI})`} opacity={dangChay ? 0.95 : 0.55}>
      <path d="M -10 -7 L 2 0 L -10 7" fill="none" stroke={MAU_SKD.ket} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 0 -7 L 12 0 L 0 7" fill="none" stroke={MAU_SKD.ket} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
    </g> : null}
    {d.ve > 0.2 ? <g data-phuong-tien={loaiPT} transform={`translate(${vt.x} ${vt.y - (loaiPT === 'diem' ? 0 : 8)}) scale(${lat ? -1 : 1} 1)`}>{xe}</g> : null}
  </>;
}

// biểu đồ cột nổi 2.5D (mặt trước + đỉnh sáng + cạnh tối, mọc theo spring lần lượt) | đường cong vẽ bằng strokeDashoffset;
// điểm cực trị / cột nhấn phát sáng kèm thẻ giá trị
function VeBieuDo({p, d, ctx, n, uid}: VeCon) {
  const {t, fps, moc, idp} = ctx;
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, w = so(p.w) ?? 0, h = so(p.h) ?? 0;
  const gt = giaTri(p);
  const mx = Math.max(...gt, 1e-9);
  const yb = y + h - 34;
  const caoMax = h - 34 - 40;
  const mauG = mauToken(p.mau);
  const tH = tBuoc(moc, hienTu(p));
  const iN = so(p.diemNhan) !== null ? Math.max(0, Math.min(gt.length - 1, Math.floor(so(p.diemNhan) as number))) : gt.indexOf(Math.max(...gt));
  const fmt = (v: number) => `${String(Math.round(v * 100) / 100).replace('.', ',')}${p.donVi ? ` ${String(p.donVi).slice(0, 8)}` : ''}`;
  const luoi = [0.33, 0.66, 1].map((k) => <line key={k} x1={x + 6} y1={yb - caoMax * k} x2={x + w} y2={yb - caoMax * k} stroke="#ffffff" strokeOpacity={0.07} strokeWidth={1.5} strokeDasharray="4 8" />);
  const truc = <>
    <line x1={x + 6} y1={yb} x2={x + w} y2={yb} stroke={MAU_SKD.chu_mo} strokeOpacity={0.7} strokeWidth={2.5} strokeLinecap="round" />
    <line x1={x + 6} y1={yb} x2={x + 6} y2={y + 14} stroke={MAU_SKD.chu_mo} strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
  </>;
  if ((p.kieuBieuDo || 'cot') === 'cot') {
    const nC = gt.length;
    const bw = w / (nC * 1.6 + 0.6);
    const ddx = Math.min(14, bw * 0.28), ddy = ddx * 0.75;
    return <>
      <BongDat cx={x + w / 2 + 6} cy={yb + 8} rx={w * 0.52} ry={10} idp={idp} />
      {luoi}{truc}
      {gt.map((v, k) => {
        const tre = 0.12 * k;
        const moc1 = lx((t - tH - tre) * fps, fps, {damping: 14, stiffness: 110, mass: 0.8});
        const cao = caoMax * (v / mx) * (tH > 0 || t > 0.01 ? moc1 : 1);
        const bx = x + 6 + bw * 0.6 + k * bw * 1.6;
        const nh = k === iN ? d.sang : 0;
        const mC = nh > 0.01 ? tron(mauG, MAU_SKD.ket, nh) : mauG;
        return <g key={k}>
          <defs>
            <linearGradient id={`${uid}-c${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={sang(mC, 0.12)} /><stop offset="1" stopColor={toi(mC, 0.32)} />
            </linearGradient>
          </defs>
          {cao > 1 ? <>
            <polygon points={`${bx + bw},${yb - cao} ${bx + bw + ddx},${yb - cao - ddy} ${bx + bw + ddx},${yb - ddy} ${bx + bw},${yb}`} fill={toi(mC, 0.45)} />
            <rect x={bx} y={yb - cao} width={bw} height={cao} fill={`url(#${uid}-c${k})`} stroke={sang(mC, 0.25)} strokeWidth={1.5} />
            <polygon points={`${bx},${yb - cao} ${bx + ddx},${yb - cao - ddy} ${bx + bw + ddx},${yb - cao - ddy} ${bx + bw},${yb - cao}`} fill={sang(mC, 0.38)} />
            <line x1={bx + 2} y1={yb - cao + 1.5} x2={bx + bw - 2} y2={yb - cao + 1.5} stroke={CHI_SANG} strokeWidth={1.5} />
            {nh > 0.01 ? <rect x={bx - 6} y={yb - cao - ddy - 6} width={bw + ddx + 12} height={cao + ddy + 6} fill="none" stroke={MAU_SKD.ket} strokeWidth={6} strokeOpacity={0.25 * nh} rx={4} /> : null}
          </> : null}
          {(p.nhanCot || [])[k] ? <text data-va-cham="svg_text" x={bx + bw / 2} y={yb + 26} fontSize={20} fontWeight={700} textAnchor="middle" fill={MAU_SKD.chu_mo}>{String(p.nhanCot![k]).slice(0, 8)}</text> : null}
          {nh > 0.01 ? <g opacity={nh}>
            <rect x={bx + bw / 2 - (rongChu(fmt(v), 22) + 20) / 2} y={yb - cao - ddy - 44} width={rongChu(fmt(v), 22) + 20} height={30} rx={15} fill="rgba(8,18,30,0.92)" stroke={MAU_SKD.ket} strokeWidth={1.6} />
            <text data-va-cham="svg_text" x={bx + bw / 2} y={yb - cao - ddy - 22} fontSize={22} fontWeight={800} textAnchor="middle" fill={MAU_SKD.ket}>{fmt(v)}</text>
          </g> : null}
        </g>;
      })}
      <Shimmer h={{x0: x, y0: y, x1: x + w, y1: yb}} ctx={ctx} id={uid} u={d.sang * 0.6} r={6} />
      {n ? <Chu n={n} /> : null}
    </>;
  }
  // đường cong: Catmull-Rom -> Bézier bậc 3 (mượt, đi qua mọi điểm)
  const P = gt.map((v, k) => [x + 16 + ((w - 32) * k) / Math.max(1, gt.length - 1), yb - caoMax * (v / mx)] as [number, number]);
  let dC = `M ${P[0][0]} ${P[0][1]}`;
  for (let k = 0; k < P.length - 1; k++) {
    const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)];
    dC += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  const dA = `${dC} L ${P[P.length - 1][0]} ${yb} L ${P[0][0]} ${yb} Z`;
  const pc = P[iN];
  const nhip = 0.5 + 0.5 * Math.sin(t * 3);
  const mL = d.sang > 0.01 ? tron(mauG, MAU_SKD.ket, d.sang * 0.5) : mauG;
  return <>
    <defs>
      <linearGradient id={`${uid}-a`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={mL} stopOpacity={0.3} /><stop offset="1" stopColor={mL} stopOpacity={0} />
      </linearGradient>
    </defs>
    {luoi}{truc}
    <path d={dA} fill={`url(#${uid}-a)`} opacity={d.ve} />
    <path d={dC} fill="none" stroke={toi(mL, 0.6)} strokeWidth={8} strokeLinecap="round" transform="translate(0 4)" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - d.ve} />
    <path d={dC} fill="none" stroke={mL} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - d.ve} />
    {d.ve > 0.95 && pc ? <g>
      <line x1={pc[0]} y1={pc[1]} x2={pc[0]} y2={yb} stroke={MAU_SKD.ket} strokeOpacity={0.6} strokeWidth={2} strokeDasharray="6 6" />
      <circle cx={pc[0]} cy={pc[1]} r={18 + 4 * nhip * d.sang} fill={MAU_SKD.ket} opacity={0.1 + 0.08 * d.sang} />
      <circle cx={pc[0]} cy={pc[1]} r={11} fill={MAU_SKD.ket} opacity={0.28} />
      <circle cx={pc[0]} cy={pc[1]} r={7} fill="#FFE2A8" stroke={MAU_SKD.ket} strokeWidth={2.5} />
      {d.sang > 0.01 && p.donVi ? (() => {
        // thẻ giá trị đặt NGANG điểm cực trị (phải, hết chỗ thì trái) — không đụng nhãn tên đồ thị phía trên
        const wv = rongChu(fmt(gt[iN]), 22) + 20;
        const xv = pc[0] + 22 + wv <= x + w + 10 ? pc[0] + 22 : pc[0] - 22 - wv;
        const yv = Math.max(y + 4, pc[1] - 15) + 18;
        return <g opacity={d.sang}>
          <rect x={xv} y={yv - 15} width={wv} height={30} rx={15} fill="rgba(8,18,30,0.92)" stroke={MAU_SKD.ket} strokeWidth={1.6} />
          <text data-va-cham="svg_text" x={xv + wv / 2} y={yv + 7} fontSize={22} fontWeight={800} textAnchor="middle" fill={MAU_SKD.ket}>{fmt(gt[iN])}</text>
        </g>;
      })() : null}
    </g> : null}
    {n ? <Chu n={n} /> : null}
  </>;
}

// thước đo kích thước kiểu bản vẽ kiến trúc: đường dẫn mảnh + đường gióng + 2 vạch chặn vuông góc + nhãn trong thẻ pill ở giữa
function VeThuoc({p, d, n}: {p: PhanTuSKD; d: DongPT; n?: NhanSKD}) {
  const x = so(p.x) ?? 0, y = so(p.y) ?? 0, x2 = so(p.x2) ?? 0, y2 = so(p.y2) ?? 0;
  const [dx, dy] = lechVuong(p);
  const L = Math.hypot(x2 - x, y2 - y) || 1;
  const ux = (x2 - x) / L, uy = (y2 - y) / L, nx = -uy, ny = ux;
  const a = [x + dx, y + dy], b = [x2 + dx, y2 + dy];
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const u = d.vao;
  const pa = [m[0] + (a[0] - m[0]) * u, m[1] + (a[1] - m[1]) * u], pb = [m[0] + (b[0] - m[0]) * u, m[1] + (b[1] - m[1]) * u];
  const lechL = Math.hypot(dx, dy);
  const s = Math.sign(dx * nx + dy * ny) || 1;
  const mauT = d.sang > 0.01 ? MAU_SKD.ket : MAU_SKD.chu;
  return <g data-thuoc-do opacity={0.95}>
    {lechL > 2 ? [[x, y], [x2, y2]].map(([gx, gy], k) => <line key={k} x1={gx + nx * s * 4} y1={gy + ny * s * 4} x2={gx + dx + nx * s * 8} y2={gy + dy + ny * s * 8} stroke={mauT} strokeOpacity={0.45} strokeWidth={1.5} />) : null}
    <line x1={pa[0]} y1={pa[1]} x2={pb[0]} y2={pb[1]} stroke={mauT} strokeOpacity={0.9} strokeWidth={2.2} />
    {u > 0.6 ? [a, b].map(([qx, qy], k) => <line key={`v${k}`} x1={qx - nx * 9} y1={qy - ny * 9} x2={qx + nx * 9} y2={qy + ny * 9} stroke={mauT} strokeWidth={2.6} strokeLinecap="round" />) : null}
    {n && u > 0.5 ? <Chu n={n} mau={mauT} pill op={interpolate(u, [0.5, 1], [0, 1])} /> : null}
  </g>;
}

// ───────── khung sân khấu: kính tối + lưới chấm tọa độ siêu mảnh (0,14) + vùng sáng tâm radialGradient (không blur) ─────────
const KhungSanKhau: React.FC<{rong: number; cao: number; idp: string}> = ({rong, cao, idp}) => {
  const g = 26;
  return (
    <div data-khung-san-khau-dong style={{position: 'absolute', inset: 0, borderRadius: 26, overflow: 'hidden', border: '1.5px solid rgba(92,225,230,0.16)',
      background: 'linear-gradient(180deg, rgba(22,50,74,0.34), rgba(8,20,30,0.30))', pointerEvents: 'none'}}>
      <svg width={rong} height={cao} style={{position: 'absolute', inset: 0}}>
        <defs>
          <pattern id={`${idp}-cham`} width={24} height={24} patternUnits="userSpaceOnUse">
            <circle cx={12} cy={12} r={1.4} fill="#CFE8FF" />
          </pattern>
          <radialGradient id={`${idp}-tam`} cx="0.5" cy="0.46" r="0.62">
            <stop offset="0" stopColor="#7FD8FF" stopOpacity={0.16} />
            <stop offset="0.55" stopColor="#3A7FB0" stopOpacity={0.06} />
            <stop offset="1" stopColor="#000000" stopOpacity={0} />
          </radialGradient>
          <linearGradient id={`${idp}-vien`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000000" stopOpacity={0} />
            <stop offset="1" stopColor="#000000" stopOpacity={0.28} />
          </linearGradient>
        </defs>
        <rect width={rong} height={cao} fill={`url(#${idp}-tam)`} />
        <rect width={rong} height={cao} fill={`url(#${idp}-cham)`} opacity={0.14} />
        <rect y={cao * 0.7} width={rong} height={cao * 0.3} fill={`url(#${idp}-vien)`} />
      </svg>
      {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([px, py], k) => (
        <div key={k} style={{position: 'absolute', width: g, height: g, left: px ? rong - g - 10 : 10, top: py ? cao - g - 10 : 10,
          borderColor: 'rgba(255,181,71,0.55)', borderStyle: 'solid', borderWidth: `${py ? 0 : 2}px ${px ? 2 : 0}px ${py ? 2 : 0}px ${px ? 0 : 2}px`}} />
      ))}
    </div>
  );
};

// gradient dùng chung của 1 sân khấu: bóng tiếp đất + bi cầu theo màu
const DefsChung: React.FC<{idp: string}> = ({idp}) => (
  <defs>
    <radialGradient id={`${idp}-bong`} cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stopColor="#000000" stopOpacity={0.5} />
      <stop offset="0.6" stopColor="#000000" stopOpacity={0.22} />
      <stop offset="1" stopColor="#000000" stopOpacity={0} />
    </radialGradient>
    {Object.keys(TOKEN_BI).map((k) => {
      const m = MAU_SKD[TOKEN_BI[k]];
      return <radialGradient key={k} id={`${idp}-bi-${k}`} cx="0.35" cy="0.3" r="0.78">
        <stop offset="0" stopColor={sang(m, 0.6)} /><stop offset="0.42" stopColor={m} /><stop offset="1" stopColor={toi(m, 0.6)} />
      </radialGradient>;
    })}
  </defs>
);

// tỉ lệ lấp đầy mục tiêu của khối hình chính trong khung khả dụng (78–86 %)
export const LAP_DAY_SKD = 0.84;

export const SanKhauDong: React.FC<{dac: DacTaSKD; t: number; fps: number; rong: number; cao: number; khung?: boolean; dem?: number}> = ({dac, t, fps, rong, cao, khung = true, dem = 16}) => {
  const idp = khung ? 'skdk' : 'skdo';
  const ds = React.useMemo(() => (dac.phan_tu || []).filter((p) => p && typeof p === 'object' && hopPhanTu(p)), [dac.phan_tu]);
  const byId = React.useMemo(() => new Map(ds.filter((p) => p.id).map((p) => [String(p.id), p])), [ds]);
  const nhanDs = React.useMemo(() => lapNhan(ds), [ds]);
  const nhan = React.useMemo(() => new Map(nhanDs.map((n) => [n.key, n])), [nhanDs]);
  const moc = React.useMemo(() => (dac.moc && dac.moc.length ? dac.moc : [0]), [dac.moc]);
  // auto-fit THEO BƯỚC: hộp bao những gì đang trên sân khấu chiếm ~84 % chiều giới hạn của khung khả dụng (căn giữa trọn chiều rộng);
  // đổi bước thì "camera" trượt mượt giữa 2 hộp bằng spring (tất định). Trần phóng 1,9 lần (chữ không thành khổng lồ).
  const vbBuoc = React.useMemo(() => moc.map((_, k) => {
    const h = hopToanCanh(ds, nhanDs, k + 1);
    const bw = Math.max(40, h.x1 - h.x0), bh = Math.max(40, h.y1 - h.y0);
    const W = rong - 2 * dem, H = cao - 2 * dem;
    const k2 = Math.min(1.9, LAP_DAY_SKD * Math.min(W / bw, H / bh));
    const bw2 = W / k2, bh2 = H / k2;
    return [h.x0 - (bw2 - bw) / 2, h.y0 - (bh2 - bh) / 2, bw2, bh2];
  }), [ds, nhanDs, moc, rong, cao, dem]);
  const tHien = dac.hetDe && t < dac.hetDe ? Math.min(t, tBuoc(moc, 2) - 0.01) : t;
  const sNay = buocTai(moc, tHien);
  const uCam = sNay > 1 ? lx((tHien - tBuoc(moc, sNay)) * fps, fps, {damping: 22, stiffness: 90, mass: 0.9}) : 1;
  const vbA = vbBuoc[Math.max(0, sNay - 2)] || vbBuoc[0], vbB = vbBuoc[sNay - 1] || vbBuoc[0];
  const vb = vbB.map((v, k) => (sNay > 1 ? vbA[k] + (v - vbA[k]) * Math.min(1, uCam) : v).toFixed(1)).join(' ');
  const ctx: Ctx = {idp, t: tHien, fps, moc};
  return (
    <div data-tu-sinh data-san-khau-dong style={{position: 'absolute', inset: 0}}>
      {khung ? <KhungSanKhau rong={rong} cao={cao} idp={idp} /> : null}
      <svg viewBox={vb} width={rong - 2 * dem} height={cao - 2 * dem} preserveAspectRatio="xMidYMid meet"
        style={{position: 'absolute', left: dem, top: dem, overflow: 'visible', fontFamily: FONT}}>
        <DefsChung idp={idp} />
        {ds.map((p, k) => (
          <VePhanTu key={String(p.id || k)} p={p} d={dongPhanTu(p, moc, tHien, fps)} ctx={ctx} nhan={nhan} byId={byId} />
        ))}
      </svg>
    </div>
  );
};
