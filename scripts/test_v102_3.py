#!/usr/bin/env python3
"""v102.3 — kiểm thử 6 lỗi chất lượng (hình trụ trải phẳng, ngày sinh 365, video -10P, HP MK = R).

  1. T2 không rơi về ô tô khi đề không có xe; hình trụ/nón/hộp -> tru_trai_phang; ngày sinh/bốc thẻ -> o_quy_tac_nhan;
     người que theo đúng vai trò bước (không kẹt "Cẩn thận bẫy!"), chỉ có nhãn "Thử lại" khi có bước Thử lại.
  2. Chuẩn hóa mã thô KaTeX (n(Omega), n(đối), *, căn bậc hai (...), phân số lớn), ô ghim đúng biến.
  3. TTS đọc gọn phân số khổng lồ "xấp xỉ 2,71 phần trăm", không lặp số, thống nhất "Py-ta-go", cắt Intro trọn cụm.
  4. Không lộ đáp án trước bước Tính toán; thẻ Tính toán có "thay số = kết quả".
  5. Tiêu đề Intro không lặp chuỗi; HP_DUNG_LOI "MK = R" -> quy đổi bán kính đường tròn đã dựng.
Chạy: python -X utf8 scripts/test_v102_3.py
"""
import copy
import json
import os
import sys

GOC = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, GOC)

import du_phong_t2  # noqa: E402
import kho_manh_svg as km  # noqa: E402
import tu_dien_doc_toan as tdt  # noqa: E402
from khung4tang import kiem_tra as kt  # noqa: E402
from khung4tang import moc_thoi_gian as mtg  # noqa: E402

HONG = []


def kiem(ten, dk):
    print(("  ✓ " if dk else "  ✗ ") + ten)
    if not dk:
        HONG.append(ten)


def doc(ten):
    with open(os.path.join(GOC, "..", "mau", "v102_3", ten), encoding="utf8") as f:
        return json.load(f)


TRU = doc("tru_trai_phang.json")
XS = doc("ngay_sinh_365.json")

print("1. Tầng 2 đúng chủ đề + người que theo vai trò")
kiem("hình trụ trải phẳng ('quãng đường ngắn nhất') -> tru_trai_phang, KHÔNG xe_di_chuyen",
     du_phong_t2.chon_manh_du_phong(TRU)["manh"] == "tru_trai_phang")
for de in ("Một con kiến bò trên mặt hình nón từ A đến B, quãng đường ngắn nhất?",
           "Con kiến bò trên mặt hộp quà hình hộp chữ nhật, trải phẳng tìm quãng đường ngắn nhất.",
           "Một chất điểm chuyển động với vận tốc v(t) = 3t, tính quãng đường đi được."):
    m = du_phong_t2.chon_manh_du_phong({"mon": "THUC_TE", "de_bai": de})["manh"]
    kiem("đề không có xe -> không vẽ ô tô (%s…) -> %s" % (de[:32], m), m != "xe_di_chuyen")
kiem("đề có ô tô thật -> vẫn xe_di_chuyen",
     du_phong_t2.chon_manh_du_phong({"mon": "THUC_TE", "de_bai": "Một ô tô chạy 60 km/h, quãng đường sau 2 giờ?"})["manh"] == "xe_di_chuyen")
kiem("la_de_xe_co: 'quãng đường' đứng riêng KHÔNG phải xe", not du_phong_t2.la_de_xe_co("quãng đường ngắn nhất kiến bò"))
kiem("ngày sinh / bốc thẻ 1..365 -> o_quy_tac_nhan (N = 365, k = 5)",
     du_phong_t2.chon_manh_du_phong(XS)["manh"] == "o_quy_tac_nhan" and du_phong_t2.trich_quy_tac_nhan(XS["de_bai"]) == {"N": 365, "k": 5})
for kb in (TRU, XS):
    kq = du_phong_t2.tao_tu_sinh_du_phong(copy.deepcopy(kb), kiem_tra=True)
    kiem("%s: hộp cát tu_sinh_svg 0 lỗi (%d lớp)" % (kq["manh"], kq["so_lop"]), kq["ok"] and kq["so_lop"] >= 5)
ma, _ = du_phong_t2.sinh_ma_du_phong(copy.deepcopy(XS))
# v103 Phần 2: T2 toàn chiều rộng — người que (kèm nhãn "Cẩn thận bẫy!") đã gỡ khỏi sân khấu dự phòng
kiem("XS: không còn người que / nhãn 'Cẩn thận bẫy!' chiếm sân khấu T2 (v103 P2)", "Cẩn thận bẫy!" not in ma and "nguoi_que" not in ma)
kiem("XS: có nhãn 'Thử lại' vì kịch bản có bước Thử lại", "'Thử lại'" in ma)
ma_tru, _ = du_phong_t2.sinh_ma_du_phong(copy.deepcopy(TRU))
kiem("Trụ: không có bước Thử lại -> không có nhãn 'Thử lại'", "Thử lại" not in ma_tru)
kiem("Trụ: không gọi km.xe_di_chuyen", "xe_di_chuyen" not in ma_tru and "tru_trai_phang" in ma_tru)
vai = du_phong_t2.vai_tro_cac_buoc(XS["khung4tang"]["buoc"], 6)
kiem("vai trò 6 bước XS = de_bai, bay, phan_tich, tinh_toan, dap_an, thu_lai: %s" % vai,
     vai == ["de_bai", "bay", "phan_tich", "tinh_toan", "dap_an", "thu_lai"])
kiem("bước 'Biến cố đối' là Phân tích (không phải bẫy)", du_phong_t2.vai_tro_buoc({"nhan": "Phân tích", "tieu_de": "Biến cố đối"}, 2, 6) == "phan_tich")
for k in range(4):
    svg = km.tru_trai_phang(585, 272, 1.26, nhan="x", gia_tri={"khoi": "tru", "pha": k, "a": "C/2 = 5 m", "b": "h = 12 m", "d": "d = 13 m"})
    kiem("tru_trai_phang pha %d: SVG hợp lệ có data-manh" % k, svg.startswith('<g data-manh="tru_trai_phang">') and svg.count("<") == svg.count(">"))
svg = km.o_quy_tac_nhan(585, 272, 1.26, gia_tri={"o": ["365", "364", "363", "362", "361"], "hien": 5, "ket": "P ≈ 2,71%"})
kiem("o_quy_tac_nhan: 5 ô đủ số + kết quả", all(x in svg for x in ("365", "361", "2,71%")))
kiem("16 mảnh gốc giữ nguyên, 2 mảnh mở rộng đăng ký KHO_MANH",
     len(km.DANH_SACH_MANH) == 16 and all(x in km.KHO_MANH for x in km.MANH_MO_RONG))

print("2. Chuẩn hóa mã thô KaTeX")
CA = [("n(Omega) = 365^5", "n(\\Omega) = 365^5"),
      ("n(đối) = 365*364*363", "n(\\bar{A}) = 365 \\times 364 \\times 363"),
      ("d = căn bậc hai ((C/2)^2 + h^2)", "d = \\sqrt{(C/2)^2 + h^2}"),
      ("P = 481626601/17748900625", "P = \\dfrac{481{.}626{.}601}{17{.}748{.}900{.}625}"),
      ("P = 1 - n(đối)/n(Omega)", "P = 1 - \\dfrac{n(\\bar{A})}{n(\\Omega)}"),
      ("d_{min} = 13", "d_{\\min} = 13"),
      ("P = 3/4", "P = 3/4"), ("\\dfrac{2}{3}", "\\dfrac{2}{3}"), ("ngày 12/05/2024", "ngày 12/05/2024")]
for vao, ra in CA:
    kiem("%s -> %s" % (vao, ra), kt.chuan_hoa_ma_tho(vao) == ra and kt.chuan_hoa_ma_tho(ra) == ra)
with open(os.path.join(GOC, "..", "out", "v102_3_ma_tho_ca.json"), "w", encoding="utf8") as f:
    json.dump(CA, f, ensure_ascii=False)   # test_v102_3.mjs so khớp bản TS chuanHoaMaTho với cùng bộ ca
kb = copy.deepcopy(TRU)
kt.sua_bien_o_ghim(kb)
kiem("ô ghim 'quãng đường n = ?' -> 'd_{min} = ?' (biến của lời giải)",
     kb["khung4tang"]["de_ghim"][2]["nhan"] == "d_{min} = ?")
kb2 = {"de_bai": "x", "khung4tang": {"de_ghim": [{"id": "d", "nhan": "\\text{quãng đường } n = ?"}], "buoc": []}}
kt.sua_bien_o_ghim(kb2)
kiem("không có thẻ chốt -> 'Quãng đường = ?'", kb2["khung4tang"]["de_ghim"][0]["nhan"] == "Quãng đường = ?")
kiem("đáp án ô Outro: phân số lớn kèm ≈ 2,71%",
     kt.dap_an_hien_xap_xi("481626601/17748900625") == "\\dfrac{481{.}626{.}601}{17{.}748{.}900{.}625} \\approx 2{,}71\\%")

kiem(r"v102.5 ô hẹp (Outro / ghim): phân số khổng lồ -> 'P \approx 2{,}71\%'",
     kt.gon_xap_xi_cho_hep("P = " + kt.dap_an_hien_xap_xi("481626601/17748900625")) == r"P \approx 2{,}71\%")
kiem("v102.5 phân số nhỏ kèm xấp xỉ giữ nguyên",
     kt.gon_xap_xi_cho_hep(r"P = \dfrac{3}{4} \approx 75\%") == r"P = \dfrac{3}{4} \approx 75\%")

print("3. TTS đọc gọn số khổng lồ + thuật ngữ + cắt Intro")
loi = tdt.rut_gon_so_khong_lo("Vậy xác suất là 481626601/17748900625, tức 481626601 phần 17748900625.")
kiem("lời đọc -> '%s'" % loi, loi == "Vậy xác suất là xấp xỉ 2,71%.")
kiem("dạng chấm nghìn + 'khoảng 2,71%' không lặp",
     tdt.rut_gon_so_khong_lo("Xác suất bằng 481.626.601 phần 17.748.900.625, khoảng 2,71%.") == "Xác suất bằng xấp xỉ 2,71%.")
kiem("phân số nhỏ 3/4 giữ nguyên", tdt.rut_gon_so_khong_lo("Xác suất là 3/4.") == "Xác suất là 3/4.")
import re as _re  # noqa: E402
try:
    import chuanbi  # noqa: E402
    tts = chuanbi.chuan_hoa_doc("Vậy xác suất là 481626601/17748900625, tức 481626601 phần 17748900625.")
    kiem("TTS: '%s'" % tts, "xấp xỉ 2,71 phần trăm" in tts and not _re.search(r"\d{7,}", tts))
    kiem("phụ đề 'phần trăm năm' không thành 'phần 105'", "105" not in chuanbi.hien_phu_de("lấy một trừ phần trăm năm bằng"))
except Exception as e:   # noqa: BLE001
    kiem("nạp chuanbi.py: %s" % e, False)
kiem("Pythagoras / Pytago / Pitago -> Py-ta-go",
     tdt.thong_nhat_thuat_ngu("Theo Pythagoras, định lý Pytago, Pitago") == "Theo Py-ta-go, định lý Py-ta-go, Py-ta-go")
kiem("cắt nhãn Intro trọn cụm: 'QUY TẮC NHÂN VÀ BIẾN CỐ ĐỐI' (22) -> 'QUY TẮC NHÂN'",
     mtg.cat_tu("QUY TẮC NHÂN VÀ BIẾN CỐ ĐỐI", 22) == "QUY TẮC NHÂN")
hook = mtg.moc_cau({"id": "x", "lop": "10", "cau_hook": "Bạn có dám đoán xem có bao nhiêu phần trăm cơ hội hai bạn bốc trùng ngày sinh trong bài xác suất"}, [], [])["cau_hook"]
kiem("hook quá dài không còn cụt nửa câu: '%s'" % hook, len(hook) <= mtg.DAI_HOOK and not hook.endswith("XÁC SUẤT"))

print("4. Không lộ đáp án sớm + thẻ Tính toán đủ")
kb = copy.deepcopy(TRU)
for c in kb["canh"]:
    c["loi_thoai"] = tdt.thong_nhat_thuat_ngu(c["loi_thoai"])
kt.va_cu_phap_tex_kb(kb)
sua = kt.chuan_hoa_su_pham_kb(kb)
kiem("cảnh 3 (Trải phẳng) bỏ câu lộ '13 mét'", "13" not in kb["canh"][2]["loi_thoai"] and "trải phẳng" in kb["canh"][2]["loi_thoai"])
dong = [d for th in kb["khung4tang"]["buoc"][3]["the"] for d in th.get("dong") or []]
kiem("thẻ Tính toán = 'd_{\\min} = \\sqrt{5^2 + 12^2} = 13 \\text{ m}'", "d_{\\min} = \\sqrt{5^2 + 12^2} = 13 \\text{ m}" in dong)
kiem("lời cảnh Tính toán nói kết quả", "13" in kb["canh"][3]["loi_thoai"])
kiem("tóm tắt Outro có \\sqrt{(C/2)^2 + h^2}", any("\\sqrt{(C/2)^2 + h^2}" in (d.get("cong_thuc") or "") for d in kb["tom_tat_3_buoc"]))
kb = copy.deepcopy(XS)
kt.va_cu_phap_tex_kb(kb)
kt.chuan_hoa_su_pham_kb(kb)
dong = json.dumps(kb["khung4tang"], ensure_ascii=False)
kiem("XS: không còn Omega / n(đối) / '*' thô trong khung 4 tầng", not _re.search(r"(?<!\\)Omega|n\(đối\)|\*", dong))
kiem("XS: đáp án phân số -> không chèn thẻ thay số sớm (đáp án đọc bằng xấp xỉ)",
     not any("tức là" in str(c.get("loi_thoai")) for c in kb["canh"]))

print("5. Intro không lặp tiêu đề + HP MK = R")
kiem("khu_lap_tieu_de('Bài toán kéo ống dẫnBài toán kéo ống dẫn')",
     mtg.khu_lap_tieu_de("Bài toán kéo ống dẫnBài toán kéo ống dẫn") == "Bài toán kéo ống dẫn")
kiem("khu_lap_tieu_de giữ nguyên tiêu đề thường", mtg.khu_lap_tieu_de("Kiến bò quanh cột") == "Kiến bò quanh cột")
from hinh_phang import kiem_chung  # noqa: E402
from hinh_phang.hinh import HinhDung, LoiDung  # noqa: E402
H = HinhDung() if HinhDung.__init__.__code__.co_argcount == 1 else None
if H is not None:
    H.them_tron("O", (0.0, 0.0), 2.5, "d1", ten_tam="O")
    H.them_diem("O", (0.0, 0.0), "d1")
    H.them_diem("M", (1.5, 0.0), "d2")
    H.them_diem("K", (1.5, 2.5), "d3")
    ok, lech, _ = kiem_chung.kiem_menh_de({"loai": "bang_doan", "a": "MK", "b": "R"}, H)
    kiem("bang_doan MK = R (R = 2,5, MK = 2,5) -> đạt, không HP_DUNG_LOI", ok and lech < 1e-6)
    kiem("2R, R/2, R_O, \\frac{R}{2}, 'bán kính (O)' quy đổi đúng",
         [round(kiem_chung.ban_kinh_ky_hieu(H, x), 6) for x in ("2R", "R/2", "R_O", "\\frac{R}{2}", "bán kính (O)")] == [5.0, 1.25, 2.5, 1.25, 2.5])
    ok2, _, _ = kiem_chung.kiem_menh_de({"loai": "bang_doan", "a": "MK", "b": "2R"}, H)
    kiem("MK = 2R sai -> không đạt (vẫn kiểm thật)", not ok2)
    H2 = HinhDung()
    H2.them_diem("M", (0.0, 0.0), "d1")
    H2.them_diem("K", (1.0, 0.0), "d2")
    try:
        kiem_chung.kiem_menh_de({"loai": "bang_doan", "a": "MK", "b": "R"}, H2)
        kiem("chưa dựng đường tròn -> lỗi rõ", False)
    except LoiDung as e:
        kiem("chưa dựng đường tròn -> HP_DUNG_LOI rõ nghĩa", e.ma == "HP_DUNG_LOI" and "bán kính" in e.chi_tiet)
else:
    kiem("HinhDung() khởi tạo không tham số", False)

print("\nKết quả v102.3: %d hỏng" % len(HONG))
sys.exit(1 if HONG else 0)
