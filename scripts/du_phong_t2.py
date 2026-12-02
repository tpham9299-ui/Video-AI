"""Bộ dựng hình Tầng 2 dự phòng tất định (0 tốn API Gemini) cho THUC_TE & XAC_SUAT.

Vai trò (Lớp 3 — chốt cuối chống thiếu hình Tầng 2 / chống đứng im / chống đốt quota key):
  - Khi gặp `KHUNG4TANG_3D_RONG`, `t2_trong`, `hinh_dung_im` hoặc lỗi hộp cát sau tối đa 1 lần gọi AI sửa,
    module này sinh mã Python 100% thuần, dùng trực tiếp `scripts/kho_manh_svg.py` (0 gọi mạng)
    và vượt qua hộp cát `scripts/tu_sinh_svg.py` với 0 lỗi bảo mật và 0 lỗi thẩm mỹ.
  - Chọn đúng mảnh ghép mô hình theo từ khóa đề bài; nếu không khớp từ khóa nào thì dựng khung
    cột số liệu (`cot_so_lieu`) — v103 Phần 2: mô hình TOÀN CHIỀU RỘNG, không còn người que / vạch chia đôi.
  - v102.1: `hop_bi_mau` CHỈ khi đề thật sự có bi / bóng / quả cầu / hộp-túi bốc thăm. Đề có các đối tượng đặt tên
    (trạm phát tín hiệu A, B, C; máy, mạch, thành phố...) -> mảnh trung tính `so_do_diem_ket_noi` (điểm - kết nối).
  - Bắt buộc có hình hợp lệ trong vùng an toàn T2 ngay từ cảnh 2 (`de_bai`, `buoc: 0`), và mỗi bước
    tiếp theo thay đổi rõ ít nhất 2 yếu tố trực quan (biểu cảm người que `nguoi_que_gai_dau` ->
    `nguoi_que_chi_bang` -> `nguoi_que_aha` -> `nguoi_que_hoan_ho` kèm đổi nhãn/số liệu/trạng thái mô hình)
    để tuyệt đối không bị `hinh_dung_im`.
  - Gắn cờ `tu_cuu_t2: True` để nhật ký BP2 và `scripts/chuanbi.py` theo dõi rõ.
"""
import json
import math
import os
import re
import sys

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if os.path.dirname(os.path.abspath(__file__)) not in sys.path:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

MANH_THUC_TE = (
    "bieu_do_loi_nhuan",
    "be_nuoc_muc_chat_long",
    "xe_di_chuyen",
    "tui_tien_lai_suat",
    "hop_chu_nhat_3d",
    "dong_ho_thoi_gian",
    "tru_trai_phang",
    "vuon_chu_nhat_bo_song",
    "do_thi_tang_truong",
)
MANH_XAC_SUAT = (
    "hop_bi_mau",
    "xuc_xac_1_6",
    "dong_xu",
    "la_bai_the_so",
    "nut_cay_xac_suat",
    "o_quy_tac_nhan",
    "day_the_so",
    "hop_the_mau",
)

# v102.3: CHỈ vẽ xe khi đề thật sự nói về ô tô / xe cộ / giao thông ("quãng đường", "vận tốc" đứng riêng KHÔNG đủ:
# bài kiến bò trên hình trụ cũng hỏi "quãng đường ngắn nhất"). Khớp RE_XE_CO_ ở KiemTraHinh.gs.
RE_XE_CO = re.compile(r"ô\s*tô|ôtô|xe hơi|xe máy|xe đạp|xe buýt|xe khách|xe tải|lái xe|chiếc xe|đoàn tàu|tàu hỏa|tàu điện|giao thông|km/h", re.I)
# Khối tròn xoay / hộp / trải phẳng -> sân khấu hình học tương ứng (trải phẳng hình trụ -> hình chữ nhật + đường chéo)
RE_KHOI_TRU = re.compile(r"hình trụ|trụ tròn|ống trụ|cột trụ|bồn trụ|thân cột|cái cột|\blon\b|ống hình trụ", re.I)
RE_KHOI_NON = re.compile(r"hình nón|nón lá|cái phễu|\bphễu\b", re.I)
RE_TRAI_PHANG = re.compile(r"trải phẳng|mặt xung quanh|bò (?:trên|quanh|dọc)|quấn quanh|cuốn quanh|dây quấn|con kiến", re.I)
RE_NGAY_SINH = re.compile(r"ngày sinh|sinh nhật|trùng ngày|trùng nhau|đôi một khác|khác nhau đôi một|quy tắc nhân", re.I)


def la_de_xe_co(t):
    """v102.3 (khớp laDeXeCo_ ở KiemTraHinh.gs): đề có ô tô / xe cộ / giao thông thật."""
    return bool(RE_XE_CO.search(str(t or "")))


def _so_sau(t, mau):
    m = re.search(mau, t, re.I)
    if not m:
        return None
    try:
        return float(m.group(1).replace(",", "."))
    except (TypeError, ValueError):
        return None


def so_viet_gon(v):
    """12.0 -> "12", 2.5 -> "2,5" (dấu phẩy thập phân kiểu Việt)."""
    if v is None:
        return ""
    if abs(v - round(v)) < 1e-9:
        return str(int(round(v)))
    return ("%.2f" % v).rstrip("0").rstrip(".").replace(".", ",")


def trich_khoi_trai_phang(van):
    """Đọc kích thước khối trải phẳng từ đề: chu vi đáy / bán kính / chiều cao (+ đơn vị)."""
    t = str(van or "")
    dv_m = re.search(r"\d\s*(cm|dm|mm|km|m)\b", t)
    dv = dv_m.group(1) if dv_m else ""
    C = _so_sau(t, r"chu vi(?:\s*(?:đáy|đường tròn đáy|mặt đáy))?\s*(?:là|bằng|=)?\s*(\d+(?:[.,]\d+)?)")
    r = _so_sau(t, r"bán kính(?:\s*đáy)?\s*(?:là|bằng|=)?\s*(\d+(?:[.,]\d+)?)")
    h = _so_sau(t, r"(?:chiều cao|cao)\s*(?:là|bằng|=)?\s*(\d+(?:[.,]\d+)?)")
    return {"C": C, "r": r, "h": h, "dv": dv}


def trich_quy_tac_nhan(van):
    """Bài ngày sinh / bốc thẻ: k lượt (học sinh / người / lần) chọn từ N giá trị (thẻ 1..N, 365 ngày)."""
    t = str(van or "").lower()
    N = _so_sau(t, r"(?:từ\s*)?1\s*(?:đến|tới|-|–|…|\.\.\.)\s*(\d+)")
    if N is None and "trich_so_the" in globals():
        N = trich_so_the(t)   # v102.7: "1, 2, ..., 365"
    if N is None:
        N = _so_sau(t, r"(\d+)\s*(?:ngày|thẻ|tấm thẻ|lá|số)")
    k = _so_sau(t, r"(\d+)\s*(?:học sinh|người|bạn|em|vị khách|lần|thẻ được|lượt)")
    if N is None or k is None:
        return None
    N, k = int(N), int(k)
    if not (2 <= k <= 6 and N >= k):
        return None
    return {"N": N, "k": k}

_SO_CHU = {"hai": 2, "ba": 3, "bốn": 4, "năm": 5, "sáu": 6, "bảy": 7, "tám": 8, "chín": 9, "mười": 10, "một": 1}


def _so_hoac_chu(v):
    v = str(v or "").strip().lower()
    if v.isdigit():
        return int(v)
    return _SO_CHU.get(v)


def trich_so_the(van):
    """v102.7: số thẻ N của bộ thẻ đánh số trong đề ("đánh số từ 1 đến 12", "1, 2, ..., 365", "12 tấm thẻ"); None nếu không rõ.
    KHÔNG BAO GIỜ mặc định 9 (lỗi khóa cứng 9 thẻ cam 1..9)."""
    t = str(van or "").lower()
    m = re.search(r"(?:từ\s*)?\b1\s*(?:đến|tới|–|…|\.\.\.)\s*(\d{1,4})\b(?!\s*(?:%|cm|m\b|km|kg|giờ|phút|năm|ngày))", t)
    if m and int(m.group(1)) >= 2:
        return int(m.group(1))
    m = re.search(r"\b1\s*,\s*2\s*,\s*(?:3\s*,\s*)?(?:\.\.\.|…)\s*,?\s*(\d{1,4})", t)
    if m:
        return int(m.group(1))
    for m in re.finditer(r"(\d{1,4}|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s*(?:tấm|chiếc|lá)?\s*thẻ", t):
        # "rút / chọn / lấy 2 thẻ" là số thẻ ĐƯỢC CHỌN, không phải cỡ bộ thẻ
        if re.search(r"(?:rút|chọn|lấy|bốc|mỗi bạn|ngẫu nhiên)\s*(?:ra\s*)?(?:đồng thời\s*)?(?:ngẫu nhiên\s*)?$", t[max(0, m.start() - 24):m.start()]):
            continue
        if (_so_hoac_chu(m.group(1)) or 0) >= 2:
            return _so_hoac_chu(m.group(1))
    return None


def trich_nhom_du(van, N):
    """v102.7: đề "chia hết cho k" với bộ thẻ 1..N (N <= 12, k = 2..4) -> nhóm theo số dư [Dư 0, Dư 1, ...]."""
    t = str(van or "").lower()
    m = re.search(r"chia hết cho\s*(\d)", t)
    if not m or not N or N > 12:
        return None
    k = int(m.group(1))
    if not 2 <= k <= 4:
        return None
    nhom = [[i for i in range(1, N + 1) if i % k == r] for r in range(k)]
    return {"k": k, "nhom": nhom, "nhan": ["Dư %d" % r for r in range(k)]}


_MAU_THE_DE = {"đỏ": "do", "xanh": "xanh", "vàng": "vang", "trắng": "trang", "cam": "cam", "tím": "tim", "đen": "den"}


def trich_hop_the(van):
    """v102.7 (khớp theNhieuHopHoacMau_ ở KiemTraHinh.gs): đề có >= 2 hộp / túi hoặc thẻ >= 2 màu -> danh sách hộp đúng số + màu.
    Trả None khi đề không phải dạng nhiều hộp / nhiều màu."""
    t = str(van or "").lower()
    so_hop = 0
    m = re.search(r"(\d+|hai|ba|bốn|năm)\s+(?:cái\s+)?(?:hộp|túi|bình)", t)
    if m:
        so_hop = _so_hoac_chu(m.group(1)) or 0
    hop_rieng = []
    for mh in re.finditer(r"(?:hộp|túi)\s*(?:thứ\s*)?(\d|i{1,3}|một|hai|ba)\b\s*(?:có|chứa|đựng|gồm)?([^.;]*)", t):
        dem = {}
        for mm in re.finditer(r"(\d+)\s*(?:tấm\s*|chiếc\s*|viên\s*|quả\s*)?(?:thẻ|bi|bóng|quả cầu)?\s*(?:màu\s*)?(đỏ|xanh|vàng|trắng|cam|tím|đen)", mh.group(2)):
            k_ = _MAU_THE_DE[mm.group(2)]
            dem[k_] = dem.get(k_, 0) + int(mm.group(1))
        if dem:
            hop_rieng.append(dem)
    mau = []
    for mm in re.finditer(r"thẻ\s+(?:màu\s+)?(đỏ|xanh|vàng|trắng|cam|tím|đen)", t):
        if mm.group(1) not in mau:
            mau.append(mm.group(1))
    if so_hop < 2 and len(hop_rieng) < 2 and len(mau) < 2:
        return None
    if len(hop_rieng) >= 2:
        ds = hop_rieng
    else:
        dem = {}
        # chỉ phần GIẢ THIẾT (trước câu hỏi "Tính / Tìm xác suất") + lấy lần nêu đầu tiên mỗi màu ("đúng 2 thẻ đỏ" không ghi đè)
        gia_thiet = re.split(r"tính xác suất|tìm xác suất|xác suất (?:để|của)", t)[0]
        for mm in re.finditer(r"(\d+)\s*(?:tấm\s*|chiếc\s*)?thẻ\s*(?:màu\s*)?(đỏ|xanh|vàng|trắng|cam|tím|đen)", gia_thiet):
            dem.setdefault(_MAU_THE_DE[mm.group(2)], int(mm.group(1)))
        if not dem:
            dem = {_MAU_THE_DE[c]: 2 for c in (mau or ["đỏ", "xanh"])}
        ds = [dict(dem) for _ in range(max(1, min(4, so_hop or 1)))]
    return [dict(h, ten="Hộp %d" % (i + 1)) for i, h in enumerate(ds[:4])]


_MACRON = {"A": "Ā", "E": "Ē", "I": "Ī", "O": "Ō", "U": "Ū"}


def _lam_sach_chu(s, toi_da=16):
    t = str(s or "").replace("$", "").replace("\\\\", "\\")
    t = re.sub(r"\\(?:overline|bar)\s*\{\s*([A-Za-z])\s*\}", lambda m: _MACRON.get(m.group(1), m.group(1)), t)
    t = re.sub(r"\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}", r"\1/\2", t)
    t = re.sub(r"\\(?:text|mathrm|mathbf|textbf|operatorname)\s*\{([^{}]*)\}", r"\1", t)
    t = re.sub(r"\\(?:Omega)\b", "Ω", t)
    t = re.sub(r"\\(?:cdot|times)\b", "×", t)
    t = re.sub(r"\\[A-Za-z]+", "", t)
    t = re.sub(r"[{}\\_^\"'`<>&]", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    if len(t) <= toi_da:
        return t
    cat = t[:toi_da].rsplit(" ", 1)[0].strip()
    if not cat or len(cat) < 4:
        cat = t[:toi_da].strip()
    if cat.count("(") > cat.count(")"):
        cat = cat.rsplit("(", 1)[0].strip()
    return cat


def _tap_so_dap_an(kb):
    de = str(kb.get("de_bai") or "")
    da = str(kb.get("dap_an_cuoi") or kb.get("dap_an") or "")
    so = []
    for x in re.findall(r"\d+(?:[.,]\d+)?(?:/\d+)?", da):
        if x and x not in de and x not in so:
            so.append(x)
    return so


def _che_dap_an_nhan(nhan, so_da):
    s = str(nhan or "")
    for x in so_da:
        if len(x) >= 2 and x in s:
            s = s.replace(x, "?")
    return s


def _trich_bi_mau(van):
    """Trích số lượng bi các màu từ đề bài Xác suất (trả dict truyền thẳng cho hop_bi_mau)."""
    t = str(van or "").lower()
    bang = [
        ("do", r"(\d+)\s*(?:viên\s*)?(?:bi|bóng|quả(?:\s*cầu)?)\s*(?:màu\s*)?đỏ"),
        ("nhan", r"(\d+)\s*(?:viên\s*)?(?:bi|bóng|quả(?:\s*cầu)?)\s*(?:màu\s*)?xanh(?:\s*dương|\s*lam)?"),
        ("ket", r"(\d+)\s*(?:viên\s*)?(?:bi|bóng|quả(?:\s*cầu)?)\s*(?:màu\s*)?vàng"),
        ("la", r"(\d+)\s*(?:viên\s*)?(?:bi|bóng|quả(?:\s*cầu)?)\s*(?:màu\s*)?(?:xanh\s*lá|lục)"),
        ("cam", r"(\d+)\s*(?:viên\s*)?(?:bi|bóng|quả(?:\s*cầu)?)\s*(?:màu\s*)?cam"),
        ("chu", r"(\d+)\s*(?:viên\s*)?(?:bi|bóng|quả(?:\s*cầu)?)\s*(?:màu\s*)?trắng"),
    ]
    kq = {}
    for k, pat in bang:
        m = re.search(pat, t)
        if m:
            n = max(1, min(6, int(m.group(1))))
            kq[k] = n
    if not kq:
        return {"do": 3, "nhan": 3, "ket": 3}
    tong = sum(kq.values())
    if tong > 9:
        scale = 9.0 / tong
        kq = {k: max(1, int(round(v * scale))) for k, v in kq.items()}
    return kq


def _trich_so_lieu(van):
    """Trích tối đa 6 số dương tiêu biểu từ đề để làm dữ liệu động cho mô hình."""
    ds = []
    for m in re.findall(r"\d+(?:[.,]\d+)?", str(van or "")):
        try:
            v = float(m.replace(",", "."))
            if v > 0:
                ds.append((m, v))
        except ValueError:
            pass
    return ds[:6]


def _trich_cong_thuc_chinh(kb, so_da):
    """Đọc công thức chính từ `khung4tang.buoc[].the[].dong` và `canh[].noi_dung_man_hinh` (che đáp án)."""
    ra = []
    k4 = kb.get("khung4tang") if isinstance(kb.get("khung4tang"), dict) else {}
    for d in k4.get("de_ghim") or []:
        if isinstance(d, dict) and d.get("nhan"):
            s = _che_dap_an_nhan(_lam_sach_chu(d["nhan"], 18), so_da)
            if s and s not in ra:
                ra.append(s)
    for b in k4.get("buoc") or []:
        if not isinstance(b, dict):
            continue
        for th in b.get("the") or []:
            if isinstance(th, dict) and isinstance(th.get("dong"), list):
                for line in th["dong"]:
                    s = _che_dap_an_nhan(_lam_sach_chu(line, 18), so_da)
                    if s and s not in ra:
                        ra.append(s)
    for c in kb.get("canh") or []:
        if not isinstance(c, dict):
            continue
        if re.search(r"dap_an|ket_qua", str(c.get("loai") or ""), re.I):
            continue
        for line in c.get("noi_dung_man_hinh") or []:
            s = _che_dap_an_nhan(_lam_sach_chu(line, 18), so_da)
            if s and s not in ra:
                ra.append(s)
    return ra[:4]


RE_TOI_UU = re.compile(r"lớn nhất|nhỏ nhất|tối đa|tối thiểu|cực đại|cực tiểu|tối ưu", re.I)


def _cac_dong_buoc(kb):
    k4 = kb.get("khung4tang") if isinstance(kb.get("khung4tang"), dict) else {}
    for b in k4.get("buoc") or []:
        if not isinstance(b, dict):
            continue
        for th in b.get("the") or []:
            if isinstance(th, dict):
                for line in (th.get("dong") if isinstance(th.get("dong"), list) else [th.get("noi_dung")]):
                    if line:
                        yield b, str(line)
    for c in kb.get("canh") or []:
        if isinstance(c, dict):
            for line in c.get("noi_dung_man_hinh") or []:
                yield {}, str(line)


def _trich_dinh(kb, so_da):
    """Nhãn đỉnh parabol / điểm tối ưu "x = 50/3" từ thẻ bước (bước Đáp án bị bỏ qua để không lộ sớm)."""
    for b, line in _cac_dong_buoc(kb):
        if re.search(r"đáp án|đáp số", str(b.get("nhan") or ""), re.I):
            continue
        s_ = _lam_sach_chu(line, 14)
        if re.match(r"^[a-zA-Z]\s*=\s*[\d(]", s_) and not re.search(r"[a-zA-Z]{2}", s_):
            return s_
    return ""


def _trich_tong_rao(kb):
    """Ràng buộc tổng chiều dài lưới / rào ("3x + y = 100") từ thẻ bước."""
    for _b, line in _cac_dong_buoc(kb):
        s_ = _lam_sach_chu(line, 20)
        if re.match(r"^\d*\s*[a-z](?:\s*\+\s*\d*\s*[a-z])+\s*=\s*\d", s_):
            return s_
    return ""


DOI_TUONG_KET_NOI = r"trạm|tín hiệu|phát sóng|máy|thiết bị|linh kiện|mạch|công tắc|bóng đèn|thành phố|địa điểm|điểm|nút|xạ thủ|cầu thủ|vận động viên|đội"


def la_de_co_bi(t):
    """v102.1 (khớp laDeCoBi_ ở KiemTraHinh.gs): chỉ coi là đề hộp bi khi có bi / bóng / quả cầu / hộp-túi bốc thăm thật."""
    return bool(re.search(r"\bbi\b|viên\s+bi|quả\s+bóng|quả\s+cầu|bóng\s+(?:màu|đỏ|xanh|vàng|trắng|đen)|bốc\s+thăm|"
                          r"(?:hộp|túi|bình)\s+(?:kín\s+)?(?:đựng|chứa)\s+(?:\d+\s+)?(?:viên|quả|bi|bóng)", str(t or "").lower()))


RE_VUON_RAO = re.compile(r"mảnh vườn|khu vườn|vườn rau|vườn hoa|mảnh đất|thửa ruộng|khu đất|hàng rào|rào lưới|lưới rào|\brào\b|làm rào|"
                         r"bờ sông|sát tường|dựa tường|vách ngăn|chuồng|sân chơi|bãi cỏ", re.I)


def la_de_vuon_rao(t):
    """v102.6 (khớp laDeVuonRao_ ở SanKhau.gs): bài rào vườn / chia đất / sát bờ sông (không có khối hộp thật)."""
    s = str(t or "").lower()
    return bool(RE_VUON_RAO.search(s)) and not re.search(r"hình hộp|thùng|bể nước|bể cá|lập phương|lăng trụ|cắt (?:bỏ )?(?:4|bốn) góc|gập", s)


def doi_tuong_dat_ten(van):
    """Tên đối tượng 1 chữ hoa đứng riêng trong đề ("trạm A, B, C" -> [A, B, C]), tối đa 5."""
    ra = []
    for m in re.finditer(r"(?:^|[\s,;(])([A-Z])(?=[\s,;.)]|$)", str(van or "")):
        if m.group(1) not in ra and len(ra) < 5:
            ra.append(m.group(1))
    return ra


def chon_manh_du_phong(kb):
    """Chọn mảnh ghép chính xác nhất trong `kho_manh_svg.py` theo từ khóa đề bài, `mo_ta_minh_hoa` từng cảnh & chuyên mục.
    Nếu không khớp từ khóa nào thì trả `cot_so_lieu` (cột số liệu của đề, đổi theo bước)."""
    kb = kb if isinstance(kb, dict) else {}
    mon = str(kb.get("mon") or "").upper()
    mo_ta_canh = " ".join(
        str(c.get("mo_ta_minh_hoa") or (c.get("minh_hoa") or {}).get("mo_ta") or "")
        for c in (kb.get("canh") or []) if isinstance(c, dict)
    )
    van = " ".join(str(kb.get(k) or "") for k in ("de_bai", "chu_de", "tieu_de", "can_tim")).strip()
    van_day_du = (van + " " + mo_ta_canh).strip()
    t = van_day_du.lower()
    t_de = van.lower()
    la_xs = mon == "XAC_SUAT" or (
        mon != "THUC_TE" and bool(re.search(r"xác suất|ngẫu nhiên|biến cố|không gian mẫu", t_de))
    )
    so_da = _tap_so_dap_an(kb)
    cong_thuc = _trich_cong_thuc_chinh(kb, so_da)

    if la_xs:
        if re.search(r"xúc xắc|súc sắc|con xúc xắc", t):
            manh = "xuc_xac_1_6"
        elif re.search(r"đồng xu|tung xu|gieo xu|sấp|ngửa", t):
            manh = "dong_xu"
        elif re.search(r"thẻ|phiếu", t_de) and trich_hop_the(t_de):
            # v102.7: nhiều hộp / nhiều màu thẻ -> đúng số hộp + đúng màu, số lượng (trước đây rơi về 9 thẻ cam 1..9)
            manh = "hop_the_mau"
        elif la_de_co_bi(t_de):
            manh = "hop_bi_mau"
        elif len(doi_tuong_dat_ten(van)) >= 2 and re.search(DOI_TUONG_KET_NOI, t_de):
            manh = "so_do_diem_ket_noi"
        elif trich_quy_tac_nhan(t_de) and (RE_NGAY_SINH.search(t_de) or (re.search(r"thẻ|lá bài|đánh số|phiếu", t_de) and (trich_so_the(t_de) or 99) > 12)):
            # v102.3: ngày sinh / bốc thẻ có hoàn lại -> dãy ô quy tắc nhân đổi theo từng bước (không đứng im 2 icon)
            # v102.7: bước Đề bài vẽ dải thẻ rút gọn 1, 2, 3, …, N kèm k lượt chọn (day_the_so)
            manh = "o_quy_tac_nhan"
        elif re.search(r"thẻ|đánh số|phiếu", t_de) and trich_so_the(t_de):
            # v102.7: thẻ 1..N tham số (N <= 12 đủ N thẻ; N > 12 dải rút gọn) + nhóm số dư khi đề hỏi chia hết
            manh = "day_the_so"
        elif re.search(r"thẻ|lá bài|bộ bài|đánh số|phiếu", t_de):
            manh = "la_bai_the_so"
        elif re.search(r"bayes|xét nghiệm|dương tính|âm tính|có điều kiện|lần lượt|liên tiếp|độc lập|bắn|thi đấu|cây xác suất|sơ đồ cây|nhà máy|phân xưởng", t):
            manh = "nut_cay_xac_suat"
        elif re.search(r"thẻ|lá bài|bộ bài|đánh số|phiếu|rút", t):
            manh = "la_bai_the_so"
        else:
            manh = "cot_so_lieu"
        n_the = trich_so_the(t_de)
        return {"manh": manh, "mon": "XAC_SUAT", "bi": _trich_bi_mau(van_day_du), "so": _trich_so_lieu(van), "cong_thuc": cong_thuc,
                "doi_tuong": doi_tuong_dat_ten(van), "qtn": trich_quy_tac_nhan(t_de), "dap_an": str(kb.get("dap_an_cuoi") or kb.get("dap_an") or ""),
                "n_the": n_the, "nhom_du": trich_nhom_du(t_de, n_the), "hop_the": trich_hop_the(t_de) if manh == "hop_the_mau" else None,
                "de": t_de}

    # Toán thực tế (THUC_TE): bài tiền bạc / tài chính TUYỆT ĐỐI không rơi về hop_chu_nhat_3d
    la_tai_chinh = bool(re.search(r"lãi suất|lãi kép|gửi tiết kiệm|ngân hàng|tiền gửi|trả góp|vay vốn|lạm phát|lợi nhuận|doanh thu|giá vé|giá bán|chi phí|giảm giá|tăng giá|tiền lãi|kinh doanh", t_de))
    toi_uu = bool(RE_TOI_UU.search(t_de))
    kieu_do_thi = None
    if RE_TRAI_PHANG.search(t_de) and (RE_KHOI_TRU.search(t_de) or RE_KHOI_NON.search(t_de) or re.search(r"hộp|lập phương|khối", t_de)):
        # v102.7: kiến bò / quấn dây quanh khối -> trải phẳng TRƯỚC mọi nhánh khác ("lon nước", "quãng đường" không kéo sang bể / xe)
        manh = "tru_trai_phang"
    elif re.search(r"lãi suất|lãi kép|gửi tiết kiệm|ngân hàng|tiền gửi|trả góp|vay vốn|lạm phát|cấp số nhân|tăng trưởng|dân số|vi khuẩn|mỗi năm tăng|tăng thêm\s*\d+\s*%", t_de):
        # v102.7: tăng trưởng / lãi kép -> đồ thị cột kỳ hạn / đường cong mũ đổi theo bước (thay icon túi tiền đứng yên)
        manh = "do_thi_tang_truong"
        kieu_do_thi = "mu" if re.search(r"dân số|vi khuẩn|tăng trưởng|cấp số nhân", t_de) and not re.search(r"lãi|tiền|gửi", t_de) else "cot"
    elif re.search(r"lợi nhuận|doanh thu|giá vé|giá bán|chi phí|giảm giá|tăng giá|kinh doanh|bán được|khách hàng|cửa hàng|quán", t_de):
        manh = "do_thi_tang_truong"
        kieu_do_thi = "parabol" if toi_uu else "cot"
    elif re.search(r"bể|nước|chất lỏng|vòi|chảy|dung dịch|bồn nước|lít|thể tích nước|mực nước", t):
        manh = "be_nuoc_muc_chat_long"
    elif RE_KHOI_TRU.search(t_de) or RE_KHOI_NON.search(t_de) or (RE_TRAI_PHANG.search(t_de) and re.search(r"hộp|lập phương|hình trụ|hình nón|khối", t_de)):
        # v102.3: hình trụ / nón / hộp trải phẳng -> sân khấu hình học (KHÔNG BAO GIỜ rơi về ô tô)
        manh = "tru_trai_phang"
    elif la_de_xe_co(t_de):
        manh = "xe_di_chuyen"
    elif re.search(r"đồng hồ|kim giờ|kim phút|thời gian|chu kì|bao nhiêu phút|sau bao lâu", t):
        manh = "dong_ho_thoi_gian"
    elif not la_tai_chinh and la_de_vuon_rao(t_de):
        # v102.6 (TT261130-002750-0): vườn / mảnh đất / hàng rào / sát bờ sông -> sơ đồ vườn chữ nhật 2D nhìn từ trên,
        # CẤM khối hộp 3D (hop_chu_nhat_3d) vì sai ngữ nghĩa bài rào lưới / chia đất
        manh = "vuon_chu_nhat_bo_song"
    elif not la_tai_chinh and re.search(r"hộp|bìa|thùng|lập phương|lăng trụ|khối|thể tích|cắt góc|gập", t):
        manh = "hop_chu_nhat_3d"
    elif la_tai_chinh:
        manh = "do_thi_tang_truong"
        kieu_do_thi = "cot"
    elif toi_uu and re.search(r"hàm số|parabol|bậc hai|quỹ đạo|độ cao|ném|đỉnh", t_de):
        manh = "do_thi_tang_truong"
        kieu_do_thi = "parabol"
    else:
        manh = "cot_so_lieu"
    khoi = "non" if RE_KHOI_NON.search(t_de) else ("tru" if RE_KHOI_TRU.search(t_de) else "hop")
    return {"manh": manh, "mon": "THUC_TE", "bi": {}, "so": _trich_so_lieu(van), "cong_thuc": cong_thuc, "de": t_de,
            "khoi": khoi, "kich_thuoc": trich_khoi_trai_phang(van), "dap_an": str(kb.get("dap_an_cuoi") or kb.get("dap_an") or ""),
            "kieu_do_thi": kieu_do_thi or "parabol", "toi_uu": toi_uu, "dinh": _trich_dinh(kb, so_da), "tong_rao": _trich_tong_rao(kb)}


def vai_tro_buoc(b, i, n_eff):
    """v102.3: vai trò sư phạm của bước theo nhãn / tiêu đề (KHÔNG theo vị trí cứng):
    de_bai -> bay -> phan_tich -> tinh_toan -> dap_an -> thu_lai. "Biến cố đối", "loại trừ"... ở bước Phân tích
    KHÔNG còn bị coi là bẫy (trước đây làm người que kẹt "Cẩn thận bẫy!" sang Bước 3 / Bước 5)."""
    b = b if isinstance(b, dict) else {}
    txt = (str(b.get("nhan") or "") + " " + str(b.get("tieu_de") or "")).lower()
    if re.search(r"thử lại|kiểm tra lại|kiểm chứng|thử ngược", txt):
        return "thu_lai"
    if re.search(r"bẫy|cẩn thận|sai lầm|dễ nhầm|ngộ nhận", txt):
        return "bay"
    if re.search(r"đáp án|kết luận|chốt|kết quả|đáp số", txt):
        return "dap_an"
    if i == 0 or re.search(r"đề bài|đọc đề|bài toán|đặt vấn đề", txt):
        return "de_bai" if i == 0 or not re.search(r"tính|thay số", txt) else "tinh_toan"
    if re.search(r"tính|thay số|áp dụng|pytago|py-ta-go|pythago|công thức|quy tắc nhân|nhân", txt):
        return "tinh_toan"
    if i == n_eff - 1:
        return "dap_an"
    return "phan_tich"


NHAN_VAT_THEO_VAI = {
    "de_bai": ("nguoi_que_gai_dau", "ket", "Đọc đề"),
    "bay": ("nguoi_que_canh_bao", "do", "Cẩn thận bẫy!"),
    "phan_tich": ("nguoi_que_chi_bang", "nhan", "Phân tích"),
    "tinh_toan": ("nguoi_que_aha", "ket", "Tính toán"),
    "dap_an": ("nguoi_que_hoan_ho", "la", "Đáp án!"),
    "thu_lai": ("nguoi_que_chi_bang", "la", "Thử lại"),
}


def vai_tro_cac_buoc(buoc_list, n_eff):
    return [vai_tro_buoc(buoc_list[i] if i < len(buoc_list) else {}, i, n_eff) for i in range(n_eff)]


def _nhan_vat_theo_buoc(buoc_list, n_eff):
    """Biểu cảm người que bám ĐÚNG vai trò từng bước (Đề bài -> Bẫy -> Phân tích -> Tính toán -> Đáp án -> Thử lại).
    Trả [(hàm, màu)] như cũ (tương thích ngược); nhãn lấy qua `nhan_nhan_vat`."""
    return [NHAN_VAT_THEO_VAI[v][:2] for v in vai_tro_cac_buoc(buoc_list, n_eff)]


def nhan_nhan_vat(buoc_list, n_eff):
    """Nhãn dưới người que theo vai trò; chỉ có "Thử lại" khi kịch bản thật sự có bước Thử lại."""
    return [NHAN_VAT_THEO_VAI[v][2] for v in vai_tro_cac_buoc(buoc_list, n_eff)]


def _cum_khi_noi(kb, buoc_list, idx, n_eff):
    """Lấy cụm khi_noi nguyên văn từ bước hoặc cảnh tương ứng (để khớp mốc lời đọc)."""
    if idx < len(buoc_list) and isinstance(buoc_list[idx], dict):
        kn = str(buoc_list[idx].get("khi_noi") or "").strip()
        if kn:
            return kn
    canh = kb.get("canh") or []
    if canh:
        ci = min(len(canh) - 1, max(0, round(idx * (len(canh) - 1) / max(1, n_eff - 1))))
        loi = str((canh[ci] or {}).get("loi_thoai") or "").strip()
        tu = loi.split()
        if len(tu) >= 3:
            return " ".join(tu[:4])
    return ""


def _phan_tram_dap_an(dap_an):
    """"481626601/17748900625" | "0,0271" | "2,71%" -> "2,71%" (None nếu không đọc được)."""
    t = str(dap_an or "").replace(" ", "")
    m = re.search(r"(\d+(?:[.,]\d+)?)%", t)
    if m:
        return m.group(1).replace(".", ",") + "%"
    m = re.search(r"(\d+)/(\d+)", t)
    if m and int(m.group(2)):
        v = int(m.group(1)) / int(m.group(2))
    else:
        m = re.search(r"0[.,]\d+", t)
        if not m:
            return None
        v = float(m.group(0).replace(",", "."))
    if not 0 < v < 1:
        return None
    return ("%.2f" % (v * 100)).replace(".", ",") + "%"


def _gia_tri_mo_hinh_buoc(chon, idx, n, nhan_buoc, so_da, vai="phan_tich"):
    """Trả (gia_tri, mau_mo_hinh, nhan_duoi) thay đổi rõ rệt qua từng bước."""
    manh = chon["manh"]
    mau_chuoi = ["nhan", "la", "cam", "ket"]
    mau = "ket" if idx == n - 1 else mau_chuoi[idx % len(mau_chuoi)]
    nhan_sach = _lam_sach_chu(nhan_buoc, 15)
    if idx < n - 1:
        nhan_sach = _che_dap_an_nhan(nhan_sach, so_da)
    if not nhan_sach:
        nhan_sach = ("Phân tích đề", "Thiết lập", "Tính toán", "Chốt kết quả")[min(idx, 3)]

    da_cong_bo = vai in ("dap_an", "thu_lai")

    if manh == "tru_trai_phang":
        kt = chon.get("kich_thuoc") or {}
        dv = (" " + kt.get("dv")) if kt.get("dv") else ""
        khoi = chon.get("khoi") or "tru"
        C, r, h = kt.get("C"), kt.get("r"), kt.get("h")
        if C is None and r is not None:
            C = 2 * math.pi * r
        de_tp = str(chon.get("de") or "")
        nua = bool(re.search(r"đối diện|xuyên tâm|nửa vòng", de_tp)) or not re.search(r"(?:một|1|hai|2|ba|3)\s*vòng", de_tp)
        ca = ("C = " + so_viet_gon(C) + dv) if C else "C"
        if khoi == "tru":
            a = (("C/2 = " + so_viet_gon(C / 2.0) + dv) if C else "C/2") if nua else ca
        elif khoi == "non":
            a = ("l = " + so_viet_gon(h) + dv) if h else "l"
        else:
            a = "a + b"
        b = ("h = " + so_viet_gon(h) + dv) if (h and khoi != "non") else ("r = " + so_viet_gon(r) + dv if r else "h")
        pha = {"de_bai": 0, "bay": 1, "phan_tich": 2}.get(vai, 3)
        d = "d = ?"
        if da_cong_bo:
            m = re.search(r"\d+(?:[.,]\d+)?(?:\s*(?:cm|dm|mm|km|m)\b)?", str(chon.get("dap_an") or ""))
            d = ("d = " + m.group(0)) if m else "d min"
        gt = {"khoi": khoi, "pha": pha, "a": a, "ca": ca if khoi == "tru" else a, "b": b, "d": d, "bay": "Không xuyên"}
        return gt, ("ket" if da_cong_bo else mau), nhan_sach

    if manh == "vuon_chu_nhat_bo_song":
        de = str(chon.get("de") or "")
        so_vach = 2 if re.search(r"(?:2|hai) vách|chia (?:thành )?(?:3|ba) (?:ô|phần|khu)", de) else (1 if re.search(r"vách ngăn|chia (?:thành )?(?:2|hai) (?:ô|phần|khu)", de) else 0)
        bo = "tuong" if re.search(r"tường", de) else ("song" if re.search(r"sông|bờ|kênh|suối|hồ", de) else "khong")
        pha = {"de_bai": 0, "bay": 1, "phan_tich": 1, "tinh_toan": 2}.get(vai, 3)
        gt = {"x": "x", "y": "y", "vach": so_vach, "bo": bo, "pha": pha}
        if chon.get("tong_rao"):
            gt["tong"] = _che_dap_an_nhan(chon["tong_rao"], so_da)
        s_max = ""
        m = re.search(r"\d+(?:[.,]\d+)?", str(chon.get("dap_an") or ""))
        if m:
            s_max = "S = " + __import__("khung4tang.moc_thoi_gian", fromlist=["x"]).lam_tron_so_hien(m.group(0).replace(".", ","))
        if da_cong_bo and s_max:
            gt["s"] = s_max
        if vai == "tinh_toan" and chon.get("toi_uu"):
            # v102.7: bước Tính toán của bài tối ưu -> parabol S(x) có đỉnh cực trị (hình đổi rõ, không đứng im sơ đồ vườn)
            gt_dt = {"kieu": "parabol", "pha": 2, "dinh": _che_dap_an_nhan(chon.get("dinh") or "Đỉnh", so_da), "truc": ["x", "S"]}
            return gt_dt, mau, "", "do_thi_tang_truong"
        return gt, ("ket" if da_cong_bo else mau), ""

    if manh == "o_quy_tac_nhan":
        q = chon.get("qtn") or {"N": 6, "k": 3}
        N, k = int(q["N"]), int(q["k"])
        rong = [str(N)] * k
        giam = [str(N - j) for j in range(k)]
        ket = ""
        doi = bool(re.search(r"ít nhất|trùng|biến cố đối|khác nhau", str(chon.get("de") or "")))
        if vai == "de_bai":
            if re.search(r"thẻ|phiếu|đánh số", str(chon.get("de") or "")):
                # v102.7: dải thẻ rút gọn 1, 2, 3, …, N + k lượt chọn (không icon xấp thẻ ghi số lẻ)
                return {"n": N, "k": k, "rong": 470}, "cam", "", "day_the_so"
            gt = {"o": ["?"] * k, "hien": 0, "tren": "%d lượt · 1→%d" % (k, N)}
        elif vai == "bay":
            gt = {"o": rong, "hien": 1, "tren": "Bẫy: đếm ≥ 2 trùng"}
        elif vai == "phan_tich":
            gt = {"o": rong, "hien": k, "tren": "n(Ω) = %d%s" % (N, str(k).translate(str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")))}
        else:
            if da_cong_bo:
                pt = _phan_tram_dap_an(chon.get("dap_an"))
                ket = ("P ≈ " + pt) if pt else "P(A) = 1 − P(Ā)"
            gt = {"o": giam, "hien": k if vai != "tinh_toan" else max(2, min(k, idx)), "tren": "n(Ā) = %d·…·%d" % (N, N - k + 1), "ket": ket}
            if vai == "thu_lai":
                gt["tren"] = "1 − P(Ā) = P(A)"
            if doi and vai in ("tinh_toan", "dap_an", "thu_lai"):
                gt["tach"] = ["Toàn bộ", "Ā", "A"]
                gt.pop("ket", None)
        return gt, ("ket" if da_cong_bo else mau), nhan_sach

    if manh == "day_the_so":
        N = int(chon.get("n_the") or 0) or 6
        q = chon.get("qtn") or {}
        k = int(q.get("k") or 0) if q else 0
        nd = chon.get("nhom_du")
        gt = {"n": N, "rong": 470}
        if k:
            gt["k"] = k
        if nd and vai not in ("de_bai", "bay"):
            gt.update({"nhom": nd["nhom"], "nhan_nhom": nd["nhan"], "pha": 1})
            if vai in ("tinh_toan", "dap_an", "thu_lai"):
                gt["sang"] = [str(v) for v in nd["nhom"][0]]
        elif vai in ("tinh_toan", "dap_an", "thu_lai") and k:
            gt["sang"] = [str(v) for v in range(1, min(k, N) + 1)]
        elif vai == "bay":
            gt["tren"] = "Đếm cả trường hợp lặp?"
        return gt, ("ket" if da_cong_bo else "cam"), ""

    if manh == "hop_the_mau":
        hop = [dict(h) for h in (chon.get("hop_the") or [])] or [{"ten": "Hộp 1", "do": 2, "xanh": 2}, {"ten": "Hộp 2", "do": 2, "xanh": 2}]
        gt = {"hop": hop, "rong": 470}
        if vai == "de_bai":
            gt["tren"] = "%d hộp" % len(hop)
        elif vai not in ("bay",):
            gt["sang"] = min(len(hop) - 1, max(0, idx - 1))
            mau0 = next((k_ for k_ in hop[gt["sang"]] if k_ != "ten"), "do")
            if vai in ("tinh_toan", "dap_an", "thu_lai"):
                gt["chon"] = [gt["sang"], mau0]
        return gt, ("ket" if da_cong_bo else "nhan"), ""

    if manh == "do_thi_tang_truong":
        kieu = chon.get("kieu_do_thi") or "parabol"
        pha = {"de_bai": 0, "bay": 1, "phan_tich": 1, "tinh_toan": 2}.get(vai, 3)
        truc = ["t", "T"] if kieu in ("cot", "mu") else ["x", "y"]
        if re.search(r"lợi nhuận|doanh thu", str(chon.get("de") or "")):
            truc = ["x", "L"]
        gt = {"kieu": kieu, "pha": pha, "truc": truc, "so_cot": min(6, 2 + idx)}
        if kieu == "parabol":
            gt["dinh"] = _che_dap_an_nhan(chon.get("dinh") or "Đỉnh", so_da) if pha >= 2 else ""
        if da_cong_bo:
            dap = _lam_sach_chu(chon.get("dap_an"), 16)
            if dap:
                gt["gia_tri"] = dap
        return gt, ("ket" if da_cong_bo else mau), ""

    if manh == "bieu_do_loi_nhuan":
        ds_cot = [
            [32, 48, 62, 54],
            [38, 64, 78, 60],
            [44, 72, 96, 74],
            [48, 76, 100, 78],
        ]
        return ds_cot[min(idx, len(ds_cot) - 1)], mau, nhan_sach

    if manh == "be_nuoc_muc_chat_long":
        muc = [0.32, 0.54, 0.74, 0.86][min(idx, 3)]
        return {"muc": muc, "nhan": "Mức %d%%" % int(round(muc * 100))}, mau, nhan_sach

    if manh == "xe_di_chuyen":
        so = chon.get("so") or []
        gt = ("Bước %d" % (idx + 1)) if not so else (so[min(idx, len(so) - 1)][0] if idx < n - 1 else "Đích")
        return gt, mau, nhan_sach

    if manh == "tui_tien_lai_suat":
        gt = ("Kỳ %d" % (idx + 1)) if idx < n - 1 else "Tối ưu"
        return gt, mau, nhan_sach

    if manh == "hop_chu_nhat_3d":
        so = [x[0] for x in (chon.get("so") or [])[:3]]
        gt = (" × ".join(so[:2]) if len(so) >= 2 else ("Biến x" if idx < n - 1 else "Kích thước"))
        if idx < n - 1:
            gt = _che_dap_an_nhan(gt, so_da)
        return gt, mau, nhan_sach

    if manh == "dong_ho_thoi_gian":
        gio_phut = [(9, 15), (10, 30), (11, 45), (12, 5)][min(idx, 3)]
        return gio_phut, mau, nhan_sach

    if manh == "hop_bi_mau":
        bi = dict(chon.get("bi") or {"do": 3, "nhan": 3, "ket": 3})
        if idx == 0:
            return bi, "nhan", nhan_sach
        if idx == n - 1:
            return bi, "ket", nhan_sach
        keys = list(bi.keys())
        if len(keys) >= 2 and idx == 1:
            bi_sub = {keys[0]: bi[keys[0]], keys[1]: max(1, bi[keys[1]] - 1)}
            return bi_sub, "la", nhan_sach
        return bi, mau, nhan_sach

    if manh == "xuc_xac_1_6":
        mat = [2, 4, 5, 6][min(idx, 3)]
        return mat, mau, nhan_sach

    if manh == "dong_xu":
        mat = ["S", "N", "S/N", "N"][min(idx, 3)]
        return mat, mau, nhan_sach

    if manh == "la_bai_the_so":
        so = [x[0] for x in (chon.get("so") or []) if len(x[0]) <= 4]
        mac = ["1", "2", "A", "OK"]
        gt = so[idx] if idx < len(so) and idx < n - 1 else mac[min(idx, 3)]
        if idx < n - 1:
            gt = _che_dap_an_nhan(gt, so_da)
        return gt, mau, nhan_sach

    if manh == "nut_cay_xac_suat":
        nhanh_ds = [
            [("p1", "la"), ("p2", "cam")],
            [("TH 1", "nhan"), ("TH 2", "ket")],
            [("P(A)", "la"), ("P(Ā)", "cam")],
            [("Đạt", "la"), ("Loại", "cu")],
        ]
        return nhanh_ds[min(idx, 3)], mau, nhan_sach

    if manh == "so_do_diem_ket_noi":
        ten = list(chon.get("doi_tuong") or ["A", "B", "C"])[:5]
        sang = ten[: min(len(ten), idx + 1)] if idx < n - 1 else ten
        return {"diem": ten, "sang": sang}, mau, nhan_sach

    # v103 Phần 2: CỘT SỐ LIỆU của đề (thay hẳn "sơ đồ 3 ô chữ gạch đầu dòng"): mỗi số đề cho là một cột cao theo giá trị,
    # bước i làm sáng cột đang xét, bước cuối thêm cột "?" -> kết quả (không lộ đáp số trước bước công bố)
    so = [(s_, v) for s_, v in (chon.get("so") or []) if s_ not in so_da][:5] or [("1", 1.0), ("2", 2.0)]
    chot = idx >= n - 1
    return {"so": [s_ for s_, _ in so], "gia": [v for _, v in so], "sang": min(idx, len(so) - 1) if not chot else -1,
            "chot": chot}, mau, nhan_sach


def _ham_cot_so_lieu_py():
    """v103 Phần 2: cột số liệu 2.5D trọn bề rộng sân khấu (thay sơ đồ 3 ô chữ). Chạy sạch trong hộp cát `tu_sinh_svg.py`."""
    return [
        "def ve_cot_so_lieu(gt, buoc_idx, mau_key, nhan_duoi):",
        "    mc = km.MAU.get(mau_key, km.MAU['nhan'])",
        "    nen = km.MAU['nen']",
        "    cu = km.MAU['cu']",
        "    chu = km.MAU['chu']",
        "    ket = km.MAU['ket']",
        "    so = list(gt.get('so') or ['1'])",
        "    gia = list(gt.get('gia') or [1.0])",
        "    chot = bool(gt.get('chot'))",
        "    sang = gt.get('sang')",
        "    cot = so + (['?'] if chot else [])",
        "    n = len(cot)",
        "    vmax = max(gia) if gia else 1.0",
        "    rong = 560.0",
        "    w = min(96.0, rong / n - 26.0)",
        "    x0 = 400.0 - (n * w + (n - 1) * 26.0) / 2.0",
        "    day = 430.0",
        "    parts = ['<line x1=\"%.1f\" y1=\"%.1f\" x2=\"%.1f\" y2=\"%.1f\" stroke=\"%s\" stroke-width=\"3\"/>' % (x0 - 24, day, x0 + n * w + (n - 1) * 26.0 + 24, day, cu)]",
        "    for k in range(n):",
        "        x = x0 + k * (w + 26.0)",
        "        la_kq = chot and k == n - 1",
        "        h = 250.0 if la_kq else 60.0 + 230.0 * (gia[k] / vmax if vmax else 0.5)",
        "        dang = (k == sang) or la_kq",
        "        col = ket if la_kq else (mc if dang else cu)",
        "        parts.append('<rect x=\"%.1f\" y=\"%.1f\" width=\"%.1f\" height=\"%.1f\" rx=\"8\" fill=\"%s\" fill-opacity=\"%s\" stroke=\"%s\" stroke-width=\"%s\"/>' % (x, day - h, w, h, col, '0.55' if dang else '0.22', col, '4' if dang else '2.4'))",
        "        parts.append('<polygon points=\"%.1f,%.1f %.1f,%.1f %.1f,%.1f %.1f,%.1f\" fill=\"%s\" fill-opacity=\"0.35\"/>' % (x, day - h, x + 12, day - h - 12, x + w + 12, day - h - 12, x + w, day - h, col))",
        "        parts.append('<text x=\"%.1f\" y=\"%.1f\" fill=\"%s\" font-size=\"26\" font-weight=\"800\" text-anchor=\"middle\">%s</text>' % (x + w / 2.0, day - h - 24, ket if dang else chu, cot[k]))",
        "    parts.append('<rect x=\"280\" y=\"452\" width=\"240\" height=\"40\" rx=\"12\" fill=\"%s\" fill-opacity=\"0.94\" stroke=\"%s\" stroke-width=\"2\"/>' % (nen, mc))",
        "    parts.append('<text x=\"400\" y=\"480\" fill=\"%s\" font-size=\"22\" font-weight=\"700\" text-anchor=\"middle\">%s</text>' % (chu, nhan_duoi))",
        "    return '<g data-manh=\"cot_so_lieu\">' + ''.join(parts) + '</g>'",
    ]


def _ham_so_do_diem_ket_noi_py():
    """v102.1 mảnh TRUNG TÍNH: các đối tượng đặt tên (A, B, C...) là nút tròn nối nhau, nút đang xét sáng dần theo bước."""
    return [
        "def ve_so_do_diem_ket_noi(gt, buoc_idx, mau_key, nhan_duoi):",
        "    mc = km.MAU.get(mau_key, km.MAU['nhan'])",
        "    nen = km.MAU['nen']",
        "    cu = km.MAU['cu']",
        "    chu = km.MAU['chu']",
        "    ten = list(gt.get('diem') or ['A', 'B', 'C'])",
        "    sang = set(gt.get('sang') or [])",
        "    n = max(1, len(ten))",
        "    parts = []",
        "    pts = []",
        "    r_vong = 150",
        "    for k in range(n):",
        "        g = math.pi * (0.5 + 2.0 * k / n)",
        "        pts.append((400 + r_vong * math.cos(g), 272 - r_vong * math.sin(g), math.cos(g), -math.sin(g)))",
        "    for k in range(n):",
        "        for q in range(k + 1, n):",
        "            ax, ay = pts[k][0], pts[k][1]",
        "            bx, by = pts[q][0], pts[q][1]",
        "            dd = max(1.0, math.hypot(bx - ax, by - ay))",
        "            ux, uy = (bx - ax) / dd, (by - ay) / dd",
        "            parts.append('<line x1=\"%.1f\" y1=\"%.1f\" x2=\"%.1f\" y2=\"%.1f\" stroke=\"%s\" stroke-width=\"2.6\" stroke-dasharray=\"7 6\"/>' % (ax + 40 * ux, ay + 40 * uy, bx - 40 * ux, by - 40 * uy, cu))",
        "    for k in range(n):",
        "        bat = ten[k] in sang",
        "        col = mc if bat else cu",
        "        cx, cy, ox, oy = pts[k]",
        "        parts.append('<circle cx=\"%.1f\" cy=\"%.1f\" r=\"%d\" fill=\"%s\" stroke=\"%s\" stroke-width=\"3\"/>' % (cx, cy, 26 if bat else 20, col if bat else nen, col))",
        "        parts.append('<text x=\"%.1f\" y=\"%.1f\" fill=\"%s\" font-size=\"28\" font-weight=\"800\" text-anchor=\"middle\">%s</text>' % (cx + 58 * ox, cy + 58 * oy + 10, chu, ten[k]))",
        "    parts.append('<rect x=\"280\" y=\"452\" width=\"240\" height=\"40\" rx=\"12\" fill=\"%s\" fill-opacity=\"0.94\" stroke=\"%s\" stroke-width=\"2\"/>' % (nen, mc))",
        "    parts.append('<text x=\"400\" y=\"480\" fill=\"%s\" font-size=\"22\" font-weight=\"700\" text-anchor=\"middle\">%s</text>' % (chu, nhan_duoi))",
        "    return '<g data-manh=\"so_do_diem_ket_noi\">' + ''.join(parts) + '</g>'",
    ]


# v103 Phần 2: PHÁ BỐ CỤC CHIA ĐÔI — bỏ người que bên trái + vạch chia dọc; MÔ HÌNH căn giữa toàn chiều rộng sân khấu (x = 400)
# và phóng thêm HE_SO_TOAN_RONG (vẫn qua kiểm thẩm mỹ hộp cát: trong khung, không đè chữ).
X_MO_HINH = 400
HE_SO_TOAN_RONG = 1.22
SCALE_MO_HINH = {
    "vuon_chu_nhat_bo_song": 1.62, "tru_trai_phang": 1.5, "do_thi_tang_truong": 1.55, "day_the_so": 1.4, "hop_the_mau": 1.2,
    "o_quy_tac_nhan": 1.2, "hop_bi_mau": 1.6, "xuc_xac_1_6": 1.6, "dong_xu": 1.6, "nut_cay_xac_suat": 1.5,
}
Y_MO_HINH = {"vuon_chu_nhat_bo_song": 272, "day_the_so": 268, "hop_the_mau": 262, "o_quy_tac_nhan": 256}


def sinh_ma_du_phong(kb):
    """Sinh mã Python thuần dùng `kho_manh_svg` cho `tu_sinh_svg.py` (không dùng API).
    Mỗi bước là 1 lớp `nhom='t2_du_phong'` chứa DUY NHẤT mô hình toàn chiều rộng (v103 Phần 2: không người que, không vạch chia)
    nên: (a) bước 0 hiện đầy đủ ngay từ cảnh 2 (`de_bai`, `t=0`), (b) số lớp luôn <= 14,
    (c) mỗi bước thay đổi rõ trạng thái mô hình (giá trị / nhãn / màu / phần tử sáng)."""
    k4 = kb.get("khung4tang") if isinstance(kb.get("khung4tang"), dict) else {}
    buoc_list = k4.get("buoc") if isinstance(k4.get("buoc"), list) else []
    n = max(3, min(14, len(buoc_list)))
    chon = chon_manh_du_phong(kb)
    manh = chon["manh"]
    vai_ds = vai_tro_cac_buoc(buoc_list, n)
    so_da = _tap_so_dap_an(kb)

    dong = ["import kho_manh_svg as km", ""]
    if manh == "cot_so_lieu":
        dong.extend(_ham_cot_so_lieu_py())
        dong.append("")
    elif manh == "so_do_diem_ket_noi":
        dong = ["import math", "import kho_manh_svg as km", ""] + _ham_so_do_diem_ket_noi_py() + [""]

    dong.extend([
        "def ve():",
        "    lop = []",
    ])

    for i in range(n):
        b = buoc_list[i] if i < len(buoc_list) and isinstance(buoc_list[i], dict) else {}
        ten_b = str(b.get("nhan") or b.get("tieu_de") or "").strip()
        kn = _cum_khi_noi(kb, buoc_list, i, n)

        kq_b = _gia_tri_mo_hinh_buoc(chon, i, n, ten_b, so_da, vai_ds[i])
        gt_mh, mau_mh, nhan_mh = kq_b[:3]
        manh_i = kq_b[3] if len(kq_b) > 3 else manh
        # v102.7: KHÔNG dùng 've' (quét trái -> phải 1,1 s) cho lớp thay cả sân khấu: lớp cũ cùng nhóm đã tắt nên khung đầu bước
        # chỉ còn dải mép trái (mảnh pill "C" cụt) — dùng mọc / nở / sáng (hiện trọn ngay từ khung đầu).
        hu = "moc" if i == 0 else ("sang" if i == n - 1 else ("no" if i % 2 == 1 else "moc"))

        if manh == "cot_so_lieu":
            dong.append(
                "    mh_%d = ve_cot_so_lieu(%r, %d, %r, %r)"
                % (i, gt_mh, i, mau_mh, nhan_mh)
            )
        elif manh == "so_do_diem_ket_noi":
            dong.append(
                "    mh_%d = ve_so_do_diem_ket_noi(%r, %d, %r, %r)"
                % (i, gt_mh, i, mau_mh, nhan_mh)
            )
        else:
            dong.append(
                "    mh_%d = km.%s(%d, %d, scale=%.2f, nhan=%r, gia_tri=%r, mau=%r)"
                % (i, manh_i, X_MO_HINH, Y_MO_HINH.get(manh_i, 262), SCALE_MO_HINH.get(manh_i, 1.45) * HE_SO_TOAN_RONG, nhan_mh, gt_mh, mau_mh)
            )
        dong.append(
            "    svg_%d = '<g data-du-phong=\"buoc_%d\">' + mh_%d + '</g>'"
            % (i, i + 1, i)
        )
        dong.append(
            '    lop.append({"buoc": %d, "svg": svg_%d, "hieu_ung": %r, "khi_noi": %r, "nhan": %r, "nhom": "t2_du_phong"})'
            % (i, i, hu, kn, "t2_b%d" % (i + 1))
        )

    dong.append("    return lop")
    return "\n".join(dong) + "\n", chon


def tao_tu_sinh_du_phong(kb, kiem_tra=True):
    """Sinh + xác nhận hộp cát `tu_sinh_svg.py` 0 lỗi. Trả dict {ok, tu_sinh, so_lop, manh, tu_cuu_t2}."""
    ma, chon = sinh_ma_du_phong(kb)
    k4 = kb.get("khung4tang") if isinstance(kb.get("khung4tang"), dict) else {}
    n = max(3, min(14, len(k4.get("buoc") or [])))
    mo_ta = "Tự cứu Tầng 2 tất định (%s, toàn chiều rộng)" % chon["manh"]
    so_lop = n
    if kiem_tra:
        import tu_sinh_svg
        ds = tu_sinh_svg.dung(ma, n, tham_my=True, can_hinh=True, can_vat=True)
        so_lop = len(ds)
    return {
        "ok": True,
        "tu_sinh": {"ma": ma, "mo_ta": mo_ta, "tu_cuu_t2": True},
        "so_lop": so_lop,
        "manh": chon["manh"],
        "mon": chon["mon"],
        "tu_cuu_t2": True,
    }


# ====================================================================================================================
# v104 — TỰ CỨU 0-API CHUẨN `sanKhauDong` (bài TT / VD mới khóa 1 tuyến SanKhauDong.tsx, KHÔNG người que, KHÔNG widget cũ).
# Bản đôi JS: SanKhau.gs tuCuuSanKhauDong_ (CÙNG regex, CÙNG tọa độ nguyên -> test so khớp test_skd_hop_nhat_gs.cjs).
# ====================================================================================================================
SKD_RE = {
    "vuon": r"mảnh vườn|khu vườn|vườn rau|vườn hoa|mảnh đất|thửa ruộng|khu đất|hàng rào|rào lưới|lưới rào|làm rào|bờ rào|chuồng|sân chơi|bãi cỏ",
    "song": r"bờ sông|ven sông|giáp sông|dọc sông|con sông|bờ kênh|bức tường|bờ tường|sát tường",
    "tru": r"hình trụ|trụ tròn|ống trụ|bồn|bể nước|bể chứa|bể bơi|thùng nước|thùng phuy|lon |lon,|lon\.|cái lon|vỏ lon|cốc|ly nước|téc nước|bình nước|bồn chứa|mực nước",
    "kim_loai": r"lon |lon,|lon\.|cái lon|vỏ lon|nhôm|sắt|tôn|kim loại|thép",
    "vom": r"cầu vòm|cổng vòm|mái vòm|cổng parabol|vòm|cầu treo|nhịp cầu|parabol|cây cầu|đồi|ngọn núi|địa hình",
    "cau_treo": r"cầu treo|dây cáp",
    "dia_hinh": r"đồi|ngọn núi|địa hình|mặt cắt",
    "di_chuyen": r"km/h|m/s|vận tốc|tốc độ|quãng đường|xuất phát|khởi hành|gặp nhau|đuổi kịp|chuyển động|ô\s*tô|xe |xe,|tàu|thuyền|ca nô|sà lan|flycam|drone|máy bay",
    "tau": r"tàu thủy|thuyền|ca nô|sà lan|xuôi dòng|ngược dòng|dòng nước|bến",
    "flycam": r"flycam|drone|máy bay không người lái",
    "luoi": r"lưới ô|ô vuông|bàn cờ|khoét|cắt góc|cắt bỏ|tấm bìa|chia thành \d+ (?:ô|hình vuông|phần bằng nhau)|lát gạch|viên gạch",
    "khoet": r"khoét|cắt góc|cắt bỏ|bỏ đi \d+ góc|4 góc|bốn góc",
    "tai_chinh": r"lãi suất|lãi kép|lãi đơn|gửi tiết kiệm|tiết kiệm|ngân hàng|lợi nhuận|doanh thu|tiền vốn|trả góp|khoản vay|tăng trưởng|dân số|tiền lương|mỗi năm tăng|mỗi tháng tăng",
    "toi_uu": r"lớn nhất|nhỏ nhất|tối đa|tối thiểu|cực đại|cực tiểu|tối ưu",
    "lai": r"lãi suất|lãi kép|lãi đơn|gửi tiết kiệm|ngân hàng|trả góp|khoản vay",
    "thang": r"tháng",
    "nho_nhat": r"nhỏ nhất|tối thiểu|ít nhất|cực tiểu|tiết kiệm nhất|rẻ nhất",
    "hop": r"hộp|túi|thùng|bình|giỏ|chiếc hộp",
    "tui": r"túi",
    "the": r"thẻ|lá bài|tấm thẻ",
}
SKD_CHU_SO = {"hai": 2, "ba": 3, "bốn": 4, "tư": 4, "năm": 5, "sáu": 6, "bảy": 7, "tám": 8, "chín": 9, "mười": 10}
SKD_MAU_DE = (("đỏ", "do"), ("xanh", "xanh"), ("vàng", "vang"), ("trắng", "trang"), ("đen", "den"))


def _skd_co(van, khoa):
    return re.search(SKD_RE[khoa], van, re.I) is not None


def _skd_so_hop(van):
    m = re.search(r"(\d+|hai|ba|bốn|năm|sáu)\s*(?:chiếc\s*|cái\s*)?(?:hộp|túi|thùng|bình|giỏ)", van, re.I)
    if not m:
        return 3
    v = m.group(1).lower()
    n = int(v) if v.isdigit() else SKD_CHU_SO.get(v, 3)
    return max(2, min(4, n))


def _skd_mau(van):
    ra = []
    low = van.lower()
    for chu, mau in SKD_MAU_DE:
        if chu in low and mau not in ra:
            ra.append(mau)
    return (ra + ["do", "xanh"])[:2] if len(ra) < 2 else ra[:2]


def _skd_canh(van):
    m = re.search(r"cạnh\s*(?:bằng\s*|là\s*|dài\s*)?(\d+(?:[.,]\d+)?)\s*(cm|dm|mm|m)(?![a-zà-ỹ²])", van, re.I)
    return ("%s %s" % (m.group(1).replace(".", ","), m.group(2))) if m else "a"


def _skd_so_o(van):
    m = re.search(r"(\d+)\s*(?:ô|hình vuông|phần bằng nhau)", van, re.I)
    n = int(m.group(1)) if m else 9
    k = int(round(math.sqrt(n))) if n in (4, 9, 16, 25) else 3
    return k


def chon_dang_skd(kb):
    """Dạng mô hình 0-API theo đề: land_fence | cylinder_tank | arch_bridge | route_motion | grid | box_item | chart_cot | chart_duong."""
    van = " ".join(str((kb or {}).get(k) or "") for k in ("de_bai", "chu_de", "can_tim", "tieu_de")) + " "
    mon = str((kb or {}).get("mon") or "").upper()
    if mon == "XAC_SUAT" or re.match(r"^VD", str((kb or {}).get("id") or "")):
        return "grid" if _skd_co(van, "luoi") else "box_item"
    if _skd_co(van, "vuon"):
        return "land_fence"
    if _skd_co(van, "tru"):
        return "cylinder_tank"
    if _skd_co(van, "luoi"):
        return "grid"
    if _skd_co(van, "di_chuyen"):
        return "route_motion"
    if _skd_co(van, "vom"):
        return "arch_bridge"
    if _skd_co(van, "tai_chinh") and (_skd_co(van, "lai") or not _skd_co(van, "toi_uu")):
        return "chart_cot"
    return "chart_duong"


def dung_san_khau_dong_du_phong(kb):
    """Đặc tả sanKhauDong tất định (0 API) khớp dạng đề; số liệu trên hình chỉ lấy từ ĐỀ (không lộ đáp số)."""
    van = " ".join(str((kb or {}).get(k) or "") for k in ("de_bai", "chu_de", "can_tim", "tieu_de")) + " "
    k4 = (kb or {}).get("khung4tang") if isinstance((kb or {}).get("khung4tang"), dict) else {}
    n = max(3, len([b for b in (k4.get("buoc") or []) if isinstance(b, dict)]))
    s3, sL = 3, n
    dang = chon_dang_skd(kb)
    pt = []
    if dang == "land_fence":
        song = "tren" if _skd_co(van, "song") else "khong"
        pt.append({"loai": "land_fence", "id": "vuon", "x": 250, "y": 130, "w": 420, "h": 220,
                   "canhRao": ["trai", "duoi", "phai"] if song == "tren" else ["tren", "trai", "duoi", "phai"], "boSong": song,
                   "hienTuBuoc": 1, "nhanManhOBuoc": [1, s3], "hieuUngVao": "draw"})
        pt.append({"loai": "dim_line", "id": "kt_y", "x": 250, "y": 350, "x2": 670, "y2": 350, "lech": 36, "nhan": "y", "hienTuBuoc": 2})
        pt.append({"loai": "dim_line", "id": "kt_x", "x": 250, "y": 130, "x2": 250, "y2": 350, "lech": 40, "nhan": "x", "hienTuBuoc": 2})
        pt.append({"loai": "label", "id": "kq", "x": 460, "y": 468, "nhan": "S = x · y", "hienTuBuoc": s3, "nhanManhOBuoc": [sL]})
    elif dang == "cylinder_tank":
        kl = _skd_co(van, "kim_loai")
        pt.append({"loai": "cylinder_tank", "id": "tru", "x": 360, "y": 70, "w": 200, "h": 310, "chatLieu": "kim_loai" if kl else "kinh",
                   "mucNuoc": 0 if kl else 0.3, "hienTuBuoc": 1, "nhanManhOBuoc": [1],
                   **({} if kl else {"doiMucNuoc": [{"buoc": 2, "muc": 0.6}, {"buoc": s3, "muc": 0.85}]}), "hieuUngVao": "pop"})
        pt.append({"loai": "dim_line", "id": "kt_h", "x": 560, "y": 70, "x2": 560, "y2": 380, "lech": -44, "nhan": "h", "hienTuBuoc": 2})
        pt.append({"loai": "dim_line", "id": "kt_r", "x": 360, "y": 70, "x2": 560, "y2": 70, "lech": -26, "nhan": "2r", "hienTuBuoc": 2})
        pt.append({"loai": "label", "id": "kq", "x": 460, "y": 462, "nhan": "V = πr²h", "hienTuBuoc": s3, "nhanManhOBuoc": [sL]})
    elif dang == "arch_bridge":
        kieu = "cau_treo" if _skd_co(van, "cau_treo") else ("dia_hinh" if _skd_co(van, "dia_hinh") else "parabol")
        pt.append({"loai": "arch_bridge", "id": "vom", "x": 200, "y": 80, "w": 520, "h": 290, "kieuVom": kieu, "trucDoiXung": True,
                   "hienTuBuoc": 1, "nhanManhOBuoc": [1, s3], "hieuUngVao": "draw"})
        pt.append({"loai": "dim_line", "id": "kt_rong", "x": 200, "y": 370, "x2": 720, "y2": 370, "lech": 40, "nhan": "Chiều rộng", "hienTuBuoc": 2})
        pt.append({"loai": "dim_line", "id": "kt_cao", "x": 760, "y": 80, "x2": 760, "y2": 370, "lech": 0, "nhan": "Chiều cao", "hienTuBuoc": 2})
        pt.append({"loai": "label", "id": "kq", "x": 460, "y": 474, "nhan": "y = ax² + c", "hienTuBuoc": s3, "nhanManhOBuoc": [sL]})
    elif dang == "route_motion":
        pt_xe = "xe" if RE_XE_CO.search(van) else ("tau" if _skd_co(van, "tau") else ("flycam" if _skd_co(van, "flycam") else "diem"))
        pt.append({"loai": "route_motion", "id": "tuyen", "diem": [130, 340, 460, 230, 790, 340], "nhanMoc": ["A", "", "B"],
                   "loaiPhuongTien": pt_xe, "doiViTri": [{"buoc": 2, "vi_tri": 0.5}, {"buoc": s3, "vi_tri": 1}],
                   "hienTuBuoc": 1, "nhanManhOBuoc": [1], "hieuUngVao": "draw"})
        pt.append({"loai": "dim_line", "id": "kt_s", "x": 130, "y": 400, "x2": 790, "y2": 400, "lech": 0, "nhan": "s", "hienTuBuoc": 2})
        pt.append({"loai": "label", "id": "kq", "x": 460, "y": 474, "nhan": "s = v · t", "hienTuBuoc": s3, "nhanManhOBuoc": [sL]})
    elif dang == "grid":
        k = _skd_so_o(van)
        khoet = _skd_co(van, "khoet")
        o_khoet = [0, k - 1, k * (k - 1), k * k - 1] if khoet else []
        g = {"loai": "grid", "id": "luoi", "x": 310, "y": 40, "w": 300, "h": 300, "hang": k, "cot": k, "o_khoet": o_khoet,
             "hienTuBuoc": 1, "nhanManhOBuoc": [1], "hieuUngVao": "draw"}
        if khoet:
            g.update({"gachBoOBuoc": [2], "danh_so": True, "danhSoTuBuoc": s3})
        else:
            g.update({"o_to": [(k * k) // 2], "danh_so": True, "danhSoTuBuoc": 2, "nhanManhOBuoc": [1, s3]})
        pt.append(g)
        pt.append({"loai": "dim_line", "id": "kt_a", "x": 310, "y": 340, "x2": 610, "y2": 340, "lech": 34, "nhan": _skd_canh(van), "hienTuBuoc": 1})
        pt.append({"loai": "label", "id": "kq", "x": 460, "y": 470, "nhan": "Phần còn lại = ?" if khoet else "Đếm ô = ?", "hienTuBuoc": s3, "nhanManhOBuoc": [sL]})
    elif dang == "box_item":
        nh = _skd_so_hop(van)
        mau = _skd_mau(van)
        ten = "Túi" if _skd_co(van, "tui") else "Hộp"
        w, gap = 170, 50
        x0 = (920 - (nh * w + (nh - 1) * gap)) // 2
        for i in range(nh):
            b = {"loai": "box_item", "id": "hop%d" % (i + 1), "x": x0 + i * (w + gap), "y": 100, "w": w, "h": 210, "trang_thai": "dong",
                 "doiTrangThai": [{"buoc": 2, "trang_thai": "mo"}], "nhan": "%s %d" % (ten, i + 1), "hienTuBuoc": 1, "nhanManhOBuoc": [1]}
            if _skd_co(van, "the"):
                b["the"] = [mau[0], mau[1]]
            else:
                b["bi"] = [mau[0], mau[0], mau[1]]
            if i == 0:
                b["nhanManhOBuoc"] = [1, s3]
            pt.append(b)
        pt.append({"loai": "label", "id": "kq", "x": 460, "y": 440, "nhan": "P(A) = ?", "hienTuBuoc": s3, "nhanManhOBuoc": [sL]})
    elif dang == "chart_cot":
        lai = _skd_co(van, "lai")
        nhan_cot = ["T%d" % (i + 1) for i in range(5)] if _skd_co(van, "thang") else ["Kỳ %d" % (i + 1) for i in range(5)]
        pt.append({"loai": "chart_25d", "id": "bd", "x": 170, "y": 70, "w": 580, "h": 320, "kieuBieuDo": "cot", "giaTri": [40, 52, 64, 80, 100],
                   "nhanCot": nhan_cot, "diemNhan": 4, "hienTuBuoc": 1, "nhanManhOBuoc": [1, s3], "hieuUngVao": "pop"})
        pt.append({"loai": "label", "id": "nhip", "x": 460, "y": 44, "nhan": "× (1 + r) mỗi kỳ" if lai else "Tăng đều mỗi kỳ", "hienTuBuoc": 2})
        pt.append({"loai": "label", "id": "kq", "x": 460, "y": 470, "nhan": "Sau n kỳ = ?", "hienTuBuoc": s3, "nhanManhOBuoc": [sL]})
    else:
        nho = _skd_co(van, "nho_nhat")
        pt.append({"loai": "chart_25d", "id": "bd", "x": 170, "y": 60, "w": 580, "h": 330, "kieuBieuDo": "duong",
                   "giaTri": [60, 36, 20, 12, 10, 16, 30, 52] if nho else [10, 34, 52, 62, 64, 58, 44, 22], "diemNhan": 4,
                   "hienTuBuoc": 1, "nhanManhOBuoc": [1, s3], "hieuUngVao": "draw"})
        pt.append({"loai": "label", "id": "nhip", "x": 460, "y": 40, "nhan": "Khảo sát hàm số", "hienTuBuoc": 2})
        pt.append({"loai": "label", "id": "kq", "x": 460, "y": 470, "nhan": "Giá trị nhỏ nhất" if nho else "Giá trị lớn nhất", "hienTuBuoc": s3, "nhanManhOBuoc": [sL]})
    return {"viewBox": [0, 0, 920, 500], "mo_ta": "Tự cứu 0-API sanKhauDong: " + dang, "tu_cuu": True, "dang": dang, "phan_tu": pt}


def _dam_bao_3_buoc(kb, k4):
    if not isinstance(k4.get("buoc"), list) or len(k4["buoc"]) < 3:
        canh = kb.get("canh") if isinstance(kb.get("canh"), list) else []
        buoc_moi = []
        cac_nhan = ["PHÂN TÍCH ĐỀ", "THIẾT LẬP", "TÍNH TOÁN", "KẾT LUẬN"]
        so_b = max(3, min(4, len(canh) or 3))
        for i in range(so_b):
            c = canh[min(i, len(canh) - 1)] if canh else {}
            loi = str((c or {}).get("loi_thoai") or "").strip()
            td = str((c or {}).get("tieu_de_canh") or cac_nhan[i]).strip()
            buoc_moi.append({
                "nhan": cac_nhan[i],
                "tieu_de": td[:40],
                "khi_noi": " ".join(loi.split()[:4]),
                "canh": min(i + 1, max(1, len(canh))),
                "the": [],
            })
        k4["buoc"] = buoc_moi


def cuu_kb_skd(kb):
    """v104: gắn sanKhauDong tự cứu 0-API vào `kb` (đủ >= 3 bước), cờ tuyen_t2 + tu_cuu_t2. Không người que, không widget cũ."""
    import san_khau_dong
    if not isinstance(kb, dict):
        return {"ok": False, "loi": "kb không hợp lệ"}
    k4 = kb.get("khung4tang")
    if not isinstance(k4, dict):
        k4 = {}
        kb["khung4tang"] = k4
    _dam_bao_3_buoc(kb, k4)
    sk = dung_san_khau_dong_du_phong(kb)
    loi = san_khau_dong.kiem_san_khau_dong(sk, san_khau_dong.so_buoc_kb(kb) or None, san_khau_dong.de_bai_kb(kb))
    if loi:
        return {"ok": False, "loi": "; ".join(loi[:4]), "manh": "skd:" + sk["dang"]}
    kb["sanKhauDong"] = sk
    kb["tuyen_t2"] = "san_khau_dong"
    kb["tu_cuu_t2"] = True
    kb.pop("tu_sinh_hong", None)
    k4.pop("canh_3d_vector", None)
    k4.pop("tu_sinh", None)
    if isinstance(k4.get("san_khau"), dict):
        k4.pop("san_khau", None)
    if kb.get("san_khau_dich") == "tu_sinh_svg":
        kb.pop("san_khau_dich", None)
    return {"ok": True, "manh": "skd:" + sk["dang"], "so_lop": len(sk["phan_tu"]), "tu_cuu_t2": True}


def cuu_kb_t2(kb):
    """Gắn sân khấu dự phòng tất định trực tiếp vào kịch bản `kb`, xóa lỗi thiếu hình / đứng im Tầng 2.
    v104: bài TT / VD khóa tuyến SanKhauDong -> tự cứu bằng đặc tả sanKhauDong (cuu_kb_skd), không còn tu_sinh người que."""
    if not isinstance(kb, dict):
        return {"ok": False, "loi": "kb không hợp lệ"}
    try:
        import san_khau_dong
        if san_khau_dong.la_bai_khoa_skd(kb):
            if san_khau_dong.co_skd_hop_le(kb):   # đặc tả Gemini đã đạt cổng -> giữ, không ghi đè
                sk = san_khau_dong.doc_san_khau_dong(kb)
                kb["tuyen_t2"] = "san_khau_dong"
                return {"ok": True, "manh": "skd:giu", "so_lop": len(sk.get("phan_tu") or []), "giu_nguyen": True}
            return cuu_kb_skd(kb)
    except Exception:   # noqa: BLE001
        pass
    k4 = kb.get("khung4tang")
    if not isinstance(k4, dict):
        k4 = {}
        kb["khung4tang"] = k4
    _dam_bao_3_buoc(kb, k4)

    kq = tao_tu_sinh_du_phong(kb, kiem_tra=True)
    kb["san_khau_dich"] = "tu_sinh_svg"
    k4.pop("canh_3d_vector", None)
    if isinstance(k4.get("san_khau"), dict) and k4["san_khau"].get("loai") != "tu_sinh_svg":
        k4.pop("san_khau", None)
    k4["tu_sinh"] = kq["tu_sinh"]
    kb["tu_cuu_t2"] = True
    kb.pop("tu_sinh_hong", None)
    return kq


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.stderr.write("Cách dùng: python scripts/du_phong_t2.py <kich_ban.json | ->\n")
        sys.exit(1)
    nguon = sys.stdin.read() if sys.argv[1] == "-" else open(sys.argv[1], encoding="utf8").read()
    kb_in = json.loads(nguon)
    kq = tao_tu_sinh_du_phong(kb_in, kiem_tra=True)
    sys.stdout.write(json.dumps(kq, ensure_ascii=False))
