"""v103 (Phần 1/2) — SÂN KHẤU ĐỘNG `sanKhauDong`: đặc tả minh họa Tầng 2 KHỚP ĐỀ BÀI cho 2 dòng Thực tế (TT) và Xác suất (VD).

Gemini (BP2, `SanKhau.gs lapSanKhauDong_`) mô tả TRỰC TIẾP đối tượng thật của đề trên hệ tọa độ chuẩn viewBox 0 0 920 500
bằng phần tử khai báo an toàn (không mã, không <script>, không blur, không foreignObject):

    {"viewBox": [0, 0, 920, 500], "mo_ta": "...",
     "phan_tu": [{"loai": "grid", "id": "luoi", "x": 300, "y": 60, "w": 330, "h": 330, "hang": 3, "cot": 3,
                  "o_khoet": [0, 2, 6, 8], "danh_so": true, "hienTuBuoc": 1, "gachBoOBuoc": [2],
                  "nhanManhOBuoc": [3], "hieuUngVao": "draw"}, ...]}

Loại phần tử: rect | circle | polygon | line | path | arrow | grid | box_item | tree_node | label.
Trạng thái theo bước (bước đánh số 1..N như viên thuốc "BƯỚC n"): `hienTuBuoc` (xuất hiện từ bước), `nhanManhOBuoc`
(phát sáng / viền nổi ở các bước đó), `gachBoOBuoc` (từ bước nhỏ nhất trong mảng trở đi: tô đỏ + mờ + gạch chéo —
khoét góc, loại biến cố...), `doiTrangThai` [{buoc, trang_thai}] cho box_item (dong | mo | bi_loai | chon),
`hieuUngVao` fade | pop | slide_out | draw.

Cổng kiểm định (bản đôi JS: `SanKhau.gs kiemSanKhauDong_`, test so khớp `scripts/test_san_khau_dong_gs.cjs`):
  SKD_RONG, SKD_LOAI_LA, SKD_CAM, SKD_PATH, SKD_THIEU_TOA_DO, SKD_TRAN_KHUNG, SKD_NHAN_DAI,
  SKD_THIEU_HINH (< 4 phần tử hình trực quan — nhãn và hộp chữ không tính; grid = min(4, m×n), box_item có bi = 2), SKD_SO_DO_CHU (sơ đồ khung chữ tóm tắt đề),
  SKD_DUNG_IM (< 3 bước có biến đổi thị giác), SKD_BUOC_VUOT (mốc bước > số bước của kịch bản).

`gan_san_khau_dong` biên dịch đặc tả hợp lệ sang lớp `props.khung4tang.tuSinh` (viewBox 800×540, mỗi bước có thay đổi =
1 ảnh chụp SVG cùng nhóm "skd" thay nhau) -> SanKhauTuSinh.tsx dựng như sân khấu tự sinh, ưu tiên trên mọi hình mẫu cứng.
"""
import copy
import json
import math
import os
import re
import sys
import unicodedata
from xml.sax.saxutils import escape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

VIEW_W, VIEW_H = 920.0, 500.0
DICH_W, DICH_H = 800.0, 540.0
TY_LE = DICH_W / VIEW_W
LECH_Y = (DICH_H - VIEW_H * TY_LE) / 2.0
LOAI = ("rect", "circle", "polygon", "line", "path", "arrow", "grid", "box_item", "tree_node", "label")
TRANG_THAI = ("dong", "mo", "bi_loai", "chon")
HIEU_UNG = ("fade", "pop", "slide_out", "draw")
TOI_DA_NHAN = 24
TOI_DA_PHAN_TU = 40
TOI_THIEU_TRUC_QUAN = 4
TOI_THIEU_BUOC_DOI = 3
CO_CHU = 26.0          # đơn vị đặc tả -> 26 × 800/920 = 22,6 px trong viewBox 800×540 (sàn chữ 22 px của sân khấu)
NUT_CAY_R = 22.0
HOP_CHU_TOI_THIEU = 10  # rect có nhãn >= 10 ký tự = hộp chữ (không tính là hình trực quan)
RE_CAM = re.compile(r"<|script|foreignobject|blur|javascript:|filter\s*[:=(]|url\(", re.I)
RE_SO_DO_CHU = re.compile(r"mục\s*tiêu|yêu\s*cầu|tóm\s*tắt|cần\s*tìm|giả\s*thiết|dữ\s*kiện|đề\s*bài", re.I)
RE_PATH_LENH = re.compile(r"[A-Za-z]")
MAU_TOKEN = {"cyan": "nhan", "nhan": "nhan", "xanh_duong": "nhan", "vang": "ket", "ket": "ket", "cam": "ket",
             "do": "sai", "sai": "sai", "hong": "sai", "xanh": "dung", "xanh_la": "dung", "dung": "dung", "ngoc": "dung",
             "xam": "cu", "cu": "cu", "trang": "chu", "chu": "chu"}
MAU_BI = {"do": "sai", "xanh": "nhan", "xanh_duong": "nhan", "xanh_la": "dung", "vang": "ket", "trang": "chu", "den": "cu", "xam": "cu"}


def _mau():
    try:
        import ve25d
        return dict(ve25d.MAU)
    except Exception:   # noqa: BLE001
        return {"nhan": "#5CE1E6", "ket": "#FFB547", "cu": "#7C8DA6", "chu": "#E9EEF5", "chu_mo": "#B8C4D6",
                "mat": "#16324A", "nen": "#0B1A26", "dung": "#6BE38C", "sai": "#FF6B6B"}


MAU = _mau()


# ------------------------------------------------------------------ tiện ích số / bước
def _so(v):
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)) and math.isfinite(v):
        return float(v)
    if isinstance(v, str) and re.fullmatch(r"\s*-?\d+(?:\.\d+)?\s*", v):
        return float(v)
    return None


def _ds_buoc(v):
    if v is None or v == "":
        return []
    vs = v if isinstance(v, list) else [v]
    ra = []
    for x in vs:
        n = _so(x)
        if n is not None and n >= 0:
            ra.append(int(n))
    return sorted(set(ra))


def _hien_tu(p):
    n = _so(p.get("hienTuBuoc"))
    return max(1, int(n)) if n is not None else 1


def _diem(p):
    """polygon: diem = [[x, y], ...] hoặc [x1, y1, x2, y2, ...]."""
    d = p.get("diem")
    if not isinstance(d, list):
        return []
    if d and all(isinstance(q, list) for q in d):
        ra = [(_so(q[0]), _so(q[1])) for q in d if len(q) >= 2]
    else:
        so = [_so(x) for x in d]
        ra = list(zip(so[0::2], so[1::2]))
    return [(x, y) for x, y in ra if x is not None and y is not None]


def _path_diem(d):
    """Điểm của path (chỉ lệnh TUYỆT ĐỐI M L H V C S Q T A Z). Trả (điểm, lỗi)."""
    lenh = RE_PATH_LENH.findall(d)
    if any(c not in "MLHVCSQTAZ" for c in lenh):
        return [], "SKD_PATH: path chỉ dùng lệnh tuyệt đối M L H V C S Q T A Z"
    pts, x0, y0 = [], 0.0, 0.0
    for m in re.finditer(r"([MLHVCSQTAZ])([^MLHVCSQTAZ]*)", d):
        c = m.group(1)
        so = [float(x) for x in re.findall(r"-?\d*\.?\d+(?:e-?\d+)?", m.group(2))]
        if c == "Z":
            continue
        if c == "H":
            pts += [(x, y0) for x in so]
        elif c == "V":
            pts += [(x0, y) for y in so]
        elif c == "A":
            pts += [(so[k + 5], so[k + 6]) for k in range(0, len(so) - 6, 7)]
        else:
            pts += list(zip(so[0::2], so[1::2]))
        if pts:
            x0, y0 = pts[-1]
    return pts, ""


def _nfc(s):
    return unicodedata.normalize("NFC", str(s or ""))


def _rong_chu(s, co=CO_CHU):
    return len(_nfc(s)) * co * 0.56


def _hop(p):
    """Hộp bao (x0, y0, x1, y1) của phần tử theo hệ 920×500, hoặc None nếu thiếu tọa độ."""
    loai = p.get("loai")
    x, y, w, h, r = (_so(p.get(k)) for k in ("x", "y", "w", "h", "r"))
    nhan = _nfc(p.get("nhan"))
    if loai in ("rect", "grid", "box_item"):
        if None in (x, y, w, h) or w <= 0 or h <= 0:
            return None
        return (x, y, x + w, y + h)
    if loai == "circle":
        if None in (x, y, r) or r <= 0:
            return None
        return (x - r, y - r, x + r, y + r)
    if loai == "tree_node":
        if None in (x, y):
            return None
        rr = NUT_CAY_R
        x1 = x + rr + (8 + _rong_chu(nhan) if len(nhan) > 3 else 0)
        return (x - rr, y - rr, x1, y + rr)
    if loai in ("line", "arrow"):
        x2, y2 = _so(p.get("x2")), _so(p.get("y2"))
        if None in (x, y, x2, y2):
            return None
        return (min(x, x2), min(y, y2), max(x, x2), max(y, y2))
    if loai == "polygon":
        pts = _diem(p)
        if len(pts) < 3:
            return None
        xs, ys = zip(*pts)
        return (min(xs), min(ys), max(xs), max(ys))
    if loai == "path":
        pts, loi = _path_diem(str(p.get("d") or ""))
        if loi or len(pts) < 2:
            return None
        xs, ys = zip(*pts)
        return (min(xs), min(ys), max(xs), max(ys))
    if loai == "label":
        if None in (x, y) or not nhan.strip():
            return None
        rw = _rong_chu(nhan)
        return (x - rw / 2.0, y - CO_CHU, x + rw / 2.0, y + 6)
    return None


def _la_hop_chu(p):
    return p.get("loai") == "rect" and len(_nfc(p.get("nhan")).strip()) >= HOP_CHU_TOI_THIEU


def _trong_so_truc_quan(p):
    loai = p.get("loai")
    if loai == "label" or _la_hop_chu(p):
        return 0
    if loai == "grid":
        hang, cot = _so(p.get("hang")) or 0, _so(p.get("cot")) or 0
        return int(min(4, max(0, hang) * max(0, cot)))
    if loai == "box_item" and any(str(b if not isinstance(b, dict) else b.get("mau") or "").strip()
                                  for b in (p.get("bi") if isinstance(p.get("bi"), list) else []) + (p.get("the") if isinstance(p.get("the"), list) else [])):
        return 2   # hộp + các viên bi bên trong (vật thể thật của đề)
    return 1


def _chuoi(p):
    """Mọi chuỗi trong phần tử (để soi nội dung cấm)."""
    ra = []

    def duyet(v):
        if isinstance(v, str):
            ra.append(v)
        elif isinstance(v, list):
            for x in v:
                duyet(x)
        elif isinstance(v, dict):
            for k, x in v.items():
                ra.append(str(k))
                duyet(x)
    duyet(p)
    return ra


def doc_san_khau_dong(kb):
    """Lấy đặc tả từ kb (`sanKhauDong` | `san_khau_dong` | khung4tang.san_khau_dong)."""
    if not isinstance(kb, dict):
        return None
    k4 = kb.get("khung4tang") if isinstance(kb.get("khung4tang"), dict) else {}
    for sk in (kb.get("sanKhauDong"), kb.get("san_khau_dong"), k4.get("sanKhauDong"), k4.get("san_khau_dong")):
        if isinstance(sk, dict) and isinstance(sk.get("phan_tu"), list):
            return sk
    return None


def so_buoc_kb(kb):
    k4 = (kb or {}).get("khung4tang") if isinstance((kb or {}).get("khung4tang"), dict) else {}
    return len([b for b in (k4.get("buoc") or []) if isinstance(b, dict)])


# ------------------------------------------------------------------ cổng kiểm định
def kiem_san_khau_dong(sk, so_buoc=None):
    """Danh sách lỗi (chuỗi "MÃ: chi tiết"); rỗng = đạt. Cùng luật với SanKhau.gs kiemSanKhauDong_."""
    if not isinstance(sk, dict) or not isinstance(sk.get("phan_tu"), list) or not sk["phan_tu"]:
        return ["SKD_RONG: thiếu sanKhauDong.phan_tu"]
    ds = [p for p in sk["phan_tu"] if isinstance(p, dict)]
    loi = []
    if len(ds) > TOI_DA_PHAN_TU:
        loi.append("SKD_RONG: quá %d phần tử" % TOI_DA_PHAN_TU)
    trong_so, hop_chu, buoc_doi = 0, 0, set()
    for i, p in enumerate(ds):
        ten = str(p.get("id") or "#%d" % (i + 1))
        loai = p.get("loai")
        if loai not in LOAI:
            loi.append("SKD_LOAI_LA: %s loại '%s' không hỗ trợ" % (ten, loai))
            continue
        if any(RE_CAM.search(s) for s in _chuoi(p)):
            loi.append("SKD_CAM: %s chứa nội dung cấm (<script, foreignObject, blur, url, thẻ HTML)" % ten)
            continue
        if loai == "path":
            _, lp = _path_diem(str(p.get("d") or ""))
            if lp:
                loi.append(lp + " (" + ten + ")")
                continue
        hop = _hop(p)
        if hop is None:
            loi.append("SKD_THIEU_TOA_DO: %s (%s) thiếu / sai tọa độ" % (ten, loai))
            continue
        if hop[0] < 0 or hop[1] < 0 or hop[2] > VIEW_W or hop[3] > VIEW_H:
            loi.append("SKD_TRAN_KHUNG: %s (%s) ra ngoài khung 0..920 × 0..500 (%.0f,%.0f → %.0f,%.0f)" % ((ten, loai) + tuple(hop)))
        for k in ("nhan", "xac_suat"):
            s = _nfc(p.get(k))
            if len(s) > TOI_DA_NHAN:
                loi.append("SKD_NHAN_DAI: %s.%s dài %d > %d ký tự ('%s…')" % (ten, k, len(s), TOI_DA_NHAN, s[:20]))
            if RE_SO_DO_CHU.search(s):
                loi.append("SKD_SO_DO_CHU: %s là ô chữ tóm tắt đề ('%s') — vẽ đối tượng thật của đề" % (ten, s[:24]))
        trong_so += _trong_so_truc_quan(p)
        hop_chu += 1 if _la_hop_chu(p) else 0
        ht = _hien_tu(p)
        if ht > 1:
            buoc_doi.add(ht)
        buoc_doi.update(_ds_buoc(p.get("nhanManhOBuoc")))
        buoc_doi.update(_ds_buoc(p.get("gachBoOBuoc")))
        buoc_doi.update(b for b in _ds_buoc(p.get("anTuBuoc")) + _ds_buoc(p.get("danhSoTuBuoc")) if b > 1)   # v103 Phần 2
        for d in p.get("doiTrangThai") or []:
            if isinstance(d, dict) and str(d.get("trang_thai")) in TRANG_THAI:
                buoc_doi.update(_ds_buoc(d.get("buoc")))
        if so_buoc:
            moc = [ht] + _ds_buoc(p.get("nhanManhOBuoc")) + _ds_buoc(p.get("gachBoOBuoc"))
            if max(moc) > so_buoc:
                loi.append("SKD_BUOC_VUOT: %s gắn bước %d > %d bước của kịch bản" % (ten, max(moc), so_buoc))
    if trong_so < TOI_THIEU_TRUC_QUAN:
        loi.append("SKD_THIEU_HINH: chỉ %d phần tử hình trực quan (< %d; nhãn và hộp chữ không tính)" % (trong_so, TOI_THIEU_TRUC_QUAN))
    if hop_chu >= 3 and hop_chu >= trong_so:
        loi.append("SKD_SO_DO_CHU: %d hộp chữ chiếm ưu thế — cấm sơ đồ khung chữ tóm tắt đề" % hop_chu)
    if len(buoc_doi) < TOI_THIEU_BUOC_DOI:
        loi.append("SKD_DUNG_IM: chỉ %d bước có biến đổi thị giác (cần >= %d: hienTuBuoc / nhanManhOBuoc / gachBoOBuoc)" % (len(buoc_doi), TOI_THIEU_BUOC_DOI))
    return loi


def hop_le(sk, so_buoc=None):
    return not kiem_san_khau_dong(sk, so_buoc)


# ------------------------------------------------------------------ biên dịch sang SVG 800×540
def _X(x):
    return round(float(x) * TY_LE, 1)


def _Y(y):
    return round(float(y) * TY_LE + LECH_Y, 1)


def _L(v):
    return round(float(v) * TY_LE, 1)


def _mau_pt(p, md="nhan"):
    m = str(p.get("mau") or "").strip().lower().replace(" ", "_")
    return MAU.get(MAU_TOKEN.get(m, md), MAU["nhan"])


def _chu(x, y, s, co=CO_CHU, mau=None, dam=True, neo="middle"):
    return '<text x="%s" y="%s" font-size="%s" font-weight="%s" text-anchor="%s" fill="%s">%s</text>' % (
        _X(x), _Y(y), round(co * TY_LE, 1), 800 if dam else 600, neo, mau or MAU["chu"], escape(str(s)[:TOI_DA_NHAN]))


def _gach_cheo(h):
    x0, y0, x1, y1 = h
    return ('<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-width="5" stroke-linecap="round"/>'
            '<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-width="5" stroke-linecap="round"/>') % (
        _X(x0), _Y(y0), _X(x1), _Y(y1), MAU["sai"], _X(x1), _Y(y0), _X(x0), _Y(y1), MAU["sai"])


def _net(mau, sang, gach):
    if gach:
        return MAU["sai"], 4, 0.12
    if sang:
        return MAU["ket"], 7, 0.32
    return mau, 4, 0.18


def _trang_thai_hop(p, s):
    tt = str(p.get("trang_thai") or "dong")
    tt = tt if tt in TRANG_THAI else "dong"
    for d in sorted([d for d in p.get("doiTrangThai") or [] if isinstance(d, dict)], key=lambda d: _so(d.get("buoc")) or 0):
        b = _so(d.get("buoc"))
        if b is not None and b <= s and str(d.get("trang_thai")) in TRANG_THAI:
            tt = str(d.get("trang_thai"))
    return tt


def _an_tu(p):
    """v103 Phần 2: `anTuBuoc` — phần tử rút khỏi sân khấu từ bước này (vd. hình lớn nhường chỗ 5 hình nhỏ)."""
    n = _so(p.get("anTuBuoc"))
    return int(n) if n is not None and int(n) > _hien_tu(p) else None


def _trang_thai(p, s):
    gb = _ds_buoc(p.get("gachBoOBuoc"))
    an = _an_tu(p)
    so_tu = _so(p.get("danhSoTuBuoc"))
    return (_hien_tu(p) <= s and (an is None or s < an), s in _ds_buoc(p.get("nhanManhOBuoc")), bool(gb) and min(gb) <= s,
            _trang_thai_hop(p, s) if p.get("loai") == "box_item" else "",
            bool(p.get("danh_so")) and s >= max(_hien_tu(p), int(so_tu) if so_tu is not None else 0))


def _ve(p, s, ds_id):
    hien, sang, gach, tt, co_so = _trang_thai(p, s)
    if not hien:
        return ""
    loai = p["loai"]
    mau = _mau_pt(p)
    net, day, mo = _net(mau, sang, gach and loai not in ("grid",))
    op = ' opacity="0.45"' if gach and loai not in ("grid", "label") else ""
    nhan = str(p.get("nhan") or "").strip()
    x, y, w, h, r = (_so(p.get(k)) for k in ("x", "y", "w", "h", "r"))
    ra = []
    if loai == "rect":
        ra.append('<rect x="%s" y="%s" width="%s" height="%s" rx="10" fill="%s" fill-opacity="%s" stroke="%s" stroke-width="%s"/>'
                  % (_X(x), _Y(y), _L(w), _L(h), net, mo, net, day))
        if nhan:
            ra.append(_chu(x + w / 2, y + h / 2 + CO_CHU * 0.35, nhan))
        if gach:
            ra.append(_gach_cheo((x, y, x + w, y + h)))
    elif loai == "circle":
        ra.append('<circle cx="%s" cy="%s" r="%s" fill="%s" fill-opacity="%s" stroke="%s" stroke-width="%s"/>'
                  % (_X(x), _Y(y), _L(r), net, mo, net, day))
        if nhan:
            ra.append(_chu(x, y + CO_CHU * 0.35, nhan))
        if gach:
            ra.append(_gach_cheo((x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7)))
    elif loai == "polygon":
        pts = _diem(p)
        ra.append('<polygon points="%s" fill="%s" fill-opacity="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>'
                  % (" ".join("%s,%s" % (_X(a), _Y(b)) for a, b in pts), net, mo, net, day))
        if nhan:
            cx, cy = sum(a for a, _ in pts) / len(pts), sum(b for _, b in pts) / len(pts)
            ra.append(_chu(cx, cy + CO_CHU * 0.35, nhan))
        if gach:
            ra.append(_gach_cheo(_hop(p)))
    elif loai in ("line", "arrow"):
        x2, y2 = _so(p.get("x2")), _so(p.get("y2"))
        ra.append('<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-width="%s" stroke-linecap="round"%s/>'
                  % (_X(x), _Y(y), _X(x2), _Y(y2), net, max(day, 5), ' stroke-dasharray="10 8"' if gach else ""))
        if loai == "arrow":
            goc = math.atan2(y2 - y, x2 - x)
            dau = [(x2, y2), (x2 - 18 * math.cos(goc - 0.45), y2 - 18 * math.sin(goc - 0.45)),
                   (x2 - 18 * math.cos(goc + 0.45), y2 - 18 * math.sin(goc + 0.45))]
            ra.append('<polygon points="%s" fill="%s"/>' % (" ".join("%s,%s" % (_X(a), _Y(b)) for a, b in dau), net))
        if nhan:
            ra.append(_chu((x + x2) / 2, (y + y2) / 2 - 12, nhan, mau=net if sang else None))
    elif loai == "path":
        d = str(p.get("d") or "")
        kin = "Z" in d
        ra.append('<path d="%s" fill="%s" fill-opacity="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round" stroke-linecap="round"/>'
                  % (_doi_path(d), net if kin else "none", mo if kin else 0, net, day))
        if nhan:
            h0 = _hop(p)
            ra.append(_chu((h0[0] + h0[2]) / 2, h0[1] - 10 if h0[1] > CO_CHU + 10 else h0[3] + CO_CHU, nhan))
    elif loai == "grid":
        hang, cot = int(_so(p.get("hang")) or 1), int(_so(p.get("cot")) or 1)
        khoet = set(_ds_buoc(p.get("o_khoet")))
        to = set(_ds_buoc(p.get("o_to")))
        cw, ch = w / max(1, cot), h / max(1, hang)
        so_thu_tu = 0
        for k in range(hang * cot):
            i, j = divmod(k, cot)
            ox, oy = x + j * cw, y + i * ch
            if k in khoet and gach:
                ra.append('<rect x="%s" y="%s" width="%s" height="%s" fill="%s" fill-opacity="0.10" stroke="%s" stroke-width="3" stroke-dasharray="8 6" opacity="0.6"/>'
                          % (_X(ox), _Y(oy), _L(cw), _L(ch), MAU["sai"], MAU["sai"]))
                ra.append(_gach_cheo((ox + cw * 0.18, oy + ch * 0.18, ox + cw * 0.82, oy + ch * 0.82)))
                continue
            cm, cd, cmo = (MAU["ket"], 6, 0.30) if sang else ((MAU["ket"], 4, 0.26) if k in to else (mau, 3, 0.14))
            ra.append('<rect x="%s" y="%s" width="%s" height="%s" fill="%s" fill-opacity="%s" stroke="%s" stroke-width="%s"/>'
                      % (_X(ox), _Y(oy), _L(cw), _L(ch), cm, cmo, cm, cd))
            if co_so and k not in khoet:   # đánh số các ô CÒN LẠI (ô sẽ khoét không mang số)
                so_thu_tu += 1
                if min(cw, ch) >= CO_CHU * 1.3:
                    ra.append(_chu(ox + cw / 2, oy + ch / 2 + CO_CHU * 0.35, so_thu_tu))
        if nhan:
            ra.append(_chu(x + w / 2, y - 12 if y > CO_CHU + 12 else y + h + CO_CHU + 4, nhan))
    elif loai == "box_item":
        net_h = MAU["ket"] if tt == "chon" and not gach else net
        day_h = 7 if tt == "chon" else day
        nap = 0.22 * h
        ra.append('<rect x="%s" y="%s" width="%s" height="%s" rx="8" fill="%s" fill-opacity="%s" stroke="%s" stroke-width="%s"/>'
                  % (_X(x), _Y(y + nap), _L(w), _L(h - nap), net_h, mo, net_h, day_h))
        if tt == "mo":   # nắp bật nghiêng
            ra.append('<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-width="%s" stroke-linecap="round"/>'
                      % (_X(x), _Y(y + nap), _X(x + w * 0.55), _Y(max(0, y + nap - w * 0.45)), net_h, day_h))
        else:
            ra.append('<rect x="%s" y="%s" width="%s" height="%s" rx="6" fill="%s" fill-opacity="%s" stroke="%s" stroke-width="%s"/>'
                      % (_X(x - 6), _Y(y + nap * 0.35), _L(w + 12), _L(nap * 0.65), net_h, mo + 0.1, net_h, day_h))
        bi = [str(b).strip().lower() for b in p.get("bi") or [] if str(b).strip()][:12]
        if bi and tt in ("mo", "chon", "bi_loai"):
            n = len(bi)
            cot_bi = max(1, min(n, int((w - 16) // 30) or 1))
            rb = min(13.0, (w - 16) / (cot_bi * 2.4))
            for k, b in enumerate(bi):
                i, j = divmod(k, cot_bi)
                cx = x + 8 + rb * 1.2 + j * rb * 2.4
                cy = y + h - 8 - rb * 1.2 - i * rb * 2.4
                if cy - rb < y + nap:
                    break
                ra.append('<circle cx="%s" cy="%s" r="%s" fill="%s" stroke="%s" stroke-width="2"/>'
                          % (_X(cx), _Y(cy), _L(rb), MAU.get(MAU_BI.get(b, "nhan"), MAU["nhan"]), MAU["nen"]))
        elif tt == "dong":
            ra.append(_chu(x + w / 2, y + nap + (h - nap) / 2 + CO_CHU * 0.35, "?", mau=MAU["chu_mo"] if "chu_mo" in MAU else None))
        if nhan:
            ra.append(_chu(x + w / 2, y + h + CO_CHU + 2 if y + h + CO_CHU + 2 <= VIEW_H else y - 8, nhan))
        if gach or tt == "bi_loai":
            ra.append(_gach_cheo((x, y + nap, x + w, y + h)))
            op = ' opacity="0.45"'
    elif loai == "tree_node":
        cha = ds_id.get(str(p.get("cha") or ""))
        if cha is not None and _trang_thai(cha, s)[0]:
            cx, cy = _so(cha.get("x")), _so(cha.get("y"))
            if cx is not None and cy is not None:
                ra.insert(0, '<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-width="%s" stroke-linecap="round"%s/>'
                          % (_X(cx), _Y(cy), _X(x), _Y(y), net, max(day, 4), ' stroke-dasharray="10 8"' if gach else ""))
                xs = str(p.get("xac_suat") or "").strip()
                if xs:
                    ra.append(_chu((cx + x) / 2, (cy + y) / 2 - 10, xs, co=CO_CHU, mau=MAU["ket"] if sang else MAU["chu"]))
        ra.append('<circle cx="%s" cy="%s" r="%s" fill="%s" fill-opacity="%s" stroke="%s" stroke-width="%s"/>'
                  % (_X(x), _Y(y), _L(NUT_CAY_R), net, max(mo, 0.25), net, day))
        if nhan:
            if len(nhan) <= 3:
                ra.append(_chu(x, y + CO_CHU * 0.35, nhan))
            else:
                ra.append(_chu(x + NUT_CAY_R + 8, y + CO_CHU * 0.35, nhan, neo="start"))
    elif loai == "label":
        ra.append(_chu(x, y, nhan, mau=MAU["ket"] if sang else (MAU["sai"] if gach else _mau_pt(p, "chu"))))
    if not ra:
        return ""
    return '<g data-skd="%s"%s>%s</g>' % (escape(str(p.get("id") or loai))[:24], op, "".join(ra))


def _doi_path(d):
    """Đổi tọa độ path tuyệt đối 920×500 -> 800×540 (A: rx, ry, x, y; giữ góc + cờ)."""
    ra = []
    for m in re.finditer(r"([MLHVCSQTAZ])([^MLHVCSQTAZ]*)", d):
        c = m.group(1)
        so = [float(x) for x in re.findall(r"-?\d*\.?\d+(?:e-?\d+)?", m.group(2))]
        if c == "Z":
            ra.append("Z")
            continue
        if c == "H":
            moi = [_X(v) for v in so]
        elif c == "V":
            moi = [_Y(v) for v in so]
        elif c == "A":
            moi = []
            for k in range(0, len(so) - 6, 7):
                rx, ry, rot, f1, f2, ax, ay = so[k:k + 7]
                moi += [_L(rx), _L(ry), rot, int(f1), int(f2), _X(ax), _Y(ay)]
        else:
            moi = []
            for k in range(0, len(so) - 1, 2):
                moi += [_X(so[k]), _Y(so[k + 1])]
        ra.append(c + " ".join(str(v) for v in moi))
    return " ".join(ra)


def dung_lop_san_khau_dong(sk, so_buoc):
    """Danh sách lớp {buoc (0-based), svg, hieu_ung, nhom} — 1 ảnh chụp toàn cảnh mỗi khi trạng thái đổi."""
    import tu_sinh_svg
    ds = [p for p in sk.get("phan_tu") or [] if isinstance(p, dict) and p.get("loai") in LOAI]
    ds_id = {str(p.get("id")): p for p in ds if p.get("id")}
    so_buoc = max(1, int(so_buoc or 1))
    lop, dau_truoc = [], None
    for s in range(1, so_buoc + 1):
        dau = tuple(_trang_thai(p, s) for p in ds)
        if dau == dau_truoc:
            continue
        moi = [p for p in ds if _hien_tu(p) == s]
        hu = {"fade": "moc", "pop": "no", "draw": "ve", "slide_out": "moc"}.get(str((moi[0] if moi else {}).get("hieuUngVao") or "fade"), "moc")
        if not moi and any(s in _ds_buoc(p.get("nhanManhOBuoc")) for p in ds):
            hu = "sang"
        svg = "".join(_ve(p, s, ds_id) for p in ds)
        if not svg:
            dau_truoc = dau
            continue
        tu_sinh_svg.kiem_svg(svg)
        lop.append({"id": "skd%d" % s, "buoc": s - 1, "svg": svg, "hieu_ung": hu, "nhom": "skd"})
        dau_truoc = dau
    return lop


def gan_san_khau_dong(kb, buoc, t_het_de, tong):
    """(props.khung4tang.tuSinh | None, ghi chú). Lớp bước j hiện ngay sau mốc bước j (mốc lời đọc của bước)."""
    sk = doc_san_khau_dong(kb)
    if not sk or not buoc:
        return None, ""
    n = len(buoc)
    loi = kiem_san_khau_dong(sk, n)
    if loi:
        return None, "sanKhauDong không đạt: " + "; ".join(x.split(":")[0] for x in loi[:6])
    try:
        lop = dung_lop_san_khau_dong(sk, n)
    except Exception as e:   # noqa: BLE001
        return None, "sanKhauDong dựng lỗi: " + str(e)[:120]
    if len(lop) < min(TOI_THIEU_BUOC_DOI, n):
        return None, "sanKhauDong đứng im sau biên dịch (%d ảnh)" % len(lop)
    for l in lop:
        j = min(n - 1, l["buoc"])
        t0 = float(buoc[j]["t"])
        t1 = float(buoc[j + 1]["t"]) if j + 1 < n else float(tong)
        l["t"] = 0.0 if j == 0 else round(min(t0 + 0.25, max(t0, t1 - 0.4)), 3)
        l["buoc"] = j
    if lop and lop[0]["t"] == 0.0:
        lop[0]["hienDeDen"] = round(float(t_het_de or 0), 3)
    lop.sort(key=lambda l: l["t"])
    # v103 Phần 2: đặc tả gốc + mốc từng bước cho bộ dựng động src/sankhau2d/SanKhauDong.tsx (lớp SVG trên giữ làm bản dự phòng / kiểm DOM)
    moc = []
    for j in range(n):
        t0 = float(buoc[j]["t"])
        t1 = float(buoc[j + 1]["t"]) if j + 1 < n else float(tong)
        moc.append(0.0 if j == 0 else round(min(t0 + 0.25, max(t0, t1 - 0.4)), 3))
    dac_ta = {"phan_tu": [p for p in sk["phan_tu"] if isinstance(p, dict) and p.get("loai") in LOAI], "moc": moc,
              "hetDe": round(float(t_het_de or 0), 3)}
    return {"viewBox": "0 0 800 540", "lop": lop, "chiLopKichBan": True, "sanKhauDong": True, "dacTa": dac_ta,
            **({"mo_ta": str(sk["mo_ta"])[:120]} if sk.get("mo_ta") else {})}, ""


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.stderr.write("Cách dùng: python scripts/san_khau_dong.py <kich_ban.json>\n")
        sys.exit(1)
    with open(sys.argv[1], encoding="utf8") as f:
        _kb = json.load(f)
    _sk = doc_san_khau_dong(_kb)
    _loi = kiem_san_khau_dong(_sk, so_buoc_kb(_kb) or None)
    print(json.dumps({"dat": not _loi, "loi": _loi}, ensure_ascii=False, indent=1))
    sys.exit(0 if not _loi else 3)
