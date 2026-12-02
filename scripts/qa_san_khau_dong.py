"""v104 — QA trực quan Sân khấu động Tactile 2.5D (phong cách DUY NHẤT của THUC_TE & XAC_SUAT) trên 4 bài.

Dữ liệu QA (KHÔNG nằm trong logic sản xuất) ghi vào mau/qa_sankhaudong/*.json, chạy chuanbi.py --gia-lap ra props,
rồi chụp 8 ảnh PNG (scale 1) vào out/qa_sankhaudong/ bằng scripts/qa_chup_khung.mjs:
  Bài 1 (XS 3 hộp mở 2):  xs_b1_mo_2_hop.png | xs_b3_bien_co_doi.png | xs_outro.png
  Bài 2 (TT khoét góc):   tt_b1_khoet_4_goc.png | tt_b2_danh_so.png | tt_b3_khoet_20_goc.png
  Bài 3 (TT rào vườn ven sông, land_fence + dim_line + chart_25d):   tt_rao_vuon_song.png
  Bài 4 (TT bể trụ chứa nước, cylinder_tank + dim_line + mực nước):  tt_be_tru_muc_nuoc.png
Chạy: python -X utf8 scripts/qa_san_khau_dong.py [--khong-chup]
"""
import copy
import json
import os
import subprocess
import sys

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THU_MUC_MAU = os.path.join(GOC, "mau", "qa_sankhaudong")
THU_MUC_RA = os.path.join(GOC, "out", "qa_sankhaudong")
FPS = 30


def _canh(so, loai, loi, man=None):
    return {"so": so, "loai": loai, "loi_thoai": loi, "noi_dung_man_hinh": man or []}


# ------------------------------------------------------------------ Bài 1: 3 hộp, mở 2 hộp, biến cố đối (Đ, Đ)
def _cap(id_, x, trai, phai, nhan, **kw):
    """1 cặp thẻ: khung + 2 thẻ màu + nhãn dưới (dữ liệu QA)."""
    return [
        dict({"loai": "rect", "id": id_, "x": x, "y": 150, "w": 170, "h": 150, "mau": "xam", "hienTuBuoc": 3}, **kw),
        {"loai": "rect", "id": id_ + "_t", "x": x + 22, "y": 172, "w": 56, "h": 106, "mau": trai, "hienTuBuoc": 3, "hieuUngVao": "pop"},
        {"loai": "rect", "id": id_ + "_p", "x": x + 92, "y": 172, "w": 56, "h": 106, "mau": phai, "hienTuBuoc": 3, "hieuUngVao": "pop"},
        {"loai": "label", "id": id_ + "_n", "x": x + 85, "y": 345, "nhan": nhan, "hienTuBuoc": 3},
    ]


def kb_xs():
    kb = json.load(open(os.path.join(GOC, "mau", "v102_6", "xs_thu_lai.json"), encoding="utf8"))
    kb.update({
        "id": "VD-QA-SKD-3HOP", "tieu_de": "3 hộp, mở 2 hộp", "chu_de": "Biến cố đối", "chu_de_ngan": "BIẾN CỐ ĐỐI",
        "cau_hook": "MỞ 2 TRONG 3 HỘP, XÁC SUẤT CÓ ÍT NHẤT MỘT THẺ XANH LÀ BAO NHIÊU?",
        "de_bai": "Có 3 hộp, mỗi hộp chứa 1 thẻ xanh và 1 thẻ đỏ. Chọn ngẫu nhiên 2 hộp rồi rút từ mỗi hộp 1 thẻ. "
                  "Tính xác suất để có ít nhất 1 thẻ xanh.",
        "dap_an_cuoi": "3/4",
        "tom_tat_3_buoc": [
            {"chien_thuat": "Mở 2 hộp, mỗi hộp rút 1 thẻ", "cong_thuc": "n(\\Omega) = 2 \\cdot 2 = 4"},
            {"chien_thuat": "Tính xác suất biến cố đối hai thẻ đều đỏ", "cong_thuc": "P(\\bar{A}) = \\dfrac{1}{4}"},
            {"chien_thuat": "Lấy 1 trừ xác suất biến cố đối", "cong_thuc": "P(A) = \\dfrac{3}{4}"},
        ],
    })
    kb["canh"] = [
        _canh(1, "de_bai", "Có 3 hộp, mỗi hộp 1 thẻ xanh 1 thẻ đỏ. Mở 2 hộp, khả năng có thẻ xanh là bao nhiêu?"),
        _canh(2, "phan_tich", "Ta mở 2 hộp, mỗi hộp rút 1 thẻ, nên có 2 nhân 2 bằng 4 kết quả.", ["n(\\Omega) = 4"]),
        _canh(3, "tinh_toan", "Biến cố đối là cả 2 thẻ đều đỏ, chỉ có 1 trường hợp trong 4.", ["P(\\bar{A}) = 1/4"]),
        _canh(4, "dap_an", "Vậy xác suất có ít nhất 1 thẻ xanh bằng 1 trừ 1 phần 4, tức 3 phần 4.", ["P(A) = 3/4"]),
        _canh(5, "thu_lai", "Thử lại: 3 cặp có thẻ xanh trên 4 cặp, đúng 3 phần 4.", ["3/4"]),
        _canh(6, "ket_luan", "Nhớ mẹo biến cố đối khi gặp chữ ít nhất nhé!"),
    ]
    kb["khung4tang"] = {
        "de_ghim": [{"id": "n", "nhan": "3 \\text{ hộp, mở 2}"}, {"id": "p", "nhan": "P(A) = ?"}],
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "3 hộp, mở 2 hộp", "the": [{"loai": "chu", "noi_dung": "Mỗi hộp: 1 xanh, 1 đỏ"}]},
            {"canh": 2, "khi_noi": "Ta mở 2 hộp", "nhan": "Phân tích", "tieu_de": "Mở 2 hộp, rút mỗi hộp 1 thẻ",
             "the": [{"loai": "cong_thuc", "dong": ["n(\\Omega) = 2 \\cdot 2 = 4"]}]},
            {"canh": 3, "khi_noi": "Biến cố đối", "nhan": "Tính toán", "tieu_de": "Biến cố đối: 2 thẻ đỏ",
             "the": [{"loai": "cong_thuc", "dong": ["P(\\bar{A}) = \\dfrac{1}{4}"]}]},
            # bước Đáp án KHÔNG có thẻ (tái hiện lỗi T3 trống giữa màn hình)
            {"canh": 4, "khi_noi": "Vậy xác suất", "nhan": "Đáp án", "tieu_de": "Xác suất cần tìm", "the": []},
            {"canh": 5, "khi_noi": "Thử lại", "nhan": "Thử lại", "tieu_de": "Đếm lại 3 cặp có xanh",
             "the": [{"loai": "cong_thuc", "dong": ["P(A) = \\dfrac{3}{4}"]}]},
        ],
    }
    phan_tu = []
    for k, (x, id_) in enumerate(((110, "h1"), (380, "h2"), (650, "h3"))):
        p = {"loai": "box_item", "id": id_, "x": x, "y": 110, "w": 170, "h": 210, "trang_thai": "dong",
             "the": ["xanh_la", "do"], "nhan": "Hộp %d" % (k + 1), "hienTuBuoc": 1, "anTuBuoc": 3}
        if k < 2:
            p["doiTrangThai"] = [{"buoc": 2, "trang_thai": "mo"}]
            p["nhanManhOBuoc"] = [2]
        else:
            p["gachBoOBuoc"] = [2]
        phan_tu.append(p)
    phan_tu += _cap("xx", 40, "xanh_la", "xanh_la", "(X, X)", gachBoOBuoc=[], nhanManhOBuoc=[4])
    phan_tu += _cap("xd", 255, "xanh_la", "do", "(X, Đ)", nhanManhOBuoc=[4])
    phan_tu += _cap("dx", 470, "do", "xanh_la", "(Đ, X)", nhanManhOBuoc=[4])
    phan_tu += _cap("dd", 685, "do", "do", "(Đ, Đ)", nhanManhOBuoc=[3], gachBoOBuoc=[4])
    phan_tu.append({"loai": "label", "id": "doi", "x": 770, "y": 120, "nhan": "Biến cố đối", "mau": "do", "hienTuBuoc": 3, "anTuBuoc": 4})
    phan_tu.append({"loai": "label", "id": "kq", "x": 460, "y": 440, "nhan": "P = 1 − 1/4 = 3/4", "hienTuBuoc": 4, "nhanManhOBuoc": [4, 5]})
    kb["sanKhauDong"] = {"viewBox": [0, 0, 920, 500], "mo_ta": "3 hộp, mở 2 hộp; lưới 4 cặp thẻ, biến cố đối (Đ, Đ)", "phan_tu": phan_tu}
    return kb


# ------------------------------------------------------------------ Bài 2: hình vuông 10 dm khoét góc 2 bước
def kb_tt():
    kb = json.load(open(os.path.join(GOC, "mau", "v102_6", "rao_vuon_bo_song.json"), encoding="utf8"))
    kb.pop("cta", None)
    kb.update({
        "id": "TT-QA-SKD-KHOET", "tieu_de": "Khoét góc hình vuông 2 lần", "chu_de": "Diện tích còn lại", "chu_de_ngan": "DIỆN TÍCH CÒN LẠI",
        "cau_hook": "KHOÉT GÓC HAI LẦN, TẤM BÌA 10 DM CÒN LẠI BAO NHIÊU?",
        "de_bai": "Một tấm bìa hình vuông cạnh 10 dm được chia thành 9 hình vuông bằng nhau rồi khoét bỏ 4 hình vuông ở góc. "
                  "Mỗi hình vuông còn lại tiếp tục chia 9 phần và khoét 4 góc. Tính diện tích phần bìa còn lại.",
        "dap_an_cuoi": "2500/81",
        "tom_tat_3_buoc": [
            {"chien_thuat": "Khoét 4 góc giữ lại 5/9 diện tích", "cong_thuc": "S_1 = \\dfrac{5}{9} S_0"},
            {"chien_thuat": "Lặp lại trên 5 hình vuông nhỏ", "cong_thuc": "S_2 = \\left(\\dfrac{5}{9}\\right)^2 S_0"},
            {"chien_thuat": "Thay diện tích ban đầu 100 dm²", "cong_thuc": "S_2 = \\dfrac{2500}{81}"},
        ],
    })
    kb["canh"] = [
        _canh(1, "de_bai", "Tấm bìa vuông cạnh 10 đề-xi-mét, khoét góc 2 lần thì còn lại bao nhiêu?"),
        _canh(2, "phan_tich", "Chia tấm bìa thành 9 ô và khoét bỏ 4 ô ở góc.", ["S_0 = 100"]),
        _canh(3, "phan_tich", "Còn lại 5 ô, đánh số từ 1 đến 5, tức 5 phần 9 diện tích.", ["S_1 = 5/9 S_0"]),
        _canh(4, "tinh_toan", "Mỗi ô còn lại lại chia 9 phần nhỏ hơn.", []),
        _canh(5, "tinh_toan", "Khoét tiếp 20 góc tí hon, diện tích nhân thêm 5 phần 9.", ["S_2 = (5/9)^2 S_0"]),
        _canh(6, "dap_an", "Vậy diện tích còn lại là 2500 phần 81 đề-xi-mét vuông.", ["2500/81"]),
    ]
    kb["khung4tang"] = {
        "de_ghim": [{"id": "a", "nhan": "a = 10\\text{ dm}"}, {"id": "s", "nhan": "S_2 = ?"}],
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "Hình vuông cạnh 10 dm", "the": [{"loai": "chu", "noi_dung": "Chia 9 ô, khoét góc 2 lần"}]},
            {"canh": 2, "khi_noi": "khoét bỏ 4 ô", "nhan": "Phân tích", "tieu_de": "Khoét 4 góc",
             "the": [{"loai": "cong_thuc", "dong": ["S_0 = 10^2 = 100\\text{ dm}^2"]}]},
            {"canh": 3, "khi_noi": "Còn lại 5 ô", "nhan": "Phân tích", "tieu_de": "Còn 5 hình vuông",
             "the": [{"loai": "cong_thuc", "dong": ["S_1 = \\dfrac{5}{9} S_0"]}]},
            {"canh": 4, "khi_noi": "lại chia 9", "nhan": "Tính toán", "tieu_de": "Chia nhỏ 5 hình vuông",
             "the": [{"loai": "chu", "noi_dung": "Mỗi ô chia tiếp 9 phần"}]},
            {"canh": 5, "khi_noi": "20 góc", "nhan": "Tính toán", "tieu_de": "Khoét tiếp 20 góc",
             "the": [{"loai": "cong_thuc", "dong": ["S_2 = \\left(\\dfrac{5}{9}\\right)^2 S_0"]}]},
            {"canh": 6, "khi_noi": "Vậy diện tích", "nhan": "Đáp án", "tieu_de": "Diện tích còn lại",
             "the": [{"loai": "cong_thuc", "dong": ["S_2 = \\dfrac{2500}{81} \\approx 30{,}86\\text{ dm}^2"], "chot": True}]},
        ],
    }
    x0, y0, c = 310, 40, 100
    phan_tu = [
        {"loai": "grid", "id": "luoi", "x": x0, "y": y0, "w": 3 * c, "h": 3 * c, "hang": 3, "cot": 3, "o_khoet": [0, 2, 6, 8],
         "danh_so": True, "danhSoTuBuoc": 3, "hienTuBuoc": 1, "gachBoOBuoc": [2], "nhanManhOBuoc": [3], "anTuBuoc": 4, "hieuUngVao": "draw"},
        {"loai": "dim_line", "id": "canh", "x": x0, "y": 348, "x2": x0 + 3 * c, "y2": 348, "lech": 26, "nhan": "10 dm", "hienTuBuoc": 1},
        {"loai": "arrow", "id": "mui", "x": 830, "y": 170, "x2": 650, "y2": 80, "nhan": "khoét 4 góc", "mau": "do", "hienTuBuoc": 2, "anTuBuoc": 3},
        {"loai": "label", "id": "s1", "x": 460, "y": 440, "nhan": "Còn 5/9 diện tích", "hienTuBuoc": 3, "anTuBuoc": 4, "nhanManhOBuoc": [3]},
        {"loai": "label", "id": "s2", "x": 460, "y": 440, "nhan": "Còn (5/9)² diện tích", "hienTuBuoc": 5, "nhanManhOBuoc": [5, 6]},
    ]
    for k, o in enumerate((1, 3, 4, 5, 7)):
        i, j = divmod(o, 3)
        phan_tu.append({"loai": "grid", "id": "nho%d" % (k + 1), "x": x0 + j * c + 4, "y": y0 + i * c + 4, "w": c - 8, "h": c - 8,
                        "hang": 3, "cot": 3, "o_khoet": [0, 2, 6, 8], "hienTuBuoc": 4, "gachBoOBuoc": [5], "hieuUngVao": "pop"})
    kb["sanKhauDong"] = {"viewBox": [0, 0, 920, 500], "mo_ta": "Hình vuông 10 dm chia 3×3, khoét 4 góc, rồi khoét tiếp 20 góc tí hon",
                         "phan_tu": phan_tu}
    return kb


# ------------------------------------------------------------------ Bài 3: rào vườn chữ nhật ven sông (land_fence + dim_line + chart_25d)
def _kb_thuc_te_goc():
    kb = json.load(open(os.path.join(GOC, "mau", "v102_6", "rao_vuon_bo_song.json"), encoding="utf8"))
    kb.pop("cta", None)
    kb["khung4tang"].pop("canh_3d_vector", None)
    kb["tuyen_t2"] = "san_khau_dong"   # bài mới: khóa 1 tuyến SanKhauDong
    return kb


def kb_rao():
    kb = _kb_thuc_te_goc()
    kb.update({
        "id": "TT-QA-SKD-RAO", "tieu_de": "Rào vườn ven sông", "chu_de": "Diện tích lớn nhất", "chu_de_ngan": "DIỆN TÍCH LỚN NHẤT",
        "cau_hook": "60 M LƯỚI RÀO VƯỜN VEN SÔNG, DIỆN TÍCH LỚN NHẤT LÀ BAO NHIÊU?",
        "de_bai": "Bác Ba có 60 m lưới để rào một mảnh vườn hình chữ nhật ven sông, cạnh giáp bờ sông không rào. "
                  "Tìm diện tích lớn nhất của mảnh vườn.",
        "dap_an_cuoi": "450",
        "tom_tat_3_buoc": [
            {"chien_thuat": "Gọi x là cạnh vuông góc bờ", "cong_thuc": "y = 60 - 2x"},
            {"chien_thuat": "Lập hàm diện tích", "cong_thuc": "S = x(60 - 2x)"},
            {"chien_thuat": "Đỉnh parabol tại x = 15", "cong_thuc": "S_{max} = 450"},
        ],
    })
    kb["canh"] = [
        _canh(1, "de_bai", "Bác Ba có 60 mét lưới rào vườn ven sông, cạnh giáp sông không rào. Diện tích lớn nhất là bao nhiêu?"),
        _canh(2, "phan_tich", "Gọi x là cạnh vuông góc bờ sông, cạnh song song bờ dài 60 trừ 2x.", ["y = 60 - 2x"]),
        _canh(3, "tinh_toan", "Diện tích S bằng x nhân 60 trừ 2x, là một parabol úp xuống.", ["S = x(60 - 2x)"]),
        _canh(4, "dap_an", "Đỉnh parabol tại x bằng 15, nên diện tích lớn nhất bằng 450 mét vuông.", ["S_{max} = 450"]),
        _canh(5, "ket_luan", "Nhớ mẹo: cạnh song song bờ gấp đôi cạnh vuông góc nhé!"),
    ]
    kb["khung4tang"] = {
        "de_ghim": [{"id": "l", "nhan": "60 \\text{ m lưới}"}, {"id": "s", "nhan": "S_{max} = ?"}],
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "Rào 3 cạnh, bỏ bờ sông", "the": [{"loai": "chu", "noi_dung": "Tổng lưới 60 m"}]},
            {"canh": 2, "khi_noi": "Gọi x là cạnh", "nhan": "Đặt ẩn", "tieu_de": "Cạnh song song bờ", "the": [{"loai": "cong_thuc", "dong": ["y = 60 - 2x"]}]},
            {"canh": 3, "khi_noi": "Diện tích S bằng", "nhan": "Lập hàm", "tieu_de": "Hàm diện tích", "the": [{"loai": "cong_thuc", "dong": ["S = x(60 - 2x)"]}]},
            {"canh": 4, "khi_noi": "Đỉnh parabol", "nhan": "Đáp án", "tieu_de": "Diện tích lớn nhất",
             "the": [{"loai": "cong_thuc", "dong": ["S_{max} = 15 \\cdot 30 = 450\\text{ m}^2"], "chot": True}]},
        ],
    }
    phan_tu = [
        {"loai": "land_fence", "id": "vuon", "x": 150, "y": 130, "w": 380, "h": 200, "canhRao": ["trai", "duoi", "phai"], "boSong": "tren",
         "hienTuBuoc": 1, "nhanManhOBuoc": [1, 4], "hieuUngVao": "draw"},
        {"loai": "label", "id": "song", "x": 340, "y": 52, "nhan": "Bờ sông: không rào", "mau": "cyan", "hienTuBuoc": 1},
        {"loai": "dim_line", "id": "kt_x", "x": 150, "y": 130, "x2": 150, "y2": 330, "lech": 44, "nhan": "x", "hienTuBuoc": 2, "nhanManhOBuoc": [2]},
        {"loai": "dim_line", "id": "kt_y", "x": 150, "y": 330, "x2": 530, "y2": 330, "lech": 40, "nhan": "60 − 2x", "hienTuBuoc": 2},
        {"loai": "chart_25d", "id": "ham_s", "x": 600, "y": 120, "w": 290, "h": 230, "kieuBieuDo": "duong", "giaTri": [0, 250, 400, 450, 400, 250, 0],
         "diemNhan": 3, "donVi": "m²", "nhan": "S(x)", "hienTuBuoc": 3, "nhanManhOBuoc": [4], "hieuUngVao": "draw"},
        {"loai": "label", "id": "kq", "x": 460, "y": 470, "nhan": "x = 15 → S = 450 m²", "hienTuBuoc": 4, "nhanManhOBuoc": [4]},
    ]
    kb["sanKhauDong"] = {"viewBox": [0, 0, 920, 500], "mo_ta": "Vườn chữ nhật ven sông rào 3 cạnh, thước đo x / 60 − 2x, đồ thị S(x)", "phan_tu": phan_tu}
    return kb


# ------------------------------------------------------------------ Bài 4: bể trụ chứa nước (cylinder_tank + dim_line + mực nước dâng)
def kb_be():
    kb = _kb_thuc_te_goc()
    kb.update({
        "id": "TT-QA-SKD-BE", "tieu_de": "Bể trụ bơm thêm nước", "chu_de": "Thể tích khối trụ", "chu_de_ngan": "THỂ TÍCH KHỐI TRỤ",
        "cau_hook": "BƠM THÊM 1,57 M³ NƯỚC, MỰC NƯỚC TRONG BỂ TRỤ CAO BAO NHIÊU?",
        "de_bai": "Một bể nước hình trụ bán kính đáy 1 m, cao 2 m, đang chứa nước cao 0,5 m. Bơm thêm 1,57 m³ nước. "
                  "Hỏi mực nước trong bể cao bao nhiêu mét?",
        "dap_an_cuoi": "1",
        "tom_tat_3_buoc": [
            {"chien_thuat": "Thể tích theo chiều cao", "cong_thuc": "V = \\pi r^2 h"},
            {"chien_thuat": "Phần nước bơm thêm", "cong_thuc": "\\Delta h = \\dfrac{1{,}57}{\\pi} \\approx 0{,}5"},
            {"chien_thuat": "Cộng mực nước cũ", "cong_thuc": "h = 0{,}5 + 0{,}5 = 1"},
        ],
    })
    kb["canh"] = [
        _canh(1, "de_bai", "Bể trụ bán kính 1 mét, cao 2 mét, đang có nước cao 0,5 mét. Bơm thêm 1,57 mét khối thì nước cao bao nhiêu?"),
        _canh(2, "phan_tich", "Thể tích nước bằng pi r bình phương h, với r bằng 1 mét.", ["V = \\pi r^2 h"]),
        _canh(3, "tinh_toan", "Bơm thêm 1,57 mét khối, mực nước dâng thêm 1,57 chia pi, khoảng 0,5 mét.", ["\\Delta h \\approx 0{,}5"]),
        _canh(4, "dap_an", "Vậy mực nước trong bể cao 1 mét.", ["h = 1"]),
        _canh(5, "ket_luan", "Thể tích tỉ lệ thuận với chiều cao cột nước nhé!"),
    ]
    kb["khung4tang"] = {
        "de_ghim": [{"id": "r", "nhan": "r = 1\\text{ m}"}, {"id": "h", "nhan": "h = ?"}],
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "Bể trụ đang có nước", "the": [{"loai": "chu", "noi_dung": "Nước cao 0,5 m"}]},
            {"canh": 2, "khi_noi": "Thể tích nước", "nhan": "Phân tích", "tieu_de": "Thể tích khối trụ", "the": [{"loai": "cong_thuc", "dong": ["V = \\pi r^2 h"]}]},
            {"canh": 3, "khi_noi": "Bơm thêm", "nhan": "Tính toán", "tieu_de": "Mực nước dâng thêm",
             "the": [{"loai": "cong_thuc", "dong": ["\\Delta h = \\dfrac{1{,}57}{\\pi \\cdot 1^2} \\approx 0{,}5\\text{ m}"]}]},
            {"canh": 4, "khi_noi": "Vậy mực nước", "nhan": "Đáp án", "tieu_de": "Mực nước mới",
             "the": [{"loai": "cong_thuc", "dong": ["h = 0{,}5 + 0{,}5 = 1\\text{ m}"], "chot": True}]},
        ],
    }
    phan_tu = [
        {"loai": "cylinder_tank", "id": "be", "x": 320, "y": 60, "w": 240, "h": 340, "chatLieu": "kinh", "mucNuoc": 0.25,
         "doiMucNuoc": [{"buoc": 3, "muc": 0.5}], "hienTuBuoc": 1, "nhanManhOBuoc": [1, 4], "hieuUngVao": "pop"},
        {"loai": "dim_line", "id": "kt_cao", "x": 560, "y": 60, "x2": 560, "y2": 400, "lech": -46, "nhan": "2 m", "hienTuBuoc": 2},
        {"loai": "dim_line", "id": "kt_r", "x": 440, "y": 60, "x2": 560, "y2": 60, "lech": -26, "nhan": "r = 1 m", "hienTuBuoc": 2},
        {"loai": "dim_line", "id": "kt_nuoc", "x": 320, "y": 362, "x2": 320, "y2": 230, "lech": -44, "nhan": "h = ?", "hienTuBuoc": 3, "nhanManhOBuoc": [4]},
        {"loai": "arrow", "id": "bom", "x": 820, "y": 110, "x2": 600, "y2": 190, "nhan": "+1,57 m³", "mau": "cyan", "hienTuBuoc": 3, "anTuBuoc": 4, "hieuUngVao": "draw"},
        {"loai": "label", "id": "kq", "x": 440, "y": 470, "nhan": "Mực nước cao 1 m", "hienTuBuoc": 4, "nhanManhOBuoc": [4]},
    ]
    kb["sanKhauDong"] = {"viewBox": [0, 0, 920, 500], "mo_ta": "Bể trụ kính, mực nước dâng từ 0,5 m lên 1 m khi bơm thêm", "phan_tu": phan_tu}
    return kb


def chay_chuanbi(ten, kb):
    os.makedirs(THU_MUC_MAU, exist_ok=True)
    tep = os.path.join(THU_MUC_MAU, ten + ".json")
    with open(tep, "w", encoding="utf8") as f:
        json.dump(kb, f, ensure_ascii=False, indent=1)
    ra = os.path.join(THU_MUC_RA, ten, "props.json")
    os.makedirs(os.path.dirname(ra), exist_ok=True)
    kq = subprocess.run([sys.executable, "-X", "utf8", os.path.join(GOC, "scripts", "chuanbi.py"), tep, "--gia-lap", "--props-ra", ra],
                        cwd=GOC, capture_output=True, text=True, encoding="utf8", errors="replace", timeout=600)
    if kq.returncode != 0:
        sys.stderr.write(kq.stdout[-2000:] + kq.stderr[-2000:])
        raise SystemExit("chuanbi.py lỗi với " + ten)
    for d in kq.stdout.splitlines():
        if "sanKhauDong" in d or "v103" in d:
            print("  " + d)
    return json.load(open(ra, encoding="utf8")), ra


def khung_giua_buoc(props, s, lech=0.75):
    """Khung hình ở trạng thái ĐÃ ỔN ĐỊNH của bước s (1-based theo đặc tả): cuối khoảng bước, trước bước sau."""
    dac = props["khung4tang"]["tuSinh"]["dacTa"]
    moc = dac["moc"]
    t0 = moc[s - 1]
    t1 = moc[s] if s < len(moc) else props["khung4tang"]["tongFrame"] / FPS
    return int(round(min(t0 + 1.6, t1 - lech) * FPS)) if t1 - t0 > 2 * lech else int(round((t0 + t1) / 2 * FPS))


def khung_outro(props):
    o = props.get("outro") or {}
    tong = sum(c["soFrame"] for c in props["canh"]) if props.get("canh") else props["khung4tang"]["tongFrame"]
    bd = props["khung4tang"]["tongFrame"]
    return bd + int(min(o.get("soFrame", 180) - 10, 3.6 * FPS)), tong


def main():
    chup = "--khong-chup" not in sys.argv
    os.makedirs(THU_MUC_RA, exist_ok=True)
    print("1. Bài 1 — XS 3 hộp mở 2")
    p_xs, ra_xs = chay_chuanbi("xs_3_hop_mo_2", kb_xs())
    print("2. Bài 2 — TT khoét góc 2 bước")
    p_tt, ra_tt = chay_chuanbi("tt_khoet_goc_2_buoc", kb_tt())
    print("3. Bài 3 — TT rào vườn ven sông")
    p_rao, ra_rao = chay_chuanbi("tt_rao_vuon_song", kb_rao())
    print("4. Bài 4 — TT bể trụ chứa nước")
    p_be, ra_be = chay_chuanbi("tt_be_tru_muc_nuoc", kb_be())
    for ten, p in (("xs", p_xs), ("tt", p_tt), ("rao", p_rao), ("be", p_be)):
        ts = p["khung4tang"].get("tuSinh") or {}
        assert ts.get("dacTa", {}).get("phan_tu"), ten + ": props thiếu tuSinh.dacTa (sanKhauDong không đạt cổng?)"
        print("  %s: moc bước %s | outro %s" % (ten, ts["dacTa"]["moc"], (p.get("outro") or {}).get("loai")))
    viec = [
        {"props": ra_xs, "frame": khung_giua_buoc(p_xs, 2), "ra": os.path.join(THU_MUC_RA, "xs_b1_mo_2_hop.png")},
        {"props": ra_xs, "frame": khung_giua_buoc(p_xs, 3), "ra": os.path.join(THU_MUC_RA, "xs_b3_bien_co_doi.png")},
        {"props": ra_xs, "frame": khung_outro(p_xs)[0], "ra": os.path.join(THU_MUC_RA, "xs_outro.png")},
        {"props": ra_tt, "frame": khung_giua_buoc(p_tt, 2), "ra": os.path.join(THU_MUC_RA, "tt_b1_khoet_4_goc.png")},
        {"props": ra_tt, "frame": khung_giua_buoc(p_tt, 3), "ra": os.path.join(THU_MUC_RA, "tt_b2_danh_so.png")},
        {"props": ra_tt, "frame": khung_giua_buoc(p_tt, 5), "ra": os.path.join(THU_MUC_RA, "tt_b3_khoet_20_goc.png")},
        {"props": ra_rao, "frame": khung_giua_buoc(p_rao, 4), "ra": os.path.join(THU_MUC_RA, "tt_rao_vuon_song.png")},
        {"props": ra_be, "frame": khung_giua_buoc(p_be, 3, lech=0.5), "ra": os.path.join(THU_MUC_RA, "tt_be_tru_muc_nuoc.png")},
        # khung phụ: bước Đáp án của bài 1 (T3 không được trống)
        {"props": ra_xs, "frame": khung_giua_buoc(p_xs, 4), "ra": os.path.join(THU_MUC_RA, "phu", "xs_b4_dap_an_t3.png")},
    ]
    tep_viec = os.path.join(THU_MUC_RA, "viec.json")
    json.dump(viec, open(tep_viec, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    for v in viec:
        print("  khung %5d -> %s" % (v["frame"], os.path.relpath(v["ra"], GOC)))
    if chup:
        subprocess.run(["node", os.path.join(GOC, "scripts", "qa_chup_khung.mjs"), tep_viec], cwd=GOC, check=True, shell=os.name == "nt")


if __name__ == "__main__":
    main()
