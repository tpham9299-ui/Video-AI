"""Bộ dựng hình Tầng 2 dự phòng tất định (0 tốn API Gemini) cho THUC_TE & XAC_SUAT.

Vai trò (Lớp 3 — chốt cuối chống thiếu hình Tầng 2 / chống đứng im / chống đốt quota key):
  - Khi gặp `KHUNG4TANG_3D_RONG`, `t2_trong`, `hinh_dung_im` hoặc lỗi hộp cát sau tối đa 1 lần gọi AI sửa,
    module này sinh mã Python 100% thuần, dùng trực tiếp `scripts/kho_manh_svg.py` (0 gọi mạng)
    và vượt qua hộp cát `scripts/tu_sinh_svg.py` với 0 lỗi bảo mật và 0 lỗi thẩm mỹ.
  - Chọn đúng mảnh ghép mô hình theo từ khóa đề bài; nếu không khớp từ khóa nào thì dựng khung
    sơ đồ dữ kiện (`so_do_du_kien`) kết hợp nhân vật người que Story Math.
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
)
MANH_XAC_SUAT = (
    "hop_bi_mau",
    "xuc_xac_1_6",
    "dong_xu",
    "la_bai_the_so",
    "nut_cay_xac_suat",
    "o_quy_tac_nhan",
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
    if N is None:
        N = _so_sau(t, r"(\d+)\s*(?:ngày|thẻ|tấm thẻ|lá|số)")
    k = _so_sau(t, r"(\d+)\s*(?:học sinh|người|bạn|em|vị khách|lần|thẻ được|lượt)")
    if N is None or k is None:
        return None
    N, k = int(N), int(k)
    if not (2 <= k <= 6 and N >= k):
        return None
    return {"N": N, "k": k}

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
    Nếu không khớp từ khóa nào thì trả `so_do_du_kien` (khung sơ đồ dữ kiện + người que)."""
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
        elif la_de_co_bi(t_de):
            manh = "hop_bi_mau"
        elif len(doi_tuong_dat_ten(van)) >= 2 and re.search(DOI_TUONG_KET_NOI, t_de):
            manh = "so_do_diem_ket_noi"
        elif trich_quy_tac_nhan(t_de) and (RE_NGAY_SINH.search(t_de) or re.search(r"thẻ|lá bài|đánh số|phiếu", t_de)):
            # v102.3: ngày sinh / bốc thẻ có hoàn lại -> dãy ô quy tắc nhân đổi theo từng bước (không đứng im 2 icon)
            manh = "o_quy_tac_nhan"
        elif re.search(r"thẻ|lá bài|bộ bài|đánh số|phiếu", t_de):
            manh = "la_bai_the_so"
        elif re.search(r"bayes|xét nghiệm|dương tính|âm tính|có điều kiện|lần lượt|liên tiếp|độc lập|bắn|thi đấu|cây xác suất|sơ đồ cây|nhà máy|phân xưởng", t):
            manh = "nut_cay_xac_suat"
        elif re.search(r"thẻ|lá bài|bộ bài|đánh số|phiếu|rút", t):
            manh = "la_bai_the_so"
        else:
            manh = "so_do_du_kien"
        return {"manh": manh, "mon": "XAC_SUAT", "bi": _trich_bi_mau(van_day_du), "so": _trich_so_lieu(van), "cong_thuc": cong_thuc,
                "doi_tuong": doi_tuong_dat_ten(van), "qtn": trich_quy_tac_nhan(t_de), "dap_an": str(kb.get("dap_an_cuoi") or kb.get("dap_an") or "")}

    # Toán thực tế (THUC_TE): bài tiền bạc / tài chính TUYỆT ĐỐI không rơi về hop_chu_nhat_3d
    la_tai_chinh = bool(re.search(r"lãi suất|lãi kép|gửi tiết kiệm|ngân hàng|tiền gửi|trả góp|vay vốn|lạm phát|lợi nhuận|doanh thu|giá vé|giá bán|chi phí|giảm giá|tăng giá|tiền lãi|kinh doanh", t_de))
    if re.search(r"lãi suất|lãi kép|gửi tiết kiệm|ngân hàng|tiền gửi|trả góp|vay vốn|lạm phát", t_de):
        manh = "tui_tien_lai_suat"
    elif re.search(r"lợi nhuận|doanh thu|giá vé|giá bán|chi phí|giảm giá|tăng giá|kinh doanh|bán được|khách hàng|cửa hàng|quán", t_de):
        manh = "bieu_do_loi_nhuan"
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
        manh = "tui_tien_lai_suat"
    else:
        manh = "so_do_du_kien"
    khoi = "non" if RE_KHOI_NON.search(t_de) else ("tru" if RE_KHOI_TRU.search(t_de) else "hop")
    return {"manh": manh, "mon": "THUC_TE", "bi": {}, "so": _trich_so_lieu(van), "cong_thuc": cong_thuc, "de": t_de,
            "khoi": khoi, "kich_thuoc": trich_khoi_trai_phang(van), "dap_an": str(kb.get("dap_an_cuoi") or kb.get("dap_an") or "")}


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
        if khoi == "tru":
            a = ("C/2 = " + so_viet_gon(C / 2.0) + dv) if C else "C/2"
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
        gt = {"khoi": khoi, "pha": pha, "a": a, "b": b, "d": d, "bay": "Không xuyên"}
        return gt, ("ket" if da_cong_bo else mau), nhan_sach

    if manh == "vuon_chu_nhat_bo_song":
        de = str(chon.get("de") or "")
        so_vach = 2 if re.search(r"(?:2|hai) vách|chia (?:thành )?(?:3|ba) (?:ô|phần|khu)", de) else (1 if re.search(r"vách ngăn|chia (?:thành )?(?:2|hai) (?:ô|phần|khu)", de) else 0)
        bo = "tuong" if re.search(r"tường", de) else ("song" if re.search(r"sông|bờ|kênh|suối|hồ", de) else "khong")
        pha = {"de_bai": 0, "bay": 1, "phan_tich": 1, "tinh_toan": 2}.get(vai, 3)
        gt = {"x": "x", "y": "y", "vach": so_vach, "bo": bo, "pha": pha}
        if da_cong_bo:
            m = re.search(r"\d+(?:[.,]\d+)?", str(chon.get("dap_an") or ""))
            if m:
                gt["s"] = "S = " + __import__("khung4tang.moc_thoi_gian", fromlist=["x"]).lam_tron_so_hien(m.group(0).replace(".", ","))
        return gt, ("ket" if da_cong_bo else mau), nhan_sach

    if manh == "o_quy_tac_nhan":
        q = chon.get("qtn") or {"N": 6, "k": 3}
        N, k = int(q["N"]), int(q["k"])
        rong = [str(N)] * k
        giam = [str(N - j) for j in range(k)]
        ket = ""
        if vai == "de_bai":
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
        return gt, ("ket" if da_cong_bo else mau), nhan_sach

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

    # Khung sơ đồ dữ kiện (khi không khớp từ khóa mô hình nào)
    ct = chon.get("cong_thuc") or []
    so = [x[0] for x in (chon.get("so") or [])[:3]]
    dong1 = ct[0] if len(ct) >= 1 else ("Dữ kiện: " + ", ".join(so[:2]) if so else "Dữ kiện đề")
    dong2 = ct[1] if len(ct) >= 2 else ("Biến đổi bước %d" % (idx + 1))
    dong3 = "Chốt kết quả" if idx == n - 1 else ("Mục tiêu: ?")
    return [dong1[:18], dong2[:18], dong3[:18]], mau, nhan_sach


def _ham_so_do_du_kien_py():
    """Hàm vẽ khung sơ đồ dữ kiện 2.5D chạy sạch trong hộp cát `tu_sinh_svg.py` (dùng màu km.MAU)."""
    return [
        "def ve_so_do_du_kien(muc_ds, buoc_idx, mau_key, nhan_duoi):",
        "    mc = km.MAU.get(mau_key, km.MAU['nhan'])",
        "    nen = km.MAU['nen']",
        "    mat = km.MAU['mat']",
        "    cu = km.MAU['cu']",
        "    chu = km.MAU['chu']",
        "    ket = km.MAU['ket']",
        "    parts = []",
        "    parts.append('<rect x=\"424\" y=\"96\" width=\"336\" height=\"328\" rx=\"16\" fill=\"%s\" fill-opacity=\"0.86\" stroke=\"%s\" stroke-width=\"2.6\"/>' % (mat, mc))",
        "    parts.append('<line x1=\"464\" y1=\"162\" x2=\"464\" y2=\"352\" stroke=\"%s\" stroke-width=\"3\" stroke-dasharray=\"6 6\"/>' % cu)",
        "    ys = [162, 256, 350]",
        "    for k in range(3):",
        "        dang = (k == min(buoc_idx, 2))",
        "        col = ket if (k == 2 and buoc_idx >= 2) else (mc if dang else cu)",
        "        r_c = 22 if dang else 18",
        "        parts.append('<circle cx=\"464\" cy=\"%d\" r=\"%d\" fill=\"%s\" stroke=\"%s\" stroke-width=\"2.6\"/>' % (ys[k], r_c, nen, col))",
        "        parts.append('<line x1=\"486\" y1=\"%d\" x2=\"510\" y2=\"%d\" stroke=\"%s\" stroke-width=\"2.6\"/>' % (ys[k], ys[k], col))",
        "        txt = str(muc_ds[k]) if k < len(muc_ds) else ('Bước %d' % (k + 1))",
        "        parts.append('<rect x=\"512\" y=\"%d\" width=\"232\" height=\"44\" rx=\"10\" fill=\"%s\" fill-opacity=\"0.94\" stroke=\"%s\" stroke-width=\"2\"/>' % (ys[k] - 22, nen, col))",
        "        parts.append('<text x=\"628\" y=\"%d\" fill=\"%s\" font-size=\"22\" font-weight=\"700\" text-anchor=\"middle\">%s</text>' % (ys[k] + 8, chu, txt))",
        "    parts.append('<rect x=\"472\" y=\"444\" width=\"240\" height=\"40\" rx=\"12\" fill=\"%s\" fill-opacity=\"0.94\" stroke=\"%s\" stroke-width=\"2\"/>' % (nen, mc))",
        "    parts.append('<text x=\"592\" y=\"472\" fill=\"%s\" font-size=\"22\" font-weight=\"700\" text-anchor=\"middle\">%s</text>' % (chu, nhan_duoi))",
        "    return '<g data-manh=\"so_do_du_kien\">' + ''.join(parts) + '</g>'",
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
        "    r_vong = 100",
        "    for k in range(n):",
        "        g = math.pi * (0.5 + 2.0 * k / n)",
        "        pts.append((592 + r_vong * math.cos(g), 272 - r_vong * math.sin(g), math.cos(g), -math.sin(g)))",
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
        "    parts.append('<rect x=\"472\" y=\"444\" width=\"240\" height=\"40\" rx=\"12\" fill=\"%s\" fill-opacity=\"0.94\" stroke=\"%s\" stroke-width=\"2\"/>' % (nen, mc))",
        "    parts.append('<text x=\"592\" y=\"472\" fill=\"%s\" font-size=\"22\" font-weight=\"700\" text-anchor=\"middle\">%s</text>' % (chu, nhan_duoi))",
        "    return '<g data-manh=\"so_do_diem_ket_noi\">' + ''.join(parts) + '</g>'",
    ]


def sinh_ma_du_phong(kb):
    """Sinh mã Python thuần dùng `kho_manh_svg` cho `tu_sinh_svg.py` (không dùng API).
    Mỗi bước gom trọn [người que + vạch chia + mô hình/sơ đồ dữ kiện] vào 1 lớp `nhom='t2_du_phong'`
    nên: (a) bước 0 hiện đầy đủ ngay từ cảnh 2 (`de_bai`, `t=0`), (b) số lớp luôn <= 14,
    (c) mỗi bước thay đổi rõ >= 2 yếu tố trực quan (người que + mô hình/nhãn/màu)."""
    k4 = kb.get("khung4tang") if isinstance(kb.get("khung4tang"), dict) else {}
    buoc_list = k4.get("buoc") if isinstance(k4.get("buoc"), list) else []
    n = max(3, min(14, len(buoc_list)))
    chon = chon_manh_du_phong(kb)
    manh = chon["manh"]
    nv_list = _nhan_vat_theo_buoc(buoc_list, n)
    nv_nhan_ds = nhan_nhan_vat(buoc_list, n)
    vai_ds = vai_tro_cac_buoc(buoc_list, n)
    so_da = _tap_so_dap_an(kb)

    dong = ["import kho_manh_svg as km", ""]
    if manh == "so_do_du_kien":
        dong.extend(_ham_so_do_du_kien_py())
        dong.append("")
    elif manh == "so_do_diem_ket_noi":
        dong = ["import math", "import kho_manh_svg as km", ""] + _ham_so_do_diem_ket_noi_py() + [""]

    dong.extend([
        "def ve():",
        "    lop = []",
        '    vach = \'<line x1="392" y1="84" x2="392" y2="456" stroke="#3A4A60" stroke-width="2" stroke-dasharray="8 8" stroke-opacity="0.55"/>\'',
    ])

    for i in range(n):
        b = buoc_list[i] if i < len(buoc_list) and isinstance(buoc_list[i], dict) else {}
        ten_b = str(b.get("nhan") or b.get("tieu_de") or "").strip()
        kn = _cum_khi_noi(kb, buoc_list, i, n)
        nv_fn, nv_mau = nv_list[i]
        nv_nhan = nv_nhan_ds[i]

        gt_mh, mau_mh, nhan_mh = _gia_tri_mo_hinh_buoc(chon, i, n, ten_b, so_da, vai_ds[i])
        hu = "moc" if i == 0 else ("sang" if i == n - 1 else ("no" if i % 2 == 1 else "ve"))

        dong.append(
            "    nv_%d = km.%s(210, 272, scale=1.24, nhan=%r, mau=%r)"
            % (i, nv_fn, nv_nhan, nv_mau)
        )
        if manh == "so_do_du_kien":
            dong.append(
                "    mh_%d = ve_so_do_du_kien(%r, %d, %r, %r)"
                % (i, gt_mh, i, mau_mh, nhan_mh)
            )
        elif manh == "so_do_diem_ket_noi":
            dong.append(
                "    mh_%d = ve_so_do_diem_ket_noi(%r, %d, %r, %r)"
                % (i, gt_mh, i, mau_mh, nhan_mh)
            )
        else:
            dong.append(
                "    mh_%d = km.%s(585, 272, scale=1.26, nhan=%r, gia_tri=%r, mau=%r)"
                % (i, manh, nhan_mh, gt_mh, mau_mh)
            )
        dong.append(
            "    svg_%d = '<g data-du-phong=\"buoc_%d\">' + vach + nv_%d + mh_%d + '</g>'"
            % (i, i + 1, i, i)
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
    mo_ta = "Tự cứu Tầng 2 tất định (%s + người que Story Math)" % chon["manh"]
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


def cuu_kb_t2(kb):
    """Gắn sân khấu dự phòng tất định trực tiếp vào kịch bản `kb`, xóa lỗi thiếu hình / đứng im Tầng 2."""
    if not isinstance(kb, dict):
        return {"ok": False, "loi": "kb không hợp lệ"}
    k4 = kb.get("khung4tang")
    if not isinstance(k4, dict):
        k4 = {}
        kb["khung4tang"] = k4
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
