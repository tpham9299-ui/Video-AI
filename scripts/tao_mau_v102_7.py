#!/usr/bin/env python3
"""v102.7 — sinh mẫu nghiệm thu sân khấu Tầng 2 (chạy: python -X utf8 scripts/tao_mau_v102_7.py):
  mau/v102_7/tru_kien_trai_phang.json  THUC_TE: kiến bò trên hình trụ — mã tu_sinh AI cố ý vẽ ô tô (xung đột xe_hoi)
  mau/v102_7/xs_9the_chia3.json        XAC_SUAT: 9 thẻ 1..9, tổng 2 thẻ chia hết cho 3 — khuôn lưới thẻ chung (phải tách 3 nhóm dư)
  mau/v102_7/hh_tiep_tuyen.json        HINH_PHANG: 2 tiếp tuyến MA, MB, M ở đáy hình (đỉnh dưới cùng không được đè nhãn BƯỚC)
  (mẫu rào vườn sát bờ sông dùng lại mau/v102_6/rao_vuon_bo_song.json — T2 khối hộp 3D sai ngữ nghĩa)
"""
import json
import os

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RA = os.path.join(GOC, "mau", "v102_7")
os.makedirs(RA, exist_ok=True)

tru = {
    "id": "TT261130-V1027-TRU",
    "mon": "THUC_TE",
    "luong": "thuc_te_xac_suat",
    "lop": "9",
    "tieu_de": "Con kiến bò quanh hình trụ",
    "chu_de": "Trải phẳng hình trụ",
    "chu_de_ngan": "TRẢI PHẲNG HÌNH TRỤ",
    "cau_hook": "CON KIẾN BÒ QUANH LON NƯỚC: ĐƯỜNG NGẮN NHẤT DÀI BAO NHIÊU",
    "de_bai": "Một con kiến bò trên mặt xung quanh của một hình trụ có chu vi đáy 10 cm và chiều cao 12 cm, "
              "từ điểm A ở đáy tới điểm B ở đỉnh đối diện. Tìm quãng đường ngắn nhất con kiến phải bò.",
    "dap_an_cuoi": "13",
    "cta": "Lưu lại mẹo trải phẳng nhé!",
    "canh": [
        {"so": 1, "loai": "de_bai", "loi_thoai": "Con kiến bò quanh hình trụ chu vi đáy 10 xăng-ti-mét, cao 12 xăng-ti-mét. Đường ngắn nhất dài bao nhiêu?",
         "noi_dung_man_hinh": []},
        {"so": 2, "loai": "bay", "loi_thoai": "Bẫy: kiến không thể khoan xuyên qua thân trụ, nó chỉ bò trên mặt xung quanh.",
         "noi_dung_man_hinh": []},
        {"so": 3, "loai": "tinh_toan", "loi_thoai": "Trải phẳng mặt xung quanh thành hình chữ nhật, nửa vòng là 5 xăng-ti-mét, cao 12 xăng-ti-mét.",
         "noi_dung_man_hinh": ["\\dfrac{C}{2} = 5"]},
        {"so": 4, "loai": "tinh_toan", "loi_thoai": "Đường ngắn nhất là đường chéo, theo Py-ta-go bằng căn của 25 cộng 144.",
         "noi_dung_man_hinh": ["d^2 = 5^2 + 12^2"]},
        {"so": 5, "loai": "dap_an", "loi_thoai": "Vậy quãng đường ngắn nhất là 13 xăng-ti-mét.", "noi_dung_man_hinh": []},
        {"so": 6, "loai": "ket_luan", "loi_thoai": "Gặp mặt cong, hãy trải phẳng!", "noi_dung_man_hinh": []},
    ],
    "khung4tang": {
        "de_ghim": [{"nhan": "C = 10 cm"}, {"nhan": "h = 12 cm"}, {"nhan": "d = ?"}],
        # cố ý: mã tu_sinh do AI viết lại vẽ Ô TÔ (regex "quãng đường" khớp nhầm) -> cổng khớp hình–đề phải thay
        "tu_sinh": {"ma": "import kho_manh_svg as km\n\ndef ve():\n    return [{'buoc': i, 'svg': km.xe_di_chuyen(400, 270, scale=1.4, nhan='Bước %d' % (i + 1)), "
                          "'hieu_ung': 've', 'khi_noi': '', 'nhan': 'x%d' % i, 'nhom': 'xe'} for i in range(5)]\n",
                    "mo_ta": "ô tô (sai)"},
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "Kiến bò quanh trụ", "the": [{"loai": "chu", "noi_dung": "Từ A ở đáy tới B ở đỉnh đối diện"}]},
            {"canh": 2, "khi_noi": "Bẫy", "nhan": "Bẫy tư duy", "tieu_de": "Không xuyên qua thân", "the": [{"loai": "chu", "noi_dung": "Chỉ bò trên mặt xung quanh"}]},
            {"canh": 3, "khi_noi": "Trải phẳng", "nhan": "Trải phẳng", "tieu_de": "Hình chữ nhật 5 × 12", "the": [{"loai": "cong_thuc", "dong": ["\\dfrac{C}{2} = 5"]}]},
            {"canh": 4, "khi_noi": "Đường ngắn nhất", "nhan": "Tính toán", "tieu_de": "Py-ta-go", "the": [{"loai": "cong_thuc", "dong": ["d^2 = 5^2 + 12^2"]}]},
            {"canh": 5, "khi_noi": "Vậy quãng đường", "nhan": "Đáp án", "tieu_de": "Ngắn nhất 13 cm", "mau": "vang",
             "the": [{"loai": "cong_thuc", "chot": True, "dong": ["d = 13 \\text{ cm}"]}]},
        ],
        "tom_tat_3_buoc": [{"chien_thuat": "Không đi xuyên khối", "cong_thuc": "\\text{mặt xung quanh}"},
                           {"chien_thuat": "Trải phẳng thành hình chữ nhật", "cong_thuc": "5 \\times 12"},
                           {"chien_thuat": "Đường chéo theo Py-ta-go", "cong_thuc": "d = 13"}],
    },
}

xs9 = {
    "id": "VD261130-V1027-THE9",
    "mon": "XAC_SUAT",
    "luong": "thuc_te_xac_suat",
    "lop": "10",
    "tieu_de": "Tổng hai thẻ chia hết cho 3",
    "chu_de": "Xác suất cổ điển",
    "chu_de_ngan": "XÁC SUẤT CỔ ĐIỂN",
    "cau_hook": "RÚT HAI THẺ TỪ 1 ĐẾN 9: TỔNG CHIA HẾT CHO 3 CÓ DỄ KHÔNG",
    "de_bai": "Có 9 tấm thẻ đánh số từ 1 đến 9. Rút ngẫu nhiên 2 thẻ. Tính xác suất để tổng hai số trên thẻ chia hết cho 3.",
    "dap_an_cuoi": "1/3",
    "canh": [
        {"so": 1, "loai": "de_bai", "loi_thoai": "Rút hai thẻ từ chín thẻ đánh số 1 đến 9. Xác suất tổng chia hết cho 3 là bao nhiêu?", "noi_dung_man_hinh": []},
        {"so": 2, "loai": "tinh_toan", "loi_thoai": "Không gian mẫu là tổ hợp chập 2 của 9, bằng 36.", "noi_dung_man_hinh": ["n(\\Omega) = C_9^2 = 36"]},
        {"so": 3, "loai": "bay", "loi_thoai": "Bẫy: đếm tay từng cặp rất dễ sót. Hãy chia thẻ theo số dư khi chia cho 3.", "noi_dung_man_hinh": []},
        {"so": 4, "loai": "tinh_toan", "loi_thoai": "Dư 0 gồm 3, 6, 9. Dư 1 gồm 1, 4, 7. Dư 2 gồm 2, 5, 8.", "noi_dung_man_hinh": []},
        {"so": 5, "loai": "tinh_toan", "loi_thoai": "Tổng chia hết cho 3 khi cùng dư 0, có 3 cách, hoặc một dư 1 một dư 2, có 9 cách. Tổng 12 cách.",
         "noi_dung_man_hinh": ["n(A) = C_3^2 + 3 \\cdot 3 = 12"]},
        {"so": 6, "loai": "dap_an", "loi_thoai": "Vậy xác suất bằng 12 phần 36, tức là 1 phần 3.", "noi_dung_man_hinh": []},
        {"so": 7, "loai": "ket_luan", "loi_thoai": "Chia theo số dư là đếm nhanh nhất!", "noi_dung_man_hinh": []},
    ],
    "khung4tang": {
        "de_ghim": [{"nhan": "9 thẻ: 1 → 9"}, {"nhan": "Rút 2 thẻ"}, {"nhan": "P = ?"}],
        # khuôn chung (lưới thẻ 3D) — không thể hiện việc chia 3 nhóm số dư
        "canh_3d_vector": {"khuon": "luoi_the_bi_xac_suat", "tham_so": {"vat": "the", "N": 9, "k": 2}},
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "9 thẻ, rút 2", "the": [{"loai": "chu", "noi_dung": "Thẻ 1 → 9, rút ngẫu nhiên 2"}]},
            {"canh": 2, "khi_noi": "Không gian mẫu", "nhan": "Phân tích", "tieu_de": "Không gian mẫu", "the": [{"loai": "cong_thuc", "dong": ["n(\\Omega) = C_9^2 = 36"]}]},
            {"canh": 3, "khi_noi": "Bẫy", "nhan": "Bẫy tư duy", "tieu_de": "Đếm tay dễ sót", "the": [{"loai": "chu", "noi_dung": "Chia theo số dư khi chia cho 3"}]},
            {"canh": 4, "khi_noi": "Dư 0 gồm", "nhan": "Phân nhóm", "tieu_de": "3 nhóm số dư", "the": [{"loai": "chu", "noi_dung": "Dư 0 | Dư 1 | Dư 2"}]},
            {"canh": 5, "khi_noi": "Tổng chia hết", "nhan": "Tính toán", "tieu_de": "Đếm cặp thuận lợi", "the": [{"loai": "cong_thuc", "dong": ["n(A) = C_3^2 + 3 \\cdot 3 = 12"]}]},
            {"canh": 6, "khi_noi": "Vậy xác suất", "nhan": "Đáp án", "tieu_de": "P = 1/3", "mau": "vang",
             "the": [{"loai": "cong_thuc", "chot": True, "dong": ["P = \\dfrac{12}{36} = \\dfrac{1}{3}"]}]},
        ],
        "tom_tat_3_buoc": [{"chien_thuat": "Không gian mẫu", "cong_thuc": "C_9^2 = 36"},
                           {"chien_thuat": "Chia 3 nhóm số dư", "cong_thuc": "0 \\mid 1 \\mid 2"},
                           {"chien_thuat": "Cặp thuận lợi", "cong_thuc": "3 + 9 = 12"}],
    },
}

hh = {
    "id": "HH261130-V1027-TT",
    "lop": "9",
    "mon": "HINH_PHANG",
    "luong": "hinh_hoc_thuan",
    "giong": "Charon",
    "gioi_tinh_giong": "nam",
    "chu_de_ngan": "TIẾP TUYẾN",
    "tieu_de": "Hai tiếp tuyến cắt nhau",
    "hook": "Vì sao bốn điểm M, A, O, B cùng nằm trên một đường tròn?",
    "hook_chu": "MAOB nội tiếp ?",
    "de_cho": ["Đường tròn (O), M nằm ngoài (O)", "Tiếp tuyến MA, MB (A, B là tiếp điểm)"],
    "can_tim": "Chứng minh tứ giác MAOB nội tiếp",
    "du_kien": [],
    "dap_an": "CM",
    "dap_an_cuoi": "CM",
    "bai_hoc_rut_ra": ["Tiếp tuyến vuông góc bán kính tại tiếp điểm", "Hai góc đối bù nhau thì tứ giác nội tiếp"],
    "de_bai": "Từ điểm M nằm ngoài đường tròn (O), kẻ hai tiếp tuyến MA, MB với đường tròn (A, B là tiếp điểm). Chứng minh tứ giác MAOB nội tiếp.",
    "hinh_phang_chuan": {
        "phien_ban": 1, "cap_lop": "lop_9", "nhan_lop": "TOÁN 9", "chuyen_muc": "HÌNH HỌC", "phu_de": "Ôn thi Tuyển sinh 10",
        "dieu_kien": [],
        "de_rut_gon": [{"tex": "M \\text{ nằm ngoài } (O)", "khi_noi": "Từ điểm M"},
                       {"tex": "\\text{Tiếp tuyến } MA,\\ MB", "khi_noi": "kẻ hai tiếp tuyến"}],
        "phep_dung": [
            {"id": "d1", "loai": "duong_tron", "tam": "O", "khi_noi": "đường tròn (O)"},
            {"id": "d2", "loai": "diem_ngoai", "ten": "M", "duong_tron": "(O)", "tham_so": {"goc": -90, "kc": 2.2}, "khi_noi": "Từ điểm M"},
            {"id": "d3", "loai": "tiep_tuyen", "tu": "M", "duong_tron": "(O)", "ten_tiep_diem": ["A", "B"], "khi_noi": "kẻ hai tiếp tuyến"},
            {"id": "d4", "loai": "doan_noi", "doan": "OA", "khi_noi": "bán kính OA"},
            {"id": "d5", "loai": "doan_noi", "doan": "OB", "khi_noi": "và OB"},
        ],
        "muc_tieu": {"tex": "MAOB \\text{ nội tiếp}", "khi_noi": "Chứng minh tứ giác", "to_do": ["M", "A", "O", "B"],
                     "menh_de": {"loai": "dong_vien", "diem": ["M", "A", "O", "B"]}},
        "trang_chung_minh": [
            {"tieu_de": "Tiếp tuyến vuông góc bán kính", "dong": [
                {"khi_noi": "Góc OAM", "tex": "\\mvang{\\angle OAM} = 90^\\circ", "menh_de": [{"loai": "goc_so_do", "goc": "OAM", "do": 90}],
                 "hanh_dong_hinh": [{"loai": "ky_hieu_vuong", "goc": "OAM", "mau": "vang"}]},
                {"khi_noi": "Góc OBM", "tex": "\\mvang{\\angle OBM} = 90^\\circ", "menh_de": [{"loai": "goc_so_do", "goc": "OBM", "do": 90}],
                 "hanh_dong_hinh": [{"loai": "ky_hieu_vuong", "goc": "OBM", "mau": "vang"}]}]},
            {"tieu_de": "Kết luận", "dong": [
                {"khi_noi": "Tổng hai góc đối", "tex": "\\angle OAM + \\angle OBM = 180^\\circ"},
                {"khi_noi": "Vậy tứ giác MAOB", "tex": "\\Rightarrow MAOB \\text{ nội tiếp}", "menh_de": [{"loai": "dong_vien", "diem": ["M", "A", "O", "B"]}],
                 "hanh_dong_hinh": [{"loai": "to_da_giac", "dinh": ["M", "A", "O", "B"], "mau": "ngoc"}]}]},
        ],
    },
    "canh": [
        {"so": 1, "loai": "mo_dau", "tieu_de_canh": "Đề bài", "giu_san_khau": False, "giong_doc": "hào hứng",
         "loi_thoai": "Hai tiếp tuyến cắt nhau, vì sao bốn điểm M, A, O, B cùng nằm trên một đường tròn?", "noi_dung_man_hinh": []},
        {"so": 2, "loai": "de_bai", "tieu_de_canh": "Đề bài", "giu_san_khau": True, "giong_doc": "rõ ràng",
         "loi_thoai": "Từ điểm M nằm ngoài đường tròn tâm O, kẻ hai tiếp tuyến MA và MB, với A, B là tiếp điểm.", "noi_dung_man_hinh": []},
        {"so": 3, "loai": "tinh_toan", "tieu_de_canh": "Tiếp tuyến vuông góc bán kính", "giu_san_khau": True, "giong_doc": "rõ ràng",
         "loi_thoai": "Góc OAM bằng chín mươi độ vì tiếp tuyến vuông góc bán kính. Góc OBM cũng bằng chín mươi độ.", "noi_dung_man_hinh": []},
        {"so": 4, "loai": "tinh_toan", "tieu_de_canh": "Kết luận", "giu_san_khau": True, "giong_doc": "rõ ràng",
         "loi_thoai": "Tổng hai góc đối bằng một trăm tám mươi độ. Vậy tứ giác MAOB nội tiếp.", "noi_dung_man_hinh": []},
        {"so": 5, "loai": "dap_an", "tieu_de_canh": "Đáp án", "giu_san_khau": True, "giong_doc": "chắc chắn",
         "loi_thoai": "Kết luận: tứ giác MAOB nội tiếp đường tròn đường kính MO.", "noi_dung_man_hinh": []},
        {"so": 6, "loai": "bai_hoc", "tieu_de_canh": "Bài học", "giu_san_khau": True, "giong_doc": "ấm áp",
         "loi_thoai": "Nhớ nhé: tiếp tuyến luôn vuông góc bán kính tại tiếp điểm.", "noi_dung_man_hinh": []},
    ],
}

for ten, kb in (("tru_kien_trai_phang", tru), ("xs_9the_chia3", xs9), ("hh_tiep_tuyen", hh)):
    with open(os.path.join(RA, ten + ".json"), "w", encoding="utf8") as f:
        json.dump(kb, f, ensure_ascii=False, indent=1)
    print("Đã ghi mau/v102_7/%s.json" % ten)
