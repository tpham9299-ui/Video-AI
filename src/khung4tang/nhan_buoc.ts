// v99.2 — Nhãn phụ sau viên thuốc "BƯỚC n" ở T1 (TangTieuDe.tsx). Hàm THUẦN, bản đôi của
// scripts/khung4tang_v99.py nhan_phu_buoc và KiemTraHinh.gs nhanPhuBuoc_ (test so khớp ở test_v99_2_gs.cjs).
// Kịch bản ghi nhan = "Bước 1" -> T1 từng hiện "BƯỚC 2 | BƯỚC 1": bỏ tiền tố "Bước n" (giữ phần tên pha sau dấu ":"),
// rỗng -> tên pha ngắn (bước đầu "Đề bài", bước cuối "Kết luận", giữa để trống = chỉ còn viên thuốc).

const RE_LA_BUOC = /^(?:bước|buoc|step)\s*(?:\d|[:.\-–—·|/]|$)/i;   // "Bước ngoặt" là cụm có nghĩa -> giữ
const RE_TIEN_TO = /^\s*(?:bước|buoc|step)\s*\d*\s*[:.\-–—·|/]*\s*/i;

export function nhanPhuBuoc(nhan: string | undefined | null, j = 0, n = 0): string {
  const s = String(nhan ?? '').trim();
  if (!RE_LA_BUOC.test(s)) return s;
  const con = s.replace(RE_TIEN_TO, '').trim();
  if (con) return con.charAt(0).toUpperCase() + con.slice(1);
  if (n && j === 0) return 'Đề bài';
  if (n && j === n - 1) return 'Kết luận';
  return '';
}

// v102.3 — số bước HIỂN THỊ luôn liên tục từ "BƯỚC 1" sau Intro. Bước nằm trọn trong Intro (bước kế tiếp bắt đầu trước khi
// Intro bắt đầu tan, G - 0,3 s) không bao giờ lộ trên màn -> không được tính, tránh T1 nhảy thẳng "BƯỚC 2".
// v102.6 (VD261130-081208-0, TT261130-002750-0 vẫn hiện "BƯỚC 2" ở cảnh đầu sau Intro):
//  (a) bước chỉ LÓE < 1 s sau khi Intro tan (bước kế tiếp bắt đầu trước G + 1 s) cũng không được tính;
//  (b) cảnh ĐỀ BÀI luôn là "BƯỚC 1": bước móc câu / mở đầu đứng TRƯỚC bước đề bài (j <= 2) không đánh số.
const RE_DE_BAI = /đề\s*bài|đọc\s*đề|tóm\s*tắt\s*đề|dữ\s*kiện|^\s*đề\s*$/i;
export const LO_SAU_INTRO = 1.0;
export function soBuocAnTrongIntro(moc: number[], G: number, nhan?: (string | undefined | null)[]): number {
  let an = 0;
  if (G > 0) {
    for (let j = 0; j + 1 < moc.length; j++) {
      if (moc[j + 1] <= G + LO_SAU_INTRO) an = j + 1;
      else break;
    }
  }
  if (nhan && nhan.length > 1) {
    const jDe = nhan.findIndex((x) => RE_DE_BAI.test(String(x ?? '')));
    if (jDe > 0 && jDe <= 2) an = Math.max(an, jDe);
  }
  return Math.min(an, Math.max(0, moc.length - 1));
}
// Bước bị ẩn số (móc câu trước Đề bài) vẫn có thể hiện thoáng qua -> trả 0 (TangTieuDe in "MỞ ĐẦU" thay vì "BƯỚC 1" lặp)
export const soHienBuoc = (i: number, an: number) => (i < an ? 0 : i + 1 - an);
