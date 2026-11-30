#!/usr/bin/env python3
"""v102.7 — khóa sân khấu Tầng 2 đúng dạng bài (python -X utf8 scripts/test_v102_7.py):
  (a) hình trụ trải phẳng KHÔNG rơi về xe_hoi, sinh đúng trụ -> trải phẳng theo bước;
  (b) rào vườn 2D sát bờ sông KHÔNG rơi về hình hộp 3D, sinh mặt bằng 2D + bờ sông + vách ngăn (+ parabol ở bước Tính toán);
  (c) 12 thẻ (1..12), 3 hộp đỏ / xanh, 9 thẻ chia 3 nhóm số dư, 365 thẻ rút gọn: số lượng / nhóm động (không 9 thẻ cam khóa cứng);
  (d) không lớp tự cứu nào dùng hiệu ứng quét 've' (gốc lỗi T2 vỡ trắng còn mảnh pill "C");
  (e) Stage-Topic Alignment Guard tự sửa xung đột xe / hộp 3D / lệch số thẻ, không chặn bài;
  (f) mảnh mới qua hộp cát tu_sinh_svg (0 lỗi bảo mật / thẩm mỹ).
"""
import copy
import json
import os
import re
import sys

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(GOC, "scripts"))

import du_phong_t2 as dp  # noqa: E402
import khop_hinh_de  # noqa: E402
import kho_manh_svg as km  # noqa: E402

dat = hong = 0


def kiem(dk, ten):
    global dat, hong
    if dk:
        dat += 1
        print("  ✓", ten)
    else:
        hong += 1
        print("  ✗", ten)


def kb_mau(mon, de, dap, nhan_buoc):
    return {"mon": mon, "de_bai": de, "dap_an_cuoi": dap,
            "khung4tang": {"buoc": [{"nhan": n, "tieu_de": n, "the": []} for n in nhan_buoc]}}


def lop(kb):
    ma, chon = dp.sinh_ma_du_phong(kb)
    import tu_sinh_svg
    ds = tu_sinh_svg.dung(ma, len(kb["khung4tang"]["buoc"]), tham_my=True, can_hinh=True, can_vat=True)
    return ma, chon, ds


print("a. Hình trụ trải phẳng — không bao giờ là ô tô")
TRU = "Một con kiến bò trên mặt xung quanh của một lon nước hình trụ có chu vi đáy 10 cm và chiều cao 12 cm, từ A ở đáy tới B ở đỉnh đối diện. Tìm quãng đường ngắn nhất."
kb = kb_mau("THUC_TE", TRU, "13 cm", ["Đề bài", "Bẫy tư duy", "Trải phẳng", "Tính toán", "Đáp án"])
ma, chon, ds = lop(kb)
kiem(chon["manh"] == "tru_trai_phang", "chọn tru_trai_phang (không phải %s)" % chon["manh"])
kiem("xe_di_chuyen" not in ma and "be_nuoc" not in ma, '"quãng đường" / "lon nước" không kéo sang ô tô / bể nước')
pha = [int(x) for x in re.findall(r"'pha': (\d)", ma)]
kiem(pha[:5] == [0, 1, 2, 3, 3], "pha trụ -> bẫy -> trải phẳng -> đường chéo -> chốt: %s" % pha[:5])
kiem("'ca': 'C = 10 cm'" in ma and "'a': 'C/2 = 5 cm'" in ma, "nhãn khối C = 10 cm, hình trải phẳng C/2 = 5 cm (đỉnh đối diện)")
kiem(len(ds) == 5 and all('data-manh="tru_trai_phang"' in l["svg"] for l in ds), "5 lớp qua hộp cát, lớp nào cũng có mảnh trụ / trải phẳng")
kiem("stroke-dasharray=\"3 7\"" in ds[0]["svg"], "cảnh Đề bài có đường bò của kiến (nét chấm) trên trụ")
kiem('<rect' in ds[2]["svg"] and "M " not in ds[2]["svg"].split('data-manh="tru_trai_phang"')[1][:40], "cảnh Phân tích là hình chữ nhật trải phẳng")
kiem(not dp.la_de_xe_co(TRU) and dp.la_de_xe_co("Một ô tô chạy với vận tốc 60 km/h"), "la_de_xe_co: kiến bò = không, ô tô = có")

print("b. Rào vườn 2D sát bờ sông — không khối hộp 3D")
VUON = ("Bác An dùng 100 m lưới để rào một mảnh vườn hình chữ nhật sát bờ sông (cạnh sát sông không rào), có một vách ngăn "
        "vuông góc với bờ chia đôi vườn. Tìm diện tích lớn nhất.")
kb = kb_mau("THUC_TE", VUON, "416,6667", ["Đề bài", "Đặt ẩn", "Lập hàm", "Tính toán", "Đáp án", "Thử lại"])
kb["khung4tang"]["buoc"][1]["the"] = [{"loai": "cong_thuc", "dong": ["3x + y = 100"]}]
kb["khung4tang"]["buoc"][3]["the"] = [{"loai": "cong_thuc", "dong": ["x = \\dfrac{50}{3}"]}]
ma, chon, ds = lop(kb)
kiem(chon["manh"] == "vuon_chu_nhat_bo_song", "chọn vuon_chu_nhat_bo_song (không phải %s)" % chon["manh"])
kiem("hop_chu_nhat_3d" not in ma and "hinh_hop" not in ma, "không còn khối hộp 3D")
kiem("'bo': 'song'" in ma and "'vach': 1" in ma, "bờ sông (không rào) + đúng 1 vách ngăn")
kiem("'tong': '3x + y = 100'" in ma, "gắn tổng chiều dài lưới 3x + y = 100")
kiem("km.do_thi_tang_truong" in ma and "'kieu': 'parabol'" in ma and "x = 50/3" in ma, "bước Tính toán chuyển sang parabol có đỉnh x = 50/3")
kiem(sum('data-manh="vuon_chu_nhat_bo_song"' in l["svg"] for l in ds) >= 4, ">= 4 lớp là mặt bằng vườn 2D")
kiem(ds[0]["svg"].count(">x<") >= 2 and ">y<" in ds[0]["svg"], "nhãn cạnh x (2 cạnh vuông góc bờ) và y")

print("c. Xác suất — số lượng / nhóm động")
kb12 = kb_mau("XAC_SUAT", "Một hộp có 12 tấm thẻ đánh số từ 1 đến 12. Rút ngẫu nhiên 3 thẻ. Tính xác suất ba thẻ đều chẵn.", "1/11",
              ["Đề bài", "Phân tích", "Tính toán", "Đáp án"])
ma, chon, ds = lop(kb12)
kiem(chon["manh"] == "day_the_so" and chon["n_the"] == 12, "12 thẻ -> day_the_so N = 12")
so_the = re.findall(r'font-weight="800" text-anchor="middle">(\d+)<', ds[0]["svg"])
kiem(so_the == [str(i) for i in range(1, 13)], "cảnh Đề bài vẽ đủ 12 thẻ 1..12 (%d thẻ)" % len(so_the))
kb9 = kb_mau("XAC_SUAT", "Có 9 tấm thẻ đánh số từ 1 đến 9. Rút ngẫu nhiên 2 thẻ. Tính xác suất tổng hai số chia hết cho 3.", "1/3",
             ["Đề bài", "Phân tích", "Bẫy", "Phân nhóm", "Tính toán", "Đáp án"])
ma, chon, ds = lop(kb9)
kiem(chon["nhom_du"]["nhom"] == [[3, 6, 9], [1, 4, 7], [2, 5, 8]], "9 thẻ chia hết cho 3 -> 3 nhóm Dư 0 / Dư 1 / Dư 2")
kiem(len(re.findall(r">(\d)<", ds[0]["svg"])) >= 9 and "Dư 0" not in ds[0]["svg"], "Đề bài: đủ 9 thẻ, chưa tách nhóm")
kiem(all(x in ds[3]["svg"] for x in ("Dư 0", "Dư 1", "Dư 2")), "Phân tích: tách thành 3 cụm nhóm trực quan")
kiem(">3<" not in ds[0]["svg"].split("<text")[0], "không còn icon xấp thẻ ghi số lẻ")
kb3h = kb_mau("XAC_SUAT", "Có 3 hộp, mỗi hộp chứa 4 thẻ đỏ và 2 thẻ xanh. Từ mỗi hộp rút 1 thẻ. Tính xác suất được đúng 2 thẻ đỏ.", "4/9",
              ["Đề bài", "Phân tích", "Tính toán", "Đáp án"])
ma, chon, ds = lop(kb3h)
kiem(chon["manh"] == "hop_the_mau" and len(chon["hop_the"]) == 3, "3 hộp -> hop_the_mau 3 hộp")
kiem(all(h.get("do") == 4 and h.get("xanh") == 2 for h in chon["hop_the"]), "mỗi hộp đúng 4 đỏ + 2 xanh")
kiem(ds[0]["svg"].count("Hộp ") == 3 and "the_de_2" not in ma, "vẽ đúng 3 hộp, không 9 thẻ cam 1..9")
kb_ns = kb_mau("XAC_SUAT", "Có 5 bạn, mỗi bạn chọn ngẫu nhiên một thẻ trong các thẻ đánh số 1, 2, ..., 365 (có hoàn lại). Tính xác suất có ít nhất 2 bạn trùng thẻ.",
               "2,71%", ["Đề bài", "Biến cố đối", "Tính toán", "Đáp án"])
ma, chon, ds = lop(kb_ns)
kiem(dp.trich_so_the(kb_ns["de_bai"]) == 365, "đọc N = 365 từ '1, 2, ..., 365'")
kiem("km.day_the_so" in ma and ">365<" in ds[0]["svg"] and "…" not in re.sub(r"<[^>]+>", "", ds[0]["svg"]).replace("1 → 365", ""),
     "Đề bài: dải thẻ rút gọn 1, 2, 3, …, 365 (dấu … vẽ bằng chấm)")
kiem("'tach'" in ma, "bước chốt có thanh tách Toàn bộ − Ā = A")
kiem(km.ds_the_hien(12) == [str(i) for i in range(1, 13)] and km.ds_the_hien(365) == ["1", "2", "3", "…", "365"], "ds_the_hien: <= 12 đủ, > 12 rút gọn")
kiem(dp.trich_so_the("Rút 2 thẻ từ một hộp") is None, "đề không nêu số thẻ -> None (không mặc định 9)")

print("d. Không còn hiệu ứng quét 've' ở lớp tự cứu (gốc lỗi T2 vỡ trắng)")
het = []
for k_ in (kb, kb9, kb3h, kb12):
    m_, _ = dp.sinh_ma_du_phong(k_)
    het += re.findall(r'"hieu_ung": \'(\w+)\'', m_)
kiem(het and "ve" not in het, "hiệu ứng: %s" % sorted(set(het)))

print("e. Stage-Topic Alignment Guard")
kb_xe = copy.deepcopy(kb_mau("THUC_TE", TRU, "13 cm", ["Đề bài", "Bẫy", "Trải phẳng", "Tính toán", "Đáp án"]))
kb_xe["khung4tang"]["tu_sinh"] = {"ma": "import kho_manh_svg as km\ndef ve():\n    return [{'buoc': 0, 'svg': km.xe_di_chuyen(400, 270), 'hieu_ung': 'moc'}]\n"}
kq = khop_hinh_de.canh_gac_khop_hinh(kb_xe)
kiem("XE_KHONG_CO_TRONG_DE" in kq["xung_dot"] and kq["sua"], "xe_hoi trong đề kiến bò -> phát hiện + dựng lại")
kiem("xe_di_chuyen" not in kb_xe["khung4tang"]["tu_sinh"]["ma"] and "tru_trai_phang" in kb_xe["khung4tang"]["tu_sinh"]["ma"], "sau sửa: trụ trải phẳng")
kb_hop = kb_mau("THUC_TE", VUON, "416,67", ["Đề bài", "Đặt ẩn", "Tính toán", "Đáp án"])
kb_hop["khung4tang"]["canh_3d_vector"] = {"doi_tuong": [{"id": "v", "loai": "hinh_hop", "kich_thuoc": [3, 2, 0.4]}]}
kq = khop_hinh_de.canh_gac_khop_hinh(kb_hop)
kiem("HOP_3D_CHO_DE_2D" in kq["xung_dot"] and "canh_3d_vector" not in kb_hop["khung4tang"], "hình hộp 3D cho đề vườn -> gỡ, thay sơ đồ 2D")
kb_n = kb_mau("XAC_SUAT", "Một hộp có 12 tấm thẻ đánh số từ 1 đến 12. Rút ngẫu nhiên 2 thẻ. Tính xác suất hai thẻ đều lẻ.", "5/22", ["Đề bài", "Tính", "Đáp án"])
kb_n["khung4tang"]["canh_3d_vector"] = {"khuon": "luoi_the_bi_xac_suat", "tham_so": {"vat": "the", "N": 9}}
kb_n["canh"] = [{"minh_hoa": {"loai": "san_khau", "du_lieu": {"vat": [{"id": "the_de_2", "loai": "the", "so_luong": 9, "ds": [str(i) for i in range(1, 10)]}]}}}]
kq = khop_hinh_de.canh_gac_khop_hinh(kb_n)
kiem("LECH_SO_THE" in kq["xung_dot"] and kq["sua"], "khuôn 9 thẻ cho đề 12 thẻ -> LECH_SO_THE, tự sửa")
kiem(kb_n["khung4tang"].get("canh_3d_vector", {}).get("tham_so", {}).get("N") == 12 or "day_the_so" in str(kb_n["khung4tang"].get("tu_sinh")),
     "sau sửa: N = 12 (sửa tại chỗ) hoặc dải thẻ đúng 12")
kb_ok = kb_mau("THUC_TE", "Một ô tô chạy từ A đến B với vận tốc 60 km/h. Tính thời gian.", "2 giờ", ["Đề bài", "Tính", "Đáp án"])
kb_ok["khung4tang"]["tu_sinh"] = {"ma": "import kho_manh_svg as km\ndef ve():\n    return [{'buoc': 0, 'svg': km.xe_di_chuyen(400, 270), 'hieu_ung': 'moc'}]\n"}
kq = khop_hinh_de.canh_gac_khop_hinh(kb_ok)
kiem(not kq["xung_dot"] and not kq["sua"], "đề có ô tô thật + mã AI vẽ xe -> giữ nguyên")
kb_hh = {"mon": "HINH_PHANG", "de_bai": "Cho tam giác ABC", "hinh_phang_chuan": {}}
kiem(khop_hinh_de.canh_gac_khop_hinh(kb_hh) == {"sua": [], "xung_dot": [], "manh": None}, "bỏ qua nhánh Hình học")
src_cb = open(os.path.join(GOC, "scripts", "chuanbi.py"), encoding="utf8").read()
kiem("khop_hinh_de.canh_gac_khop_hinh(kb)" in src_cb and src_cb.index("canh_gac_khop_hinh") < src_cb.index("loi_som = router.cong_loc_som"),
     "chuanbi.py gọi cổng khớp hình–đề TRƯỚC Pre-flight")
kiem("raise" not in open(os.path.join(GOC, "scripts", "khop_hinh_de.py"), encoding="utf8").read(), "cổng không bao giờ ném lỗi chặn bài")

print("f. Mảnh mới qua hộp cát + tham số")
kiem(all(m in km.KHO_MANH and m in km.MANH_MO_RONG for m in ("day_the_so", "hop_the_mau", "do_thi_tang_truong")), "đăng ký KHO_MANH + MANH_MO_RONG")
kiem(len(km.DANH_SACH_MANH) == 16, "16 mảnh gốc giữ nguyên")
for kieu in ("parabol", "mu", "cot"):
    svg = km.do_thi_tang_truong(532, 262, 1.55, gia_tri={"kieu": kieu, "pha": 3, "dinh": "x = 2", "gia_tri": "Max = 4"})
    kiem('data-manh="do_thi_tang_truong"' in svg and ("Max = 4" in svg), "đồ thị %s có điểm chốt + giá trị" % kieu)
svg_p = km.do_thi_tang_truong(400, 270, 1.0, gia_tri={"kieu": "parabol", "pha": 1})
kiem(svg_p.count(" Q ") == 1, "parabol là MỘT cung Q (không 2 bướu)")
kiem(km.day_the_so(400, 270, 1.4, gia_tri={"n": 7}).count('font-weight="800"') == 7, "day_the_so n = 7 -> đúng 7 thẻ")

print("Tổng: %d đạt, %d hỏng" % (dat, hong))
sys.exit(1 if hong else 0)
