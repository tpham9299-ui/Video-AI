#!/usr/bin/env python3
"""v102.6 — khóa 7 lỗi thật ngày 30/11 phía Python: python -X utf8 scripts/test_v102_6.py
 (c) TTS: "100m" -> "100 mét" (không "một trăm mờ"), "10cm" / "5km" / "416,67m²", "EF" -> "e, ép" (Edge TTS không nuốt "e");
 (d) KG_SAI_SO_DO quy đổi hệ số cạnh a (đề AB = 4, khối dựng a = 1) + đọc được "\\dfrac{a\\sqrt{6}}{3}" (trước trả None);
 (e) bài rào vườn chữ nhật không bao giờ thành khối hộp 3D (sơ đồ vườn 2D nhìn từ trên);
 + một định dạng đáp số làm tròn 416,67 m², ghim đề Thực tế, thẻ thay số cực trị, Intro / Outro không cụt giữa câu.
"""
import copy
import json
import os
import sys

GOC = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, GOC)
os.chdir(os.path.dirname(GOC))

dat = hong = 0


def kiem(dk, ten, chi_tiet=None):
    global dat, hong
    if dk:
        dat += 1
        print("  ✓", ten)
    else:
        hong += 1
        print("  ✗", ten, "" if chi_tiet is None else "-> %r" % (chi_tiet,))


import chuanbi as cb  # noqa: E402
import tu_dien_doc_toan as td  # noqa: E402
import du_phong_t2  # noqa: E402
import kho_manh_svg as km  # noqa: E402
import tu_sinh_svg  # noqa: E402
from khung4tang import kiem_tra as k4kt, moc_thoi_gian as k4m  # noqa: E402
from giai_hinh_khong_gian import giai  # noqa: E402
from hinh_khong_gian import kiem as kg_kiem  # noqa: E402

print("c. TTS đơn vị dính sau số + tên đoạn 2 chữ cái")
cb.DOC_CHU_CAI["bat"] = False
for vao, mong in (("Dùng 100m lưới để rào", "100 mét lưới"), ("dài 10cm", "10 xăng-ti-mét"), ("đi 5km", "5 ki-lô-mét"),
                  ("Diện tích 416,67m² nhé", "416,67 mét vuông"), ("S = 416,6667 m^2", "416,67 mét vuông"),
                  (r"S = 416{,}67\text{ m}^2", "416,67 mét vuông"), ("vận tốc 60 km/h", "60 ki-lô-mét trên giờ")):
    ra = cb.chuan_hoa_doc(vao)
    kiem(mong in ra and "mờ" not in ra, "%s -> %s" % (vao, ra), ra)
kiem(cb.chuan_hoa_doc("Giá 1.000.000 đồng") == "Giá 1.000.000 đồng", "1.000.000 (phân cách nghìn) không bị làm tròn", cb.chuan_hoa_doc("Giá 1.000.000 đồng"))
kiem("0,0271" in cb.chuan_hoa_doc("P = 0,0271") or "không phẩy" in cb.chuan_hoa_doc("P = 0,0271"), "xác suất nhỏ 0,0271 không bị làm tròn thành 0,03")
kiem(td.doc_don_vi_sau_so("m = 3, k = 2") == "m = 3, k = 2", "biến m / k của công thức không bị đổi thành đơn vị")
cb.DOC_CHU_CAI["bat"] = True
ra_ef = cb.chuan_hoa_doc("Tính đoạn EF và OE = 20 cm, AB = 4")
kiem("e, ép" in ra_ef and "o, e" in ra_ef and "a bê" in ra_ef and "20 xăng-ti-mét" in ra_ef, "EF -> 'e, ép' (ngắt nhẹ), OE -> 'o, e', AB -> 'a bê'", ra_ef)
cb.DOC_CHU_CAI["bat"] = False
kiem(td.danh_van_ten("A'B") == "a phẩy bê" or td.danh_van_ten("A'B").startswith("a bê"), "tên có phẩy vẫn đọc", td.danh_van_ten("A'B"))

print("d. KG_SAI_SO_DO quy đổi hệ số cạnh a")
kiem(abs(kg_kiem.doc_gia_tri(r"\dfrac{a\sqrt{6}}{3}") - 0.8164965809) < 1e-9, "đọc được \\dfrac{a\\sqrt{6}}{3} (trước đây None -> không kiểm)")
kiem(abs(kg_kiem.doc_gia_tri(r"2\sqrt{2}") - 2.8284271247) < 1e-9, "2\\sqrt{2} = 2,8284")
kb = json.load(open("mau/v97/vuong_goc_sa.json", encoding="utf8"))
k2 = copy.deepcopy(kb)
k2["de_bai"] = k2["de_bai"].replace("cạnh a", "cạnh AB = 4").replace(r"SA = a\sqrt{2}", r"SA = 4\sqrt{2}")
k2["hinh_khong_gian"]["so_do"][1]["gia_tri"] = r"\dfrac{4\sqrt{6}}{3}"
G2 = giai(k2)
kiem(G2["dat"] and "KG_SAI_SO_DO" not in {x["ma"] for x in G2["loi"]}, "đề AB = 4, kịch bản ghi 4√6/3 = 3,266, máy (a = 1) 0,8165 -> quy đổi ×4, KHÔNG loại oan",
     [x["ma"] for x in G2["loi"]])
kiem(any("quy đổi" in c for c in G2["canh_bao"]), "ghi cảnh báo quy đổi (minh bạch)", G2["canh_bao"])
k3 = copy.deepcopy(k2)
k3["hinh_khong_gian"]["so_do"][1]["gia_tri"] = "5"
kiem("KG_SAI_SO_DO" in {x["ma"] for x in giai(k3)["loi"]}, "số đo sai thật (5) vẫn bị KG_SAI_SO_DO")
k4 = copy.deepcopy(k2)
k4["hinh_khong_gian"]["so_do"][0]["gia_tri"] = "180°"
kiem("KG_SAI_SO_DO" in {x["ma"] for x in giai(k4)["loi"]}, "góc (độ) không bao giờ quy đổi theo cạnh")

print("e. Bài rào vườn chữ nhật -> sơ đồ 2D, không khối hộp 3D")
kb_v = {"mon": "THUC_TE", "de_bai": "Bác An dùng 100 m lưới để rào một mảnh vườn hình chữ nhật sát bờ sông (cạnh sát sông không rào), "
        "có một vách ngăn chia đôi vườn. Tìm diện tích lớn nhất của mảnh vườn.", "dap_an_cuoi": "416,6667",
        "khung4tang": {"buoc": [{"nhan": "Đề bài"}, {"nhan": "Đặt ẩn"}, {"nhan": "Lập hàm"}, {"nhan": "Tính toán"}, {"nhan": "Đáp án"}, {"nhan": "Thử lại"}]}}
chon = du_phong_t2.chon_manh_du_phong(kb_v)
kiem(chon["manh"] == "vuon_chu_nhat_bo_song", "chọn mảnh vườn chữ nhật bờ sông 2D", chon["manh"])
for de in ("Rào khu đất hình chữ nhật dựa tường bằng 60 m lưới", "Làm hàng rào quanh mảnh đất hình chữ nhật diện tích 200 m²"):
    kiem(du_phong_t2.chon_manh_du_phong({"mon": "THUC_TE", "de_bai": de})["manh"] != "hop_chu_nhat_3d", "không khối hộp 3D: " + de)
kiem(du_phong_t2.chon_manh_du_phong({"mon": "THUC_TE", "de_bai": "Một thùng hình hộp chữ nhật không nắp có thể tích 32 dm³"})["manh"] == "hop_chu_nhat_3d",
     "bài thùng hình hộp thật vẫn dùng hop_chu_nhat_3d")
kq = du_phong_t2.tao_tu_sinh_du_phong(copy.deepcopy(kb_v), kiem_tra=True)
kiem(kq["ok"] and kq["so_lop"] == 6 and "hop_chu_nhat_3d" not in kq["tu_sinh"]["ma"], "hộp cát tu_sinh_svg 0 lỗi, 6 lớp, không khối hộp", kq["so_lop"])
svg = km.vuon_chu_nhat_bo_song(585, 272, 1.26, "Mô hình", {"x": "x", "y": "y", "vach": 1, "bo": "song", "pha": 2})
kiem('data-manh="vuon_chu_nhat_bo_song"' in svg and "Bờ sông" in svg and "polyline" in svg, "mảnh vẽ bờ sông + rào 3 cạnh + vách ngăn")
kiem("vuon_chu_nhat_bo_song" in km.KHO_MANH and "vuon_chu_nhat_bo_song" in km.MANH_MO_RONG and len(km.DANH_SACH_MANH) == 16, "đăng ký mảnh mở rộng (16 mảnh gốc giữ nguyên)")
nv = du_phong_t2.nhan_nhan_vat(kb_v["khung4tang"]["buoc"], 6)
kiem(nv[4] == "Đáp án!" and nv[5] == "Thử lại", "nhãn người que: bước Đáp án 'Đáp án!', bước Thử lại 'Thử lại'", nv)

print("f. Một định dạng đáp số + ghim đề Thực tế + thẻ thay số + chỉ số bước Đáp án")
kiem(k4m.lam_tron_so_hien("416,6667") == "416,67" and k4m.lam_tron_so_hien("416{,}6667") == "416{,}67", "416,6667 -> 416,67")
kiem(k4m.lam_tron_so_hien("1.000.000") == "1.000.000" and k4m.lam_tron_so_hien("0,0271") == "0,0271", "không làm tròn phân cách nghìn / xác suất nhỏ")
kiem(k4m.dinh_dang_dap_an("416,6667", {"de_bai": kb_v["de_bai"]}) == "416,67 m²", "đáp án hiển thị 416,67 m² (dấu phẩy + đơn vị)", k4m.dinh_dang_dap_an("416,6667", {"de_bai": kb_v["de_bai"]}))
kiem(cb.chi_so_buoc_dap_an([{"nhan": n} for n in ("Đề bài", "Lập hàm", "Đáp án", "Thử lại")]) == 2, "thẻ ĐÁP ÁN thuộc bước Đáp án, không thuộc bước Thử lại")
kiem(cb.chi_so_buoc_dap_an([{"nhan": n} for n in ("Đề bài", "Lập hàm", "Tính", "Thử lại")]) == 2, "không nhãn đáp án + bước cuối Thử lại -> lùi 1 bước")
kb_g = copy.deepcopy(kb_v)
kb_g["khung4tang"]["buoc"] = [{"nhan": "Lập hàm", "the": [{"loai": "cong_thuc", "dong": ["S(x) = x(100 - 3x)"]}]},
                              {"nhan": "Tính toán", "the": [{"loai": "cong_thuc", "dong": [r"x = \dfrac{50}{3}"]}]},
                              {"nhan": "Đáp án", "the": [{"loai": "cong_thuc", "chot": True, "dong": [r"S_{\max} = 416{,}67 \text{ m}^2"]}]}]
ghim = k4kt.ghim_de_thuc_te(kb_g)
kiem(len(ghim) == 2 and "100 m lưới" in ghim[0]["nhan"] and ghim[1]["nhan"] == r"S_{\max} = ?", "ghim đề Thực tế: '100 m lưới' + 'S_max = ?'", ghim)
k4kt.bo_sung_the_tinh_toan(kb_g)
dong_tt = [d for th in kb_g["khung4tang"]["buoc"][1]["the"] for d in th.get("dong", [])]
kiem(any(r"\dfrac{50}{3}" in d and "100 - 3" in d and "416{,}67" in d and d.startswith(r"S_{\max} =") for d in dong_tt),
     "bước Tính toán có biểu thức thay số cực trị (không chỉ 'x = 50/3')", dong_tt)
kb_d = {"dap_an": "416,6667", "canh": [{"so": 6, "loai": "dap_an", "noi_dung_man_hinh": []}],
        "khung4tang": {"buoc": [{"nhan": "Tính toán", "the": []}, {"nhan": "Đáp án", "the": []}, {"nhan": "Thử lại", "the": []}]}}
k4kt.dong_bo_dap_so_canh_dap_an(kb_d)
kiem(kb_d["khung4tang"]["buoc"][1]["the"] and not kb_d["khung4tang"]["buoc"][2]["the"], "đồng bộ đáp số vào bước Đáp án (không đẩy sang Thử lại)", kb_d["khung4tang"]["buoc"])
_moi = json.dumps([kb_d["khung4tang"]["buoc"][1]["the"], kb_d["canh"][0]["noi_dung_man_hinh"]], ensure_ascii=False)
kiem("416{,}67" in _moi and "6667" not in _moi, "dòng đồng bộ (thẻ + màn hình cảnh đáp án) dùng 416,67 (làm tròn 2 chữ số)", _moi)
mc = k4m.moc_cau({"cau_hook": "RÀO VƯỜN SÁT BỜ SÔNG, DIỆN TÍCH LỚN NHẤT BAO NHIÊU NẾU CHỈ CÓ 100 MÉT LƯỚI VÀ MỘT VÁCH NGĂN Ở GIỮA", "lop": "10", "id": "a"}, [], [])
kiem(mc["cau_hook"] in ("RÀO VƯỜN SÁT BỜ SÔNG",) or "SAI 1 BƯỚC" in mc["cau_hook"] or "3 BƯỚC" in mc["cau_hook"] or "MUỐN" in mc["cau_hook"],
     "Hook dài cắt ở dấu phẩy hoặc dùng câu chuẩn, không treo 'DIỆN'", mc["cau_hook"])

print("\ntest_v102_6.py: %d đạt, %d hỏng" % (dat, hong))
sys.exit(1 if hong else 0)
