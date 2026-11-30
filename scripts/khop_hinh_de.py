"""v102.7 — Stage-Topic Alignment Guard (cổng khớp hình – đề) chạy trong `chuanbi.py` TRƯỚC Pre-flight / TTS / render.

Chỉ áp dụng Khung 4 tầng ngắn THUC_TE / XAC_SUAT (bỏ qua Hình học & -10P). KHÔNG chặn bài (giữ sản lượng BP2):
mọi xung đột rõ ràng được TỰ SỬA tại chỗ, 0 API —
  (a) đề không có xe cộ / giao thông mà sân khấu có xe (xe_hoi, xe_di_chuyen, loai "xe")       -> dựng lại T2 tất định
  (b) đề diện tích 2D (vườn / rào / khu đất / sân chơi...) mà sân khấu là khối hộp 3D             -> sơ đồ vườn 2D nhìn từ trên
  (c) đề nêu số thẻ N / số hộp mà sân khấu khai báo lệch số lượng                                 -> sửa số tại chỗ hoặc dựng lại
  (d) đề thuộc dạng có mảnh động chuyên biệt (trải phẳng khối, rào vườn, thẻ 1..N chia nhóm dư, nhiều hộp nhiều màu,
      ngày sinh / quy tắc nhân, tăng trưởng / tối ưu) mà T2 hiện chỉ là khuôn chung (không có mã tu_sinh do AI viết)
      -> mảnh động theo từng bước của `du_phong_t2.py`.
Mã tu_sinh do AI viết chỉ bị thay khi có xung đột (a) / (b) / (c).
"""
import json
import re

import du_phong_t2 as dp

# Dạng bài mà du_phong_t2 có mảnh động riêng, đổi theo từng bước giải (đáng thay khuôn chung)
MANH_CHUYEN_BIET = {"tru_trai_phang", "vuon_chu_nhat_bo_song", "day_the_so", "hop_the_mau", "o_quy_tac_nhan", "do_thi_tang_truong"}

RE_XE_SAN_KHAU = re.compile(r"xe_hoi|xe_di_chuyen|xe_may|xe_dap|xe_buyt|\"loai\"\s*:\s*\"xe\"|\"ten\"\s*:\s*\"xe\"|con_duong", re.I)
RE_HOP_3D = re.compile(r"hinh_hop|hop_chu_nhat_3d|khoi_hop|hop_chu_nhat\b|tam_bia_gap_hop|mat_phang_cat_khoi|lap_phuong", re.I)


def _k4(kb):
    k4 = kb.get("khung4tang")
    return k4 if isinstance(k4, dict) else {}


def _chuoi_san_khau(kb):
    """Toàn bộ dữ liệu sân khấu T2 hiện có (khuôn 3D, sân khấu 2D, mã tu_sinh, vật trong cảnh) gộp thành 1 chuỗi để dò."""
    k4 = _k4(kb)
    phan = []
    for khoa in ("canh_3d_vector", "san_khau"):
        if k4.get(khoa):
            phan.append(json.dumps(k4[khoa], ensure_ascii=False))
    ma = (k4.get("tu_sinh") or {}).get("ma") if isinstance(k4.get("tu_sinh"), dict) else ""
    if ma:
        phan.append(str(ma))
    for c in kb.get("canh") or []:
        if isinstance(c, dict) and isinstance(c.get("minh_hoa"), dict):
            phan.append(json.dumps(c["minh_hoa"].get("du_lieu") or {}, ensure_ascii=False))
    return "\n".join(phan)


def _ma_ai(kb):
    ts = _k4(kb).get("tu_sinh")
    return isinstance(ts, dict) and bool(ts.get("ma")) and not ts.get("tu_cuu_t2")


def _sua_vat_the_canh(kb, N):
    """(c) vật 'the' trong minh họa từng cảnh (vd the_de_2 9 thẻ 1..9) lệch N -> đúng danh sách thẻ của đề. Trả số vật đã sửa."""
    ds = dp_ds_the(N)
    dem = 0
    for c in kb.get("canh") or []:
        du = (c.get("minh_hoa") or {}).get("du_lieu") if isinstance(c, dict) and isinstance(c.get("minh_hoa"), dict) else None
        for v in (du or {}).get("vat") or []:
            if isinstance(v, dict) and v.get("loai") == "the" and not v.get("ds_mau") and (int(v.get("so_luong") or 0) != len(ds) or list(v.get("ds") or []) != ds):
                v["so_luong"], v["ds"] = len(ds), list(ds)
                v["nhan"] = "%d tấm thẻ (1 → %d)" % (N, N)
                dem += 1
    return dem


def _sua_so_the_khuon(kb, N):
    """(c) khuôn 3D luoi_the_bi_xac_suat khai báo N lệch đề -> sửa tại chỗ (giữ nguyên khuôn). Trả True nếu đã sửa."""
    if _sua_vat_the_canh(kb, N) and not isinstance(_k4(kb).get("canh_3d_vector"), dict):
        return True
    c3 = _k4(kb).get("canh_3d_vector")
    if not isinstance(c3, dict) or "luoi_the" not in str(c3.get("khuon") or ""):
        return False
    ts = c3.setdefault("tham_so", {}) if isinstance(c3.get("tham_so", {}), dict) else None
    if ts is None or str(ts.get("vat") or "the") == "bi":
        return False
    cu = ts.get("N", ts.get("so"))
    if cu is not None and int(float(cu)) == min(int(N), 40):
        return False
    ts["N"] = min(int(N), 40)
    ts.pop("so", None)
    if isinstance(ts.get("nhan_tung"), list) and len(ts["nhan_tung"]) != ts["N"]:
        ts.pop("nhan_tung")
    return True


def _lech_so_the(kb, N):
    """(c) sân khấu có danh sách thẻ (vật 'the' / mảnh day_the_so / la_bai) mà số lượng lệch N của đề."""
    chuoi = _chuoi_san_khau(kb)
    if not chuoi:
        return False
    hien = len(dp_ds_the(N))
    for m in re.finditer(r"\"so_luong\"\s*:\s*(\d+)", chuoi):
        if int(m.group(1)) not in (N, hien):
            return True
    if re.search(r"\"ds\"\s*:\s*\[\s*\"1\"\s*,\s*\"2\"\s*,\s*\"3\"\s*,\s*\"4\"\s*,\s*\"5\"\s*,\s*\"6\"\s*,\s*\"7\"\s*,\s*\"8\"\s*,\s*\"9\"\s*\]", chuoi) and N != 9:
        return True   # 9 thẻ cam 1..9 khóa cứng (the_de_2) cho đề không phải 9 thẻ
    if _ma_ai(kb) and "la_bai_the_so" in chuoi:
        return True   # icon 1 lá bài ghi số lẻ cho đề có bộ thẻ 1..N
    return False


def dp_ds_the(N):
    try:
        import kho_manh_svg
        return kho_manh_svg.ds_the_hien(N)
    except Exception:   # noqa: BLE001
        return [str(i) for i in range(1, min(int(N), 12) + 1)]


def _san_khau_da_hop(kb, chon):
    """Sân khấu hiện có ĐÃ đúng dạng (không thay): đồ thị tăng trưởng 2D / khuôn parabol cho bài tăng trưởng - tối ưu;
    khuôn lưới thẻ / rút mẫu đúng N cho bài thẻ không chia nhóm dư."""
    k4 = _k4(kb)
    sk = k4.get("san_khau") if isinstance(k4.get("san_khau"), dict) else {}
    khuon = str((k4.get("canh_3d_vector") or {}).get("khuon") or "") if isinstance(k4.get("canh_3d_vector"), dict) else ""
    manh = chon.get("manh")
    if manh == "do_thi_tang_truong":
        return sk.get("loai") in ("tang_truong", "kinh_te_do_thi") or "parabol" in khuon
    if manh == "day_the_so" and not chon.get("nhom_du"):
        return (sk.get("loai") == "rut_mau") or "luoi_the" in khuon
    return False


def kiem_xung_dot(kb):
    """Trả danh sách mã xung đột hình – đề (không sửa)."""
    kb = kb if isinstance(kb, dict) else {}
    mon = str(kb.get("mon") or "").upper()
    if mon not in ("THUC_TE", "XAC_SUAT") or kb.get("hinh_phang_chuan") or kb.get("hinh_khong_gian"):
        return []
    if re.search(r"-10P$", str(kb.get("id") or kb.get("ma_bai") or ""), re.I):
        return []
    de = " ".join(str(kb.get(k) or "") for k in ("de_bai", "tieu_de", "can_tim"))
    chuoi = _chuoi_san_khau(kb)
    loi = []
    if chuoi and RE_XE_SAN_KHAU.search(chuoi) and not dp.la_de_xe_co(de):
        loi.append("XE_KHONG_CO_TRONG_DE")
    if chuoi and RE_HOP_3D.search(chuoi) and dp.la_de_vuon_rao(de):
        loi.append("HOP_3D_CHO_DE_2D")
    if mon == "XAC_SUAT":
        N = dp.trich_so_the(de)
        if N and re.search(r"thẻ|phiếu|đánh số", de.lower()) and _lech_so_the(kb, N):
            loi.append("LECH_SO_THE")
        hop = dp.trich_hop_the(de) if re.search(r"thẻ|phiếu", de.lower()) else None
        if hop and chuoi and re.search(r"\"the_de_\d+\"|\"id\"\s*:\s*\"the_de", chuoi):
            loi.append("LECH_SO_HOP")
    return loi


def canh_gac_khop_hinh(kb):
    """Kiểm + tự sửa tại chỗ. Trả dict {sua: [...], xung_dot: [...], manh}. Không bao giờ ném lỗi chặn bài."""
    kq = {"sua": [], "xung_dot": [], "manh": None}
    try:
        xd = kiem_xung_dot(kb)
    except Exception as e:   # noqa: BLE001
        return {"sua": [], "xung_dot": ["LOI_KIEM: " + str(e)[:80]], "manh": None}
    kq["xung_dot"] = xd
    mon = str(kb.get("mon") or "").upper()
    if mon not in ("THUC_TE", "XAC_SUAT") or kb.get("hinh_phang_chuan") or kb.get("hinh_khong_gian"):
        return kq
    if re.search(r"-10P$", str(kb.get("id") or kb.get("ma_bai") or ""), re.I):
        return kq
    chon = dp.chon_manh_du_phong(kb)
    kq["manh"] = chon.get("manh")
    # (c) sửa nhẹ tại chỗ: khuôn lưới thẻ chỉ lệch N -> chỉnh N, giữ khuôn
    if xd == ["LECH_SO_THE"] and not _ma_ai(kb) and chon.get("n_the") and (
            chon.get("manh") not in MANH_CHUYEN_BIET or (chon.get("manh") == "day_the_so" and not chon.get("nhom_du"))):
        if _sua_so_the_khuon(kb, chon["n_the"]):
            kq["sua"].append("khuôn lưới thẻ: N = %d theo đề" % chon["n_the"])
            return kq
    can_dung_lai = bool(xd)
    if not can_dung_lai and not _ma_ai(kb) and chon.get("manh") in MANH_CHUYEN_BIET and not _san_khau_da_hop(kb, chon):
        # (d) dạng có mảnh động chuyên biệt mà T2 đang là khuôn chung / sân khấu 2D chung -> mảnh động theo bước
        can_dung_lai = True
        kq["xung_dot"] = ["KHUON_CHUNG_CHO_DANG_" + chon["manh"].upper()]
    if can_dung_lai:
        r = dp.cuu_kb_t2(kb)
        if r.get("ok"):
            kq["sua"].append("T2 dựng lại tất định: %s (%d lớp, 0 API) vì %s" % (r.get("manh"), r.get("so_lop", 0), ", ".join(kq["xung_dot"])))
    return kq
