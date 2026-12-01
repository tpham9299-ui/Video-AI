"""v103 (Phần 1/2) — KHÓA TOÁN HIỂN THỊ & NHỊP BƯỚC của Khung 4 tầng (TT / VD). Hàm THUẦN, 0 API.

1. `kiem_chuoi_dang_thuc` / `sua_chuoi_dang_thuc`: mọi dòng công thức T3 có dấu "=" (chuỗi A = B = C) -> tính giá trị số
   của từng vế định lượng được bằng `ast` an toàn (chỉ số, phân số, + - * / ** ( )); CẤM hai vế lệch giá trị
   (vd "S_2 = 100 dm^2 = 500/9 - 2000/81"). Bản đôi JS: `SanKhau.gs kiemChuoiDangThuc_` (BP2 gọi AI sửa 1 lần).
2. `chuan_ky_hieu_xac_suat`: "P >= 1 = 1 - P(0)" -> "P(X \\ge 1) = 1 - P(X = 0)"; "P \\bar{A}" -> "P(\\overline{A})".
3. `chot_moc_buoc`: mốc bước tăng NGHIÊM NGẶT, mỗi bước hiện >= `toi_thieu` giây (không bước nào lóe 0 s làm viên thuốc
   T1 nhảy cóc "BƯỚC 1 -> 3 -> 4 -> 6"); bước gắn cảnh lời đọc mà chưa khớp cụm thì kẹp về cửa sổ âm thanh TTS THẬT của cảnh
   đó (dau_canh..het_canh) — không chia đều, không trễ dồn theo khoảng giãn tối thiểu.
   `so_buoc_hien_thi` mô phỏng `src/khung4tang/nhan_buoc.ts` (soBuocAnTrongIntro + soHienBuoc) để test số hiện liên tục 1..N.
4. `bao_dam_the_buoc`: không bước nào có T3 rỗng (bước Đáp án luôn có thẻ đáp số khi giọng đã công bố); bước
   "Thử lại / Liệt kê / Kiểm tra" luôn có phép thử số thật (kb.thu_lai.phep_thu hoặc màn hình cảnh thử lại).
5. `phu_de_ky_hieu`: phụ đề giữ chuẩn toán ("S không" -> "S₀", "S hai" -> "S₂", "100 đề-xi-mét vuông" -> "100 dm²");
   lời đọc TTS vẫn đi đường riêng `chuan_hoa_doc` (không bao giờ tràn sang phụ đề).
"""
import ast
import math
import re

# ------------------------------------------------------------------ 2. ký hiệu xác suất
_SS = {">=": r"\ge", "≥": r"\ge", r"\geq": r"\ge", r"\ge": r"\ge", "<=": r"\le", "≤": r"\le", r"\leq": r"\le", r"\le": r"\le",
       ">": ">", "<": "<"}
_RE_SS = r"(>=|<=|≥|≤|\\geq|\\leq|\\ge|\\le|>|<)"


def chuan_ky_hieu_xac_suat(s):
    """Chuẩn ký hiệu xác suất cẩu thả trong một dòng công thức (giữ nguyên dòng đã đúng chuẩn)."""
    if not isinstance(s, str) or "P" not in s:
        return s
    t = s
    # P(>= 1) / P( ≥ 1 ) -> P(X \ge 1)
    t = re.sub(r"\bP\s*\(\s*" + _RE_SS + r"\s*(\d+)\s*\)", lambda m: r"P(X %s %s)" % (_SS[m.group(1)], m.group(2)), t)
    # P >= 1 (không ngoặc) -> P(X \ge 1)
    t = re.sub(r"\bP\s*" + _RE_SS + r"(?![=])\s*(\d+)(?![\d.,(])", lambda m: r"P(X %s %s)" % (_SS[m.group(1)], m.group(2)), t)
    # P(0), P(2) (số trần trong ngoặc) -> P(X = 0)
    t = re.sub(r"\bP\s*\(\s*(\d+)\s*\)", r"P(X = \1)", t)
    # P \bar{A} / P\overline A (thiếu ngoặc) -> P(\overline{A}); P(\bar A) -> P(\overline{A})
    t = re.sub(r"\bP\s*\(\s*\\(?:bar|overline)\s*\{?\s*([A-Z])\s*\}?\s*\)", r"P(\\overline{\1})", t)
    t = re.sub(r"\bP\s*\\(?:bar|overline)\s*\{?\s*([A-Z])\s*\}?", r"P(\\overline{\1})", t)
    t = re.sub(r"\bP\s*\(\s*([A-Z])\s*(?:'|’)\s*\)", r"P(\\overline{\1})", t)
    return t


# ------------------------------------------------------------------ 1. chuỗi đẳng thức
_DON_VI = r"(?:dm|cm|mm|km|m|kg|g|ha|l|ml|s|h)"
_PH_SO = re.compile(r"\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}")


def _tach_ve(dong):
    """Tách vế ở độ sâu 0 theo '=' / '≈' (bỏ qua <=, >=, \\ne, '=' trong ngoặc như P(X = 0)). Trả [(ve, quan_he_truoc)]."""
    s = str(dong)
    ra, buf, sau, qh = [], [], 0, ""
    i = 0
    while i < len(s):
        c = s[i]
        if c in "({[":
            sau += 1
        elif c in ")}]":
            sau = max(0, sau - 1)
        if sau == 0:
            if s.startswith(r"\approx", i):
                ra.append(("".join(buf), qh))
                buf, qh = [], "≈"
                i += len(r"\approx")
                continue
            if c == "≈":
                ra.append(("".join(buf), qh))
                buf, qh = [], "≈"
                i += 1
                continue
            if c == "=" and (i == 0 or s[i - 1] not in "<>!:=≤≥") and (i + 1 >= len(s) or s[i + 1] != "="):
                ra.append(("".join(buf), qh))
                buf, qh = [], "="
                i += 1
                continue
        buf.append(c)
        i += 1
    ra.append(("".join(buf), qh))
    return ra


def _an_toan(nut):
    if isinstance(nut, ast.Expression):
        return _an_toan(nut.body)
    if isinstance(nut, ast.Constant) and isinstance(nut.value, (int, float)) and not isinstance(nut.value, bool):
        return float(nut.value)
    if isinstance(nut, ast.UnaryOp) and isinstance(nut.op, (ast.USub, ast.UAdd)):
        v = _an_toan(nut.operand)
        return -v if isinstance(nut.op, ast.USub) else v
    if isinstance(nut, ast.BinOp) and isinstance(nut.op, (ast.Add, ast.Sub, ast.Mult, ast.Div, ast.Pow)):
        a, b = _an_toan(nut.left), _an_toan(nut.right)
        if isinstance(nut.op, ast.Add):
            return a + b
        if isinstance(nut.op, ast.Sub):
            return a - b
        if isinstance(nut.op, ast.Mult):
            return a * b
        if isinstance(nut.op, ast.Div):
            if b == 0:
                raise ZeroDivisionError
            return a / b
        if abs(b) > 12 or abs(a) > 1e9:
            raise ValueError("mũ quá lớn")
        return a ** b
    raise ValueError("nút không cho phép")


def chuan_bieu_thuc(ve):
    """Vế TeX / chữ -> biểu thức Python số học, hoặc None nếu còn biến / chữ (không định lượng được)."""
    s = str(ve or "").strip()
    if not s or "?" in s:
        return None
    s = re.sub(r"\\(?:left|right|displaystyle|,|;|!|quad|qquad)", " ", s)
    s = s.replace(r"\ ", " ")
    # đơn vị: \text{...} / \mathrm{...} (kèm mũ ^2 của đơn vị) và đơn vị trần ngay sau số
    s = re.sub(r"\\(?:text|mathrm|textrm|operatorname)\s*\{[^{}]*\}\s*(?:\^\s*\{?\s*[23]\s*\}?)?", " ", s)
    s = re.sub(r"(?<=[\d)}])\s*" + _DON_VI + r"\s*(?:\^\s*\{?\s*[23]\s*\}?|²|³)?(?![A-Za-zÀ-ỹ])", " ", s)
    s = re.sub(r"(?<=[\d)}])\s*(?:đồng|triệu|nghìn|người|viên|bi|thẻ|cách|lần|giờ|phút|giây|lít|năm|tháng)(?![A-Za-zÀ-ỹ])", " ", s)
    s = s.replace(r"\%", "%")
    s = re.sub(r"%", "/100", s)
    for _ in range(6):
        s2 = _PH_SO.sub(r"((\1)/(\2))", s)
        s2 = re.sub(r"\\sqrt\s*\{([^{}]*)\}", r"((\1)**0.5)", s2)
        if s2 == s:
            break
        s = s2
    s = re.sub(r"\\(?:cdot|times)|[×·∙]", "*", s)
    s = re.sub(r"\\div|÷|:", "/", s)
    s = re.sub(r"\\pi|π", "(3.141592653589793)", s)
    s = s.replace("−", "-").replace("–", "-")
    s = s.replace("{,}", ".")
    s = re.sub(r"\^\s*\{([^{}]*)\}", r"**(\1)", s)
    s = re.sub(r"\^\s*(\d+)", r"**\1", s)
    s = s.replace("²", "**2").replace("³", "**3")
    s = s.replace("{", "(").replace("}", ")").replace("[", "(").replace("]", ")")
    # số kiểu Việt: 500.000 (nghìn) -> 500000; 12,5 -> 12.5
    s = re.sub(r"(?<![\d.,])\d{1,3}(?:\.\d{3})+(?![\d,])", lambda m: m.group(0).replace(".", ""), s)
    s = re.sub(r"(\d),(\d)", r"\1.\2", s)
    s = re.sub(r"\s+", "", s)
    if not s or re.search(r"[^0-9.+\-*/()]", s):
        return None
    s = re.sub(r"(\d|\))(\()", r"\1*\2", s)
    s = re.sub(r"(\))(\d)", r"\1*\2", s)
    return s


def gia_tri_ve(ve):
    bt = chuan_bieu_thuc(ve)
    if bt is None:
        return None
    try:
        v = _an_toan(ast.parse(bt, mode="eval"))
    except (SyntaxError, ValueError, ZeroDivisionError, OverflowError, TypeError, RecursionError):
        return None
    return v if math.isfinite(v) else None


def _dung_sai(ve):
    """Dung sai theo số chữ số thập phân HIỂN THỊ (0,67 ~ 2/3; 416,67 ~ 416,6667)."""
    so_tp = [len(m) for m in re.findall(r"\d[.,](\d+)", str(ve).replace("{,}", ","))]
    return 0.5 * 10 ** (-max(so_tp)) * 1.001 if so_tp else 0.0


def _khop(a, va, b, vb, qh):
    tol = max(_dung_sai(a), _dung_sai(b), 1e-9 * max(1.0, abs(va), abs(vb)))
    if qh == "≈":
        tol = max(tol, 0.011 * max(abs(va), abs(vb)), 0.0051)
    return abs(va - vb) <= tol


def kiem_chuoi_dang_thuc(dong):
    """Danh sách lỗi 'TOAN_DANG_THUC_SAI: ...' của một dòng (rỗng = đúng / không định lượng được)."""
    if not isinstance(dong, str) or "=" not in dong and "≈" not in dong and r"\approx" not in dong:
        return []
    ve = _tach_ve(dong)
    if len(ve) < 2:
        return []
    so = [(v.strip(), gia_tri_ve(v), qh) for v, qh in ve]
    co_so = [(i, v, g, qh) for i, (v, g, qh) in enumerate(so) if g is not None]
    loi = []
    for (i, a, va, _), (k, b, vb, qhb) in zip(co_so, co_so[1:]):
        qh = "≈" if any(so[x][2] == "≈" for x in range(i + 1, k + 1)) else "="
        if not _khop(a, va, b, vb, qh):
            loi.append("TOAN_DANG_THUC_SAI: '%s' (= %.6g) %s '%s' (= %.6g) lệch giá trị trong dòng \"%s\"" % (a, va, qh, b, vb, dong[:80]))
    return loi


def sua_chuoi_dang_thuc(dong, dap_an=None):
    """Bỏ các vế số lệch khỏi chuỗi đẳng thức. Mốc tham chiếu: vế khớp đáp án (nếu có), nếu không là vế số CUỐI."""
    if not kiem_chuoi_dang_thuc(dong):
        return dong
    ve = _tach_ve(dong)
    gt = [gia_tri_ve(v) for v, _ in ve]
    ref = None
    if dap_an:
        vd = None
        for v_da, _ in reversed(_tach_ve(str(dap_an))):
            vd = gia_tri_ve(v_da)
            if vd is not None:
                break
        if vd is not None:
            for (v, _), g in zip(ve, gt):
                if g is not None and _khop(v, g, str(dap_an), vd, "="):
                    ref = (v, g)
                    break
    if ref is None:
        k = max(i for i, g in enumerate(gt) if g is not None)
        ref = (ve[k][0], gt[k])
    giu = []
    for (v, qh), g in zip(ve, gt):
        if g is not None and not _khop(v, g, ref[0], ref[1], qh or "="):
            continue
        giu.append((v.strip(), qh))
    if not giu:
        return dong
    ra = giu[0][0]
    for v, qh in giu[1:]:
        ra += (r" \approx " if qh == "≈" and "\\" in dong else " ≈ " if qh == "≈" else " = ") + v
    return ra


def kiem_the_t3(buoc):
    """Lỗi đẳng thức trên mọi thẻ T3 của props.khung4tang.buoc."""
    loi = []
    for j, b in enumerate(buoc or []):
        for th in b.get("the") or []:
            for d in (th.get("dong") or []) + ([th.get("noi_dung")] if isinstance(th.get("noi_dung"), str) else []):
                loi += ["bước %d: %s" % (j + 1, x) for x in kiem_chuoi_dang_thuc(str(d))]
    return loi


def sua_the_t3(buoc, dap_an=None):
    """Chuẩn ký hiệu xác suất + sửa chuỗi đẳng thức lệch trên mọi thẻ T3 (tại chỗ). Trả danh sách ghi chú."""
    ghi = []
    for j, b in enumerate(buoc or []):
        for th in b.get("the") or []:
            if isinstance(th.get("dong"), list):
                moi = []
                for d in th["dong"]:
                    d2 = sua_chuoi_dang_thuc(chuan_ky_hieu_xac_suat(str(d)), dap_an)
                    if d2 != d:
                        ghi.append("bước %d: '%s' -> '%s'" % (j + 1, str(d)[:50], d2[:50]))
                    moi.append(d2)
                th["dong"] = moi
            if isinstance(th.get("noi_dung"), str):
                d2 = sua_chuoi_dang_thuc(chuan_ky_hieu_xac_suat(th["noi_dung"]), dap_an)
                if d2 != th["noi_dung"]:
                    ghi.append("bước %d: '%s' -> '%s'" % (j + 1, th["noi_dung"][:50], d2[:50]))
                    th["noi_dung"] = d2
    return ghi


# ------------------------------------------------------------------ 3. mốc bước theo âm thanh TTS thật
def chot_moc_buoc(t_buoc, tong, t_dau=0.0, canh_buoc=None, dau_canh=None, het_canh=None, khop=None, toi_thieu=1.2, t_goc=None):
    """Mốc bước cuối cùng: tăng nghiêm ngặt, mỗi bước >= toi_thieu giây, bước chưa khớp lời nằm trong cửa sổ âm thanh
    của cảnh gắn với nó; bước đã khớp lời (t_goc = giây giọng đọc cụm khi_noi) không bị đẩy trễ hơn giọng quá toi_thieu.
    Trả list giây (làm tròn 3 chữ số)."""
    t = [float(x) for x in t_buoc]
    n = len(t)
    if n == 0:
        return []
    canh_buoc = list(canh_buoc or [None] * n) + [None] * n
    khop = list(khop or [False] * n) + [False] * n
    t_goc = list(t_goc or [None] * n) + [None] * n
    dau_canh, het_canh = dau_canh or {}, het_canh or {}
    tong = float(tong)
    t[0] = max(0.0, min(t[0], 0.0))
    for j in range(1, n):
        if khop[j] and t_goc[j] is not None and t[j] - float(t_goc[j]) > toi_thieu:
            t[j] = float(t_goc[j])   # giãn tối thiểu cũ dồn trễ -> trả về đúng giây giọng đọc
        so_c = canh_buoc[j]
        if so_c in dau_canh and not khop[j]:
            t[j] = dau_canh[so_c]   # đúng lúc giọng đọc cảnh của bước bắt đầu (mốc từ độ dài âm thanh TTS thật, không chia đều)
    for j in range(1, n):
        t[j] = max(t[j], t_dau if t_dau < tong - toi_thieu * (n - j) else t[j])

    def tien_lui(toi):
        x = list(t)
        for j in range(1, n):
            x[j] = max(x[j], x[j - 1] + toi)
        x[-1] = min(x[-1], tong - toi) if n > 1 else x[-1]
        for j in range(n - 2, 0, -1):
            x[j] = min(x[j], x[j + 1] - toi)
        return x
    x = tien_lui(toi_thieu)
    if n > 1 and (x[1] < x[0] + toi_thieu - 1e-6 or any(b - a < toi_thieu - 1e-6 for a, b in zip(x, x[1:]))):
        toi = max(0.3, (tong - x[0]) / float(n + 0.5))
        x = tien_lui(min(toi_thieu, toi))
    return [round(max(0.0, v), 3) for v in x]


def lech_tieng_hinh(t_buoc, canh_buoc, dau_canh):
    """Độ lệch (giây) giữa mốc hiện bước và lúc giọng đọc cảnh của bước bắt đầu (chỉ bước có cảnh)."""
    return [round(t - dau_canh[c], 3) for t, c in zip(t_buoc, canh_buoc or []) if c in (dau_canh or {})]


RE_DE_BAI = re.compile(r"đề\s*bài|đọc\s*đề|tóm\s*tắt\s*đề|dữ\s*kiện|^\s*đề\s*$", re.I)
LO_SAU_INTRO = 1.0


def so_buoc_an_trong_intro(moc, G, nhan=None):
    """Bản đôi src/khung4tang/nhan_buoc.ts soBuocAnTrongIntro."""
    an = 0
    if G > 0:
        for j in range(len(moc) - 1):
            if moc[j + 1] <= G + LO_SAU_INTRO:
                an = j + 1
            else:
                break
    if nhan and len(nhan) > 1:
        j_de = next((k for k, x in enumerate(nhan) if RE_DE_BAI.search(str(x or ""))), -1)
        if 0 < j_de <= 2:
            an = max(an, j_de)
    return min(an, max(0, len(moc) - 1))


def so_buoc_hien_thi(moc, tong, G=0.0, nhan=None, buoc_giay=0.05):
    """Dãy số "BƯỚC n" hiện trên T1 theo thời gian (mô phỏng Khung4Tang.tsx: bước đang chạy = bước cuối có t <= now)."""
    an = so_buoc_an_trong_intro(moc, G, nhan)
    ra, now = [], max(0.0, G)
    while now < tong:
        i = max([k for k, t in enumerate(moc) if t <= now], default=-1)
        if i >= 0:
            so = 0 if i < an else i + 1 - an
            if so and (not ra or ra[-1] != so):
                ra.append(so)
        now += buoc_giay
    return ra


# ------------------------------------------------------------------ 4. thẻ T3 không rỗng + bước thử lại có phép thử thật
RE_THU_LAI = re.compile(r"thử\s*lại|kiểm\s*tra|liệt\s*kê|kiểm\s*chứng|thử\s*số", re.I)


def _the_rong(th):
    if th.get("loai") == "cong_thuc":
        return not any(str(d).strip() for d in th.get("dong") or [])
    if th.get("loai") == "chu":
        return not str(th.get("noi_dung") or "").strip()
    return False


def _phep_thu(kb):
    tl = kb.get("thu_lai") if isinstance(kb.get("thu_lai"), dict) else {}
    pt = str(tl.get("phep_thu") or "").strip()
    if pt and re.search(r"\d", pt):
        return [x.strip() for x in re.split(r"\s*(?:;|\n)\s*", pt) if x.strip()][:3]
    for c in kb.get("canh") or []:
        if isinstance(c, dict) and re.search(r"thu_lai|kiem_tra|kiem_chung", str(c.get("loai") or "")):
            dong = [str(x) for x in c.get("noi_dung_man_hinh") or [] if isinstance(x, str) and re.search(r"\d", x)]
            if dong:
                return dong[:3]
    return []


def bao_dam_the_buoc(buoc, kb, j_dap=None, dap_an_hien="", t_cong_bo=None, tong=None):
    """Tại chỗ: bỏ thẻ rỗng; bước trống được lấp; bước thử lại có phép thử số. Trả danh sách ghi chú."""
    ghi = []
    n = len(buoc or [])
    for j, b in enumerate(buoc or []):
        the = [th for th in b.get("the") or [] if isinstance(th, dict) and not _the_rong(th)]
        t0 = float(b.get("t") or 0)
        t1 = float(buoc[j + 1]["t"]) if j + 1 < n else float(tong if tong is not None else t0 + 6)
        vao = round(min(t0 + 0.45, max(t0, t1 - 0.6)), 3)
        ten = "%s %s" % (b.get("nhan") or "", b.get("tieu_de") or "")
        if RE_THU_LAI.search(ten) and not any(re.search(r"\d", str(th.get("dong") or th.get("noi_dung") or "")) for th in the):
            pt = _phep_thu(kb)
            if pt:
                the.append({"loai": "cong_thuc", "dong": pt, "t": vao,
                            "moc": [round(min(vao + 0.15 + 0.6 * k, max(vao, t1 - 0.3)), 3) for k in range(len(pt))], "tu_dong": True})
                ghi.append("bước %d (thử lại): thêm phép thử '%s'" % (j + 1, pt[0][:40]))
        if not the:
            if j == j_dap and dap_an_hien and (t_cong_bo is None or t_cong_bo <= t1):
                the.append({"loai": "chu", "nhan": "Đáp số", "noi_dung": dap_an_hien, "chot": True,
                            "t": round(max(vao, min(t_cong_bo or vao, max(vao, t1 - 0.4))), 3)})
            else:
                nd = str(b.get("tieu_de") or "").strip() or "; ".join(str(x) for x in b.get("du_kien") or [] if str(x).strip())
                nd = nd or str(b.get("nhan") or "").strip()
                if nd:
                    the.append({"loai": "chu", "noi_dung": nd[:60], "t": vao})
            ghi.append("bước %d: thẻ T3 rỗng -> lấp %s" % (j + 1, "thẻ đáp số" if the and the[-1].get("chot") else "thẻ tiêu đề"))
        b["the"] = sorted(the, key=lambda th: float(th.get("t") or 0))
    return ghi


# ------------------------------------------------------------------ 5. phụ đề giữ ký hiệu toán (tách khỏi lời đọc TTS)
_CHI_SO = {"0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "n": "ₙ"}
_SO_DOC = {"không": "0", "một": "1", "hai": "2", "ba": "3", "bốn": "4", "năm": "5", "sáu": "6", "bảy": "7", "tám": "8", "chín": "9"}
BIEN_CHI_SO_MAC_DINH = {"S", "V"}
_bien_chi_so = set(BIEN_CHI_SO_MAC_DINH)
_DV_DOC = [(r"đề[\s-]xi[\s-]mét vuông", "dm²"), (r"đề[\s-]xi[\s-]mét khối", "dm³"), (r"đề[\s-]xi[\s-]mét", "dm"),
           (r"xăng[\s-]ti[\s-]mét vuông", "cm²"), (r"xăng[\s-]ti[\s-]mét khối", "cm³"), (r"xăng[\s-]ti[\s-]mét", "cm"),
           (r"mi[\s-]li[\s-]mét vuông", "mm²"), (r"mi[\s-]li[\s-]mét", "mm"), (r"ki[\s-]lô[\s-]mét vuông", "km²"),
           (r"ki[\s-]lô[\s-]mét", "km")]


def dat_bien_chi_so(kb):
    """Lấy các biến mang chỉ số trong kịch bản (S_0, S_{2}, V₁ ...) để phụ đề đổi "S không" -> "S₀" đúng biến."""
    global _bien_chi_so
    import json
    van = json.dumps(kb or {}, ensure_ascii=False)
    tim = set(re.findall(r"(?<![A-Za-z\\])([A-Z])_(?:\{[0-9n]\}|[0-9n](?![0-9]))(?!\s*\^)", van)) | set(re.findall(r"(?<![A-Za-z])([A-Z])[₀-₉]", van))
    _bien_chi_so = set(BIEN_CHI_SO_MAC_DINH) | tim
    return sorted(_bien_chi_so)


def phu_de_ky_hieu(s, bien=None):
    """Chuỗi phụ đề -> ký hiệu toán chuẩn (không đụng lời đọc TTS)."""
    if not isinstance(s, str) or not s:
        return s
    bs = set(bien) if bien else _bien_chi_so
    t = re.sub(r"(?<![A-Za-z\\])([A-Z])_(?:\{([0-9n])\}|([0-9n])(?![0-9]))(?!\s*\^)", lambda m: m.group(1) + _CHI_SO[m.group(2) or m.group(3)], s)
    lop = "".join(sorted(bs))
    if lop:
        t = re.sub(r"(?<![\wÀ-ỹ])([" + lop + r"])\s+(không|một|hai|ba|bốn|năm|sáu|bảy|tám|chín)(?![\wÀ-ỹ])(?!\s+(?:mươi|trăm|nghìn|phẩy))",
                   lambda m: m.group(1) + _CHI_SO[_SO_DOC[m.group(2)]], t)
        t = re.sub(r"(?<![\wÀ-ỹ])([" + lop + r"])\s+(\d)(?![\d.,]|\s*(?:mươi|trăm|lần|cm|m\b|dm|km|mm))",
                   lambda m: m.group(1) + _CHI_SO[m.group(2)], t)
    for doc, hien in _DV_DOC:
        t = re.sub(r"(?<![\wÀ-ỹ])" + doc + r"(?![\wÀ-ỹ])", hien, t, flags=re.I)
    t = re.sub(r"(\d)\s*(dm|cm|mm|km|m)\s*\^\s*\{?([23])\}?", lambda m: m.group(1) + " " + m.group(2) + ("²" if m.group(3) == "2" else "³"), t)
    return t


_DOC_SO = {"0": "không", "1": "một", "2": "hai", "3": "ba", "4": "bốn", "5": "năm", "6": "sáu", "7": "bảy", "8": "tám", "9": "chín", "n": "en"}
_CHI_SO_NGUOC = {v: k for k, v in _CHI_SO.items()}


def doc_chi_so_tts(s):
    """Lời đọc TTS: "S_0" / "S_{2}" / "S₂" -> "S không" / "S hai" (chiều ngược của phu_de_ky_hieu, không dùng cho phụ đề)."""
    if not isinstance(s, str) or not s:
        return s
    # C_n^k / A_9^2 (tổ hợp, chỉnh hợp) không đụng tới — để bộ đọc tổ hợp xử lý
    t = re.sub(r"(?<![A-Za-z\\])([A-Za-z])_(?:\{([0-9])\}|([0-9])(?![0-9]))(?!\s*\^)", lambda m: m.group(1) + " " + _DOC_SO[m.group(2) or m.group(3)], s)
    return re.sub(r"([A-Za-z])([₀-₉ₙ])", lambda m: m.group(1) + " " + _DOC_SO[_CHI_SO_NGUOC[m.group(2)]], t)
