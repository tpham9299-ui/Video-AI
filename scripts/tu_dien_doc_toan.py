#!/usr/bin/env python3
"""Từ điển đọc ký hiệu Toán tiếng Việt tự nhiên cho TTS (CHỈ dùng cho chuỗi đưa vào TTS, không sửa phụ đề hiển thị).

Ánh xạ tự nhiên các ký hiệu hình học, đại số và xác suất hay bị TTS đọc sai:
  - Khoảng cách: d(M, (SBD)) -> "khoảng cách từ điểm M đến mặt phẳng S B D"
  - Phân số chứa căn: \\frac{a\\sqrt{6}}{3}, a√6/3 -> "a căn 6 trên 3"
  - Quan hệ hình học: \\perp -> "vuông góc với", \\parallel -> "song song với",
    \\widehat{SCA} -> "góc S C A", (SC, (ABCD)) -> "góc giữa đường thẳng S C và mặt phẳng A B C D",
    \\triangle ABC -> "tam giác A B C"
  - Đại số / xác suất: C_n^k, A_n^k, P(A|B), \\overline{A}, \\leq, \\geq, \\neq
"""
import re

_MACRON_MAP = {
    "Ā": "A", "Ē": "E", "Ī": "I", "Ō": "O", "Ū": "U",
    "ā": "a", "ē": "e", "ī": "i", "ō": "o", "ū": "u",
}


# ---------------- v102.6: ĐƠN VỊ DÍNH SAU SỐ + làm tròn số + đánh vần tên đoạn (chỉ chuỗi TTS) ----------------
# "100m" từng đọc "một trăm mờ", "416,67m²" -> "mờ bình phương": các bước sau đổi số -> chữ trước khi kịp đọc đơn vị, chữ "m"
# đứng riêng rơi vào bảng tên chữ cái. Đổi đơn vị NGAY ĐẦU chuỗi TTS, khi số còn là chữ số.
DOC_DON_VI = (
    ("km²", "ki-lô-mét vuông"), ("km2", "ki-lô-mét vuông"), ("cm²", "xăng-ti-mét vuông"), ("cm2", "xăng-ti-mét vuông"),
    ("cm³", "xăng-ti-mét khối"), ("cm3", "xăng-ti-mét khối"), ("dm²", "đề-xi-mét vuông"), ("dm³", "đề-xi-mét khối"),
    ("mm²", "mi-li-mét vuông"), ("m²", "mét vuông"), ("m2", "mét vuông"), ("m³", "mét khối"), ("m3", "mét khối"),
    ("km/h", "ki-lô-mét trên giờ"), ("m/s", "mét trên giây"),
    ("km", "ki-lô-mét"), ("cm", "xăng-ti-mét"), ("dm", "đề-xi-mét"), ("mm", "mi-li-mét"), ("m", "mét"),
    ("kg", "ki-lô-gam"), ("ml", "mi-li-lít"), ("g", "gam"), ("ha", "héc-ta"),
)
_RE_DON_VI_SAU_SO = re.compile(
    r"(?<![A-Za-z_\\])(\d+(?:[.,]\d+)?|\d+\{,\}\d+)\s*(?:\\,|\\ |~)?\s*(?:\\(?:text|mathrm)\s*\{\s*)?("
    + "|".join(re.escape(k) for k, _ in sorted(DOC_DON_VI, key=lambda x: -len(x[0])))
    + r")(?:\s*\})?(\s*\^\s*\{?\s*([23])\s*\}?)?(?![A-Za-zÀ-ỹ0-9²³/])")
_DON_VI_MAP = dict(DOC_DON_VI)


def doc_don_vi_sau_so(text):
    """'100m' -> '100 mét', '10cm' -> '10 xăng-ti-mét', '5km' -> '5 ki-lô-mét', '416,67m²' / '416,67 m^2' / '416{,}67\\text{ m}^2'
    -> '416,67 mét vuông'. Chỉ đổi đơn vị đứng NGAY SAU một số (không đụng biến m, k, g của công thức)."""
    def thay(mt):
        so, dv, mu = mt.group(1).replace("{,}", ","), mt.group(2), mt.group(4)
        if mu and dv in ("m", "cm", "km", "dm", "mm"):
            dv = dv + ("²" if mu == "2" else "³")
        doc = _DON_VI_MAP.get(dv)
        if not doc:
            return mt.group(0)
        return "%s %s" % (so, doc)
    return _RE_DON_VI_SAU_SO.sub(thay, str(text or ""))


def lam_tron_so_tts(text, chu_so=2):
    """Một định dạng số cho TTS khớp màn hình: '416,6667' -> '416,67' (phần nguyên khác 0, > 2 chữ số thập phân)."""
    def thay(m):
        nguyen, sep, le = m.group(1), m.group(2), m.group(3)
        # "1.000.000 đồng" / "12.500": dấu chấm + đúng 3 chữ số là phân cách hàng nghìn, KHÔNG làm tròn
        if sep == "." and (len(le) == 3 or m.group(4)):
            return m.group(0)
        if int(nguyen or "0") == 0 or len(le) <= chu_so:
            return m.group(0)
        v = ("%." + str(chu_so) + "f") % round(float(nguyen + "." + le), chu_so)
        return v.rstrip("0").rstrip(".").replace(".", ",")
    return re.sub(r"(?<![\d.,])(\d+)([.,])(\d+)((?:\.\d{3})*)(?![\d])", thay, str(text or "").replace("{,}", ","))


TEN_CHU_CAI_VIET = {"A": "a", "B": "bê", "C": "xê", "D": "đê", "E": "e", "F": "ép", "G": "gờ", "H": "hát", "I": "i", "J": "giây",
                    "K": "ca", "L": "lờ", "M": "mờ", "N": "nờ", "O": "o", "P": "pê", "Q": "quy", "R": "rờ", "S": "ét", "T": "tê", "U": "u",
                    "V": "vê", "W": "vê kép", "X": "ích", "Y": "i dài", "Z": "dét"}
_NGUYEN_AM = set("aăâeêioôơuưy")


def _bo_dau(c):
    import unicodedata
    return "".join(x for x in unicodedata.normalize("NFD", c) if unicodedata.category(x) != "Mn").lower()


def danh_van_ten(chu):
    """'EF' -> 'e, ép' (Edge TTS từng nuốt 'e ép' thành 'ép'): hai tên chữ cái liền nhau mà tên trước KẾT THÚC và tên sau BẮT ĐẦU
    bằng nguyên âm thì chèn dấu phẩy = khoảng ngắt nhẹ; còn lại đọc liền ('AB' -> 'a bê', "A'" -> 'a phẩy')."""
    s = str(chu or "")
    phay = s.count("'")
    ten = [TEN_CHU_CAI_VIET.get(c, c) for c in s.replace("'", "")]
    ra = ""
    for k, t in enumerate(ten):
        if k == 0:
            ra = t
            continue
        truoc, sau = _bo_dau(ten[k - 1][-1:]), _bo_dau(t[:1])
        ra += (", " if truoc in _NGUYEN_AM and sau in _NGUYEN_AM else " ") + t
    return ra + (" phẩy" * phay)


def tach_ten_diem(ten):
    """Tách chuỗi tên điểm / đường / mặt phẳng thành từng ký tự đọc rõ cho TTS.
    VD: 'SBD' -> 'S B D', 'ABCD' -> 'A B C D', "A'B'C'" -> 'A phẩy B phẩy C phẩy', 'S.ABCD' -> 'S A B C D'.
    """
    s = str(ten or "").strip()
    if not s:
        return ""
    s = s.replace(".", " ").replace("′", "'").replace("’", "'")
    s = re.sub(r"\{([^{}]*)\}", r"\1", s)
    tokens = []
    for m in re.finditer(r"([A-Za-z])(?:_?(\d+))?('*)", s):
        chu, chi_so, phay = m.group(1), m.group(2), m.group(3)
        muc = chu
        if chi_so:
            muc += " " + chi_so
        if phay:
            muc += " phẩy" * len(phay)
        tokens.append(muc)
    return " ".join(tokens) if tokens else re.sub(r"\s+", " ", s).strip()


def _doc_bieu_thuc_ngan(expr):
    """Đọc ngắn gọn tử/mẫu trong biểu thức căn và phân số chứa căn (VD: a\\sqrt{6} -> 'a căn 6')."""
    s = str(expr or "").strip()
    if not s:
        return ""
    s = s.replace("$", "").replace("{,}", ",")
    s = re.sub(r"\\(?:left|right|displaystyle|mathrm|text|textbf|textit)\s*", " ", s)
    # Căn bậc ba / bậc n
    s = re.sub(r"\\sqrt\s*\[\s*3\s*\]\s*\{([^{}]+)\}", lambda m: " căn bậc ba của %s " % _doc_bieu_thuc_ngan(m.group(1)), s)
    s = re.sub(r"\\sqrt\s*\[\s*([^\]]+)\s*\]\s*\{([^{}]+)\}", lambda m: " căn bậc %s của %s " % (m.group(1).strip(), _doc_bieu_thuc_ngan(m.group(2))), s)
    # Căn bậc hai LaTeX & Unicode
    s = re.sub(r"\\sqrt\s*\{([^{}]+)\}", lambda m: " căn %s " % _doc_bieu_thuc_ngan(m.group(1)), s)
    s = re.sub(r"√\s*\(([^()]+)\)", lambda m: " căn %s " % _doc_bieu_thuc_ngan(m.group(1)), s)
    s = re.sub(r"√\s*(\d+(?:[.,]\d+)?|[a-zA-Z])", r" căn \1 ", s)
    # Phép toán & hằng số trong biểu thức ngắn
    s = re.sub(r"\\(?:cdot|times)\b|[·×]", " nhân ", s)
    s = re.sub(r"\\pi\b|π", " pi ", s)
    s = re.sub(r"\^\s*\{?\s*2\s*\}?|²", " bình phương ", s)
    s = re.sub(r"\^\s*\{?\s*3\s*\}?|³", " lập phương ", s)
    s = re.sub(r"([a-zA-Z0-9])\s*\+\s*([a-zA-Z0-9])", r"\1 cộng \2", s)
    s = re.sub(r"([a-zA-Z0-9])\s*[-−]\s*([a-zA-Z0-9])", r"\1 trừ \2", s)
    # Hệ số gắn biến trước chữ căn (VD: 2a căn 3 -> 2 a căn 3; giữ a căn 6 gọn)
    s = re.sub(r"\b(\d+)([a-zA-Z])\b", r"\1 \2", s)
    s = re.sub(r"[{}]", "", s)
    return re.sub(r"\s+", " ", s).strip()


def _bien_co_tu_nhien(raw):
    x = str(raw or "").strip()
    m = re.fullmatch(r"\\(?:overline|bar)\s*\{?\s*([A-Za-z])\s*\}?|([ĀĒĪŌŪāēīōū])|([A-Za-z])\u0304", x)
    if m:
        c = m.group(1) or _MACRON_MAP.get(m.group(2) or "", "") or m.group(3)
        return "biến cố đối %s ngang" % c, True
    x = re.sub(r"\\cap\b|∩", " giao ", x)
    x = re.sub(r"\\cup\b|∪", " hợp ", x)
    return re.sub(r"\s+", " ", x).strip(), False


def _thay_phan_so_chua_can(s):
    """Đổi phân số chứa căn (LaTeX \\frac/\\dfrac/\\tfrac và dạng inline a√6/3, √3/2, 2a/√11) sang '<tử> trên <mẫu>'."""
    # 1) LaTeX \frac / \dfrac / \tfrac có chứa \sqrt hoặc √ ở tử hoặc mẫu
    re_frac = re.compile(r"\\[dt]?frac\s*\{((?:[^{}]|\{[^{}]*\})+)\}\s*\{((?:[^{}]|\{[^{}]*\})+)\}")

    def _sub_frac(m):
        tu, mau = m.group(1), m.group(2)
        if ("\\sqrt" in tu or "√" in tu or "\\sqrt" in mau or "√" in mau):
            return " %s trên %s " % (_doc_bieu_thuc_ngan(tu), _doc_bieu_thuc_ngan(mau))
        return m.group(0)

    for _ in range(3):
        s_moi = re_frac.sub(_sub_frac, s)
        if s_moi == s:
            break
        s = s_moi

    # 2) Dạng inline có căn ở tử: a√6/3, 2a√3/3, √6/3, a\sqrt{6}/3, a√(6)/3
    re_inline_tu = re.compile(
        r"(?<![\wÀ-ỹ\\])"
        r"((?:\d*\s*[a-zA-Z]?\s*(?:√\s*(?:\([^()]+\)|\d+|[a-zA-Z])|\\sqrt\s*\{[^{}]+\})))"
        r"\s*/\s*"
        r"(\d+|√\s*(?:\([^()]+\)|\d+|[a-zA-Z])|\\sqrt\s*\{[^{}]+\}|[a-zA-Z])"
        r"(?![\wÀ-ỹ])"
    )
    s = re_inline_tu.sub(lambda m: " %s trên %s " % (_doc_bieu_thuc_ngan(m.group(1)), _doc_bieu_thuc_ngan(m.group(2))), s)

    # 3) Dạng inline có căn ở mẫu: 2a/√11, a/√2, 1/\sqrt{3}
    re_inline_mau = re.compile(
        r"(?<![\wÀ-ỹ\\])"
        r"(\d+[a-zA-Z]?|[a-zA-Z])"
        r"\s*/\s*"
        r"(√\s*(?:\([^()]+\)|\d+|[a-zA-Z])|\\sqrt\s*\{[^{}]+\})"
        r"(?![\wÀ-ỹ])"
    )
    s = re_inline_mau.sub(lambda m: " %s trên %s " % (_doc_bieu_thuc_ngan(m.group(1)), _doc_bieu_thuc_ngan(m.group(2))), s)
    return s


# ---------------------------------------------------------------- v102.3: thuật ngữ nhất quán + số khổng lồ đọc gọn
# Một video chỉ dùng MỘT cách đọc cho cùng thuật ngữ (lời thoại -> phụ đề + TTS). Thêm cặp mới ở đây.
THUAT_NGU_THONG_NHAT = (
    (re.compile(r"\b(?:Py|Pi)(?:-|\s)?ta(?:-|\s)?go(?:ras)?\b|\bPythagor(?:as|e)\b|\bPitago\b|\bPytago\b", re.I), "Py-ta-go"),
    (re.compile(r"\bThales\b|\bTa-?lét\b|\bTalet\b", re.I), "Ta-lét"),
)


def thong_nhat_thuat_ngu(text):
    """"định lý Pythagoras" / "Pytago" / "Pitago" -> "Py-ta-go" (một dạng duy nhất trong toàn video)."""
    s = str(text or "")
    for re_tn, chuan in THUAT_NGU_THONG_NHAT:
        s = re_tn.sub(chuan, s)
    return s


NGUONG_SO_LON = 10000


def _xap_xi_text(v):
    """0,02713 -> "2,71%" ; < 0,01 % -> "0,0001" dạng thập phân 4 chữ số."""
    if v <= 0:
        return None
    if v * 100 >= 0.01:
        return ("%.2f" % (v * 100)).replace(".", ",") + "%"
    return ("%.6f" % v).rstrip("0").replace(".", ",")


def rut_gon_so_khong_lo(text):
    """Phân số tử hoặc mẫu > 10.000 trong LỜI ĐỌC -> "xấp xỉ 2,71%" (phụ đề + TTS đọc gọn "xấp xỉ 2,71 phần trăm").

    Gộp mọi lần lặp liền nhau ("481626601/17748900625, tức 481626601 phần 17748900625" -> một lần "xấp xỉ 2,71%"),
    và không bao giờ để một số > 6 chữ số bị đọc hai lần liên tiếp.
    """
    s = str(text or "")
    if not s:
        return s

    def _ps(m):
        a, b = int(m.group(1).replace(".", "")), int(m.group(2).replace(".", ""))
        if not b or max(a, b) <= NGUONG_SO_LON:
            return m.group(0)
        x = _xap_xi_text(a / float(b))
        return ("xấp xỉ " + x) if x else m.group(0)

    so = r"(\d{1,3}(?:\.\d{3})+|\d+)"
    s = re.sub(r"(?:\\d?frac\{)?" + so + r"\}?\s*(?:/|\}\{|\bphần\b|\btrên\b|\bchia\b)\s*\{?" + so + r"\}?(?!\d|[.,]\d)", _ps, s)
    # "xấp xỉ xấp xỉ" / "≈ xấp xỉ" / "khoảng xấp xỉ"
    s = re.sub(r"(?:≈|\\approx|khoảng|xấp xỉ)\s*(xấp xỉ\s)", r"\1", s)
    # gộp lặp: "xấp xỉ 2,71%, tức (là) xấp xỉ 2,71%" -> 1 lần
    s = re.sub(r"(xấp xỉ [\d,]+%)(?:\s*[,;]?\s*(?:tức là|tức|hay|nghĩa là|tương đương|bằng|là)?\s*(?:khoảng\s*)?(?:xấp xỉ\s*)?(?:[\d,]+\s*%|[\d,]+ phần trăm))+",
               r"\1", s)
    s = re.sub(r"(xấp xỉ [\d,]+%)(?:\s*[,;]?\s*(?:tức là|tức|hay|nghĩa là|tương đương|là)\s*\1)+", r"\1", s)
    # số > 6 chữ số lặp liền nhau (đọc hàng tỷ rồi đọc rời từng chữ số) -> giữ 1 lần
    s = re.sub(r"\b(\d{7,})\b(?:\s*[,;]?\s*(?:tức|hay|là)?\s*\1\b)+", r"\1", s)
    return re.sub(r"\s+([,.;!?])", r"\1", re.sub(r"[ \t]{2,}", " ", s)).strip()


def doc_toan_tu_nhien(text):
    """Chuyển ký hiệu Toán phổ biến (LaTeX & Unicode) sang tiếng Việt tự nhiên cho TTS.

    Không đụng tới biểu thức hàm số dạng V(x), V'(x), S'(r), V_max hay phân số nguyên 40/120
    để tương thích 100% với các bộ lọc hàm số (v95) và xác suất (v96) trong chuanbi.py.
    """
    s = str(text or "")
    if not s.strip():
        return ""
    s = rut_gon_so_khong_lo(thong_nhat_thuat_ngu(s))   # v102.3

    # Gỡ delimiter lệnh co giãn ngoặc vô nghĩa với TTS
    s = re.sub(r"\\(?:left|right|displaystyle)\b", "", s)
    s = s.replace("{,}", ",")

    # 1. Khoảng cách: d(M, (SBD)), d(M, SB), d((SAB), (SCD)), d(AB, SC)
    # 1a. Điểm đến mặt phẳng: d(M, (SBD)) -> "khoảng cách từ điểm M đến mặt phẳng S B D"
    s = re.sub(
        r"(?<![A-Za-zÀ-ỹ])d\s*\(\s*([A-Z](?:_?\{?\d+\}?|'*))\s*[,;]\s*\(\s*([A-Z][A-Za-z0-9'’′_.{}]{1,10})\s*\)\s*\)",
        lambda m: " khoảng cách từ điểm %s đến mặt phẳng %s " % (tach_ten_diem(m.group(1)), tach_ten_diem(m.group(2))),
        s,
    )
    # 1b. Hai mặt phẳng: d((SAB), (SCD))
    s = re.sub(
        r"(?<![A-Za-zÀ-ỹ])d\s*\(\s*\(\s*([A-Z][A-Za-z0-9'’′_.{}]{1,10})\s*\)\s*[,;]\s*\(\s*([A-Z][A-Za-z0-9'’′_.{}]{1,10})\s*\)\s*\)",
        lambda m: " khoảng cách giữa mặt phẳng %s và mặt phẳng %s " % (tach_ten_diem(m.group(1)), tach_ten_diem(m.group(2))),
        s,
    )
    # 1c. Điểm đến đường thẳng: d(M, SB) hoặc d(M, \Delta)
    s = re.sub(
        r"(?<![A-Za-zÀ-ỹ])d\s*\(\s*([A-Z](?:_?\{?\d+\}?|'*))\s*[,;]\s*([A-Z]'*[A-Z]'*)\s*\)",
        lambda m: " khoảng cách từ điểm %s đến đường thẳng %s " % (tach_ten_diem(m.group(1)), tach_ten_diem(m.group(2))),
        s,
    )
    # 1d. Hai đường thẳng chéo nhau: d(AB, SC)
    s = re.sub(
        r"(?<![A-Za-zÀ-ỹ])d\s*\(\s*([A-Z]'*[A-Z]'*)\s*[,;]\s*([A-Z]'*[A-Z]'*)\s*\)",
        lambda m: " khoảng cách giữa hai đường thẳng %s và %s " % (tach_ten_diem(m.group(1)), tach_ten_diem(m.group(2))),
        s,
    )

    # 2. Góc giữa đường thẳng & mặt phẳng / hai mặt phẳng / hai đường thẳng
    # 2a. (SC, (ABCD)) -> "góc giữa đường thẳng S C và mặt phẳng A B C D"
    s = re.sub(
        r"(?:góc\s+(?:giữa\s+)?)?\(\s*([A-Z]'*[A-Z]'*)\s*[,;]\s*\(\s*([A-Z][A-Za-z0-9'’′_.{}]{2,10})\s*\)\s*\)",
        lambda m: " góc giữa đường thẳng %s và mặt phẳng %s " % (tach_ten_diem(m.group(1)), tach_ten_diem(m.group(2))),
        s,
        flags=re.I,
    )
    # 2b. ((ABCD), SC) -> "góc giữa mặt phẳng A B C D và đường thẳng S C"
    s = re.sub(
        r"(?:góc\s+(?:giữa\s+)?)?\(\s*\(\s*([A-Z][A-Za-z0-9'’′_.{}]{2,10})\s*\)\s*[,;]\s*([A-Z]'*[A-Z]'*)\s*\)",
        lambda m: " góc giữa mặt phẳng %s và đường thẳng %s " % (tach_ten_diem(m.group(1)), tach_ten_diem(m.group(2))),
        s,
        flags=re.I,
    )
    # 2c. ((SAB), (ABCD)) -> "góc giữa mặt phẳng S A B và mặt phẳng A B C D"
    s = re.sub(
        r"(?:góc\s+(?:giữa\s+)?)?\(\s*\(\s*([A-Z][A-Za-z0-9'’′_.{}]{2,10})\s*\)\s*[,;]\s*\(\s*([A-Z][A-Za-z0-9'’′_.{}]{2,10})\s*\)\s*\)",
        lambda m: " góc giữa mặt phẳng %s và mặt phẳng %s " % (tach_ten_diem(m.group(1)), tach_ten_diem(m.group(2))),
        s,
        flags=re.I,
    )
    # 2d. (SA, BC) -> "góc giữa đường thẳng S A và đường thẳng B C"
    s = re.sub(
        r"(?:góc\s+(?:giữa\s+)?)?(?<![A-Za-zÀ-ỹ0-9_])\(\s*([A-Z]'*[A-Z]'*)\s*[,;]\s*([A-Z]'*[A-Z]'*)\s*\)",
        lambda m: " góc giữa đường thẳng %s và đường thẳng %s " % (tach_ten_diem(m.group(1)), tach_ten_diem(m.group(2))),
        s,
        flags=re.I,
    )

    # 3. Góc 3 đỉnh & tam giác: \widehat{SCA}, \angle ABC, ∠SCA, \triangle ABC, △ABC
    s = re.sub(
        r"(?:góc\s+)?(?:\\(?:widehat|hat|angle)\s*\{([A-Za-z0-9'’′_\s]+)\}|(?:\\angle\b|∠)\s*([A-Z]'*[A-Z]'*[A-Z]'*|[A-Z]'*))",
        lambda m: " góc %s " % tach_ten_diem(m.group(1) or m.group(2)),
        s,
        flags=re.I,
    )
    s = re.sub(
        r"(?:tam\s+giác\s+)?(?:\\triangle\b|\\Delta\b|△|Δ)\s*\{?\s*([A-Z]'*[A-Z]'*[A-Z]'*)\s*\}?",
        lambda m: " tam giác %s " % tach_ten_diem(m.group(1)),
        s,
        flags=re.I,
    )

    # 4. Phân số chứa căn & căn đơn lẻ
    s = _thay_phan_so_chua_can(s)
    s = re.sub(r"\\sqrt\s*\[\s*3\s*\]\s*\{([^{}]+)\}", lambda m: " căn bậc ba của %s " % _doc_bieu_thuc_ngan(m.group(1)), s)
    s = re.sub(r"\\sqrt\s*\{([^{}]+)\}", lambda m: " căn %s " % _doc_bieu_thuc_ngan(m.group(1)), s)
    s = re.sub(r"([a-zA-Z0-9])\s*√\s*\(([^()]+)\)", lambda m: "%s căn %s " % (m.group(1), _doc_bieu_thuc_ngan(m.group(2))), s)
    s = re.sub(r"([a-zA-Z0-9])\s*√\s*(\d+(?:[.,]\d+)?|[a-zA-Z])", r"\1 căn \2 ", s)
    s = re.sub(r"√\s*\(([^()]+)\)", lambda m: " căn %s " % _doc_bieu_thuc_ngan(m.group(1)), s)
    s = re.sub(r"√\s*(\d+(?:[.,]\d+)?|[a-zA-Z])", r" căn \1 ", s)

    # 5. Tổ hợp, chỉnh hợp, xác suất & biến cố đối
    s = re.sub(r"\\[dt]?binom\s*\{\s*(\w+)\s*\}\s*\{\s*(\w+)\s*\}", r" tổ hợp chập \2 của \1 ", s)
    s = re.sub(r"(?<![A-Za-zÀ-ỹ])C\s*_\s*\{?\s*(\w+?)\s*\}?\s*\^\s*\{?\s*(\w+)\s*\}?(?![\w])", r" tổ hợp chập \2 của \1 ", s)
    s = re.sub(r"(?<![A-Za-zÀ-ỹ])C\s*\^\s*\{?\s*(\w+?)\s*\}?\s*_\s*\{?\s*(\w+)\s*\}?(?![\w])", r" tổ hợp chập \1 của \2 ", s)
    s = re.sub(r"(?<![A-Za-zÀ-ỹ])C\s*\(\s*(\d+|[nk])\s*[,;]\s*(\d+|[nk])\s*\)", r" tổ hợp chập \2 của \1 ", s)
    s = re.sub(r"(?<![A-Za-zÀ-ỹ])A\s*_\s*\{?\s*(\w+?)\s*\}?\s*\^\s*\{?\s*(\w+)\s*\}?(?![\w])", r" chỉnh hợp chập \2 của \1 ", s)
    s = re.sub(r"(?<![A-Za-zÀ-ỹ])A\s*\^\s*\{?\s*(\w+?)\s*\}?\s*_\s*\{?\s*(\w+)\s*\}?(?![\w])", r" chỉnh hợp chập \1 của \2 ", s)
    s = re.sub(r"(?<![A-Za-zÀ-ỹ])n\s*\(\s*(?:\\Omega|Ω|Omega)\s*\)|\|\s*(?:\\Omega|Ω)\s*\|", " số phần tử không gian mẫu ", s)

    bc = r"(?:\\(?:overline|bar)\s*\{?\s*[A-Za-z]\s*\}?|[ĀĒĪŌŪ]|[A-Z]\u0304?)(?:\s*(?:\\cap|∩|\\cup|∪)\s*(?:\\(?:overline|bar)\s*\{?\s*[A-Za-z]\s*\}?|[A-Z]))?"

    def _sub_p(m):
        a, doi = _bien_co_tu_nhien(m.group(1))
        if m.group(2):
            b, _ = _bien_co_tu_nhien(m.group(2))
            return " xác suất của %s với điều kiện %s " % (a.replace("biến cố đối ", ""), b.replace("biến cố đối ", ""))
        return " xác suất %s " % (a if doi else "của " + a)

    s = re.sub(r"(?<![A-Za-zÀ-ỹ])P\s*\(\s*(" + bc + r")\s*(?:(?:\\mid|\||∣)\s*(" + bc + r"))?\s*\)", _sub_p, s)
    # Biến cố đối đứng riêng: \overline{A}, \bar{A}, Ā -> "biến cố đối A ngang" (tránh lặp "biến cố đối biến cố đối")
    s = re.sub(
        r"(?:biến\s+cố\s+đối\s+)?(?:\\(?:overline|bar)\s*\{?\s*([A-Za-z])\s*\}?|([ĀĒĪŌŪ])|([A-Z])\u0304)",
        lambda m: " biến cố đối %s ngang " % (m.group(1) or _MACRON_MAP.get(m.group(2) or "", "") or m.group(3)),
        s,
        flags=re.I,
    )

    # 6. Quan hệ hình học & so sánh đại số
    for pat, rep in (
        (r"\\perp\b|⊥", " vuông góc với "),
        (r"\\parallel\b|∥|//", " song song với "),
        (r"\\(?:leq|le)\b|≤", " nhỏ hơn hoặc bằng "),
        (r"\\(?:geq|ge)\b|≥", " lớn hơn hoặc bằng "),
        (r"\\(?:neq|ne)\b|≠", " khác "),
        (r"\\approx\b|≈", " xấp xỉ "),
        (r"\\(?:sim|backsim)\b|∼", " đồng dạng với "),
        (r"\\(?:Rightarrow|implies)\b|⇒", ", suy ra "),
        (r"\\(?:Leftrightarrow|iff)\b|⇔", ", tương đương "),
        (r"\\in\b|∈", " thuộc "),
        (r"\\notin\b|∉", " không thuộc "),
        (r"\\cap\b|∩", " giao "),
        (r"\\cup\b|∪", " hợp "),
    ):
        s = re.sub(pat, rep, s)

    # 7. Mặt phẳng đứng riêng (SBD), (ABCD) (chỉ 3-4 chữ hoa tên đỉnh hình học)
    s = re.sub(
        r"(?:mặt\s+phẳng\s+)?\(\s*([A-Z]'*[A-Z]'*[A-Z]'*(?:[A-Z]'*)?)\s*\)",
        lambda m: " mặt phẳng %s " % tach_ten_diem(m.group(1)),
        s,
        flags=re.I,
    )

    # 8. Ký hiệu độ: 45^\circ, 45° -> "45 độ"
    s = re.sub(r"(\d+(?:[.,]\d+)?)\s*(?:\^\s*\{?\s*\\circ\s*\}?|°)", r"\1 độ", s)

    # Dọn khoảng trắng thừa & chống lặp cụm
    s = re.sub(r"(?i)\bmặt phẳng\s+mặt phẳng\b", "mặt phẳng", s)
    s = re.sub(r"(?i)\bbiến cố đối\s+biến cố đối\b", "biến cố đối", s)
    s = re.sub(r"(?i)\bgóc\s+góc\b", "góc", s)
    s = re.sub(r"(?i)\btam giác\s+tam giác\b", "tam giác", s)
    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    return re.sub(r"\s+", " ", s).strip()


__all__ = ["doc_toan_tu_nhien", "tach_ten_diem"]
