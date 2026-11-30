#!/usr/bin/env python3
"""v102.6 — sinh 2 mẫu nghiệm thu tái hiện lỗi thật 30/11 (chạy: python -X utf8 scripts/tao_mau_v102_6.py):
  mau/v102_6/rao_vuon_bo_song.json  (TT261130-002750-0: rào vườn sát bờ sông + 1 vách; T2 từng là khối hộp 3D, 2 thẻ đáp số trùng
                                     "416,6667", thiếu ghim đề, bước Tính toán chỉ "x = 50/3")
  mau/v102_6/xs_thu_lai.json        (VD261130-081208-0: bước Tính toán thẻ hẹn muộn -> T3 trống, bước Đáp án trống, thẻ ĐÁP ÁN rơi
                                     sang bước Thử lại, Outro kẹt nhãn "Thử lại")
"""
import json
import os

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RA = os.path.join(GOC, "mau", "v102_6")
os.makedirs(RA, exist_ok=True)

rao_vuon = {
    "id": "TT261130-V1026-RAO",
    "mon": "THUC_TE",
    "luong": "thuc_te_xac_suat",
    "lop": "10",
    "tieu_de": "Rào vườn sát bờ sông lớn nhất",
    "chu_de": "Hàm số bậc hai và tối ưu",
    "chu_de_ngan": "HÀM SỐ BẬC HAI VÀ TỐI ƯU",
    "cau_hook": "RÀO VƯỜN SÁT BỜ SÔNG, DIỆN TÍCH LỚN NHẤT BAO NHIÊU NẾU CHỈ CÓ 100 MÉT LƯỚI VÀ MỘT VÁCH NGĂN Ở GIỮA",
    "de_bai": "Bác An dùng 100 m lưới để rào một mảnh vườn hình chữ nhật sát bờ sông (cạnh sát sông không rào), có một vách ngăn "
              "vuông góc với bờ chia đôi vườn. Tìm diện tích lớn nhất của mảnh vườn.",
    "dap_an_cuoi": "416,6667",
    "cta": "Bình luận nếu bạn đếm đúng số đoạn rào nhé!",
    "canh": [
        {"so": 1, "loai": "de_bai", "loi_thoai": "Bác An có 100m lưới, rào vườn sát bờ sông và thêm một vách ngăn. Diện tích lớn nhất là bao nhiêu?",
         "noi_dung_man_hinh": []},
        {"so": 2, "loai": "tinh_toan", "loi_thoai": "Gọi x là cạnh vuông góc bờ. Có ba đoạn x gồm cả vách, và một đoạn y song song bờ.",
         "noi_dung_man_hinh": ["3x + y = 100"]},
        {"so": 3, "loai": "tinh_toan", "loi_thoai": "Suy ra y bằng 100 trừ 3x, diện tích S bằng x nhân y.",
         "noi_dung_man_hinh": ["S(x) = x(100 - 3x)"]},
        {"so": 4, "loai": "tinh_toan", "loi_thoai": "Đỉnh parabol tại x bằng 50 phần 3, thay vào S ta được khoảng 416,6667m².",
         "noi_dung_man_hinh": ["x = \\dfrac{50}{3}"]},
        {"so": 5, "loai": "dap_an", "loi_thoai": "Vậy diện tích lớn nhất là 416,6667m², khi x bằng 50 phần 3 mét.", "noi_dung_man_hinh": []},
        {"so": 6, "loai": "thu_lai", "loi_thoai": "Thử lại: ba đoạn 50 phần 3 là 50m, cộng y bằng 50m, đúng 100m lưới.",
         "noi_dung_man_hinh": ["3 \\cdot \\dfrac{50}{3} + 50 = 100"]},
        {"so": 7, "loai": "ket_luan", "loi_thoai": "Đếm đúng số đoạn rào là thắng nửa bài!", "noi_dung_man_hinh": []},
    ],
    "khung4tang": {
        # cố ý KHÔNG có de_ghim (lỗi thiếu thanh ghim đề) và KHÔNG có tu_sinh; canh_3d_vector là khối hộp 3D (sai ngữ nghĩa)
        "canh_3d_vector": {"doi_tuong": [{"id": "vuon", "loai": "hinh_hop", "tam": [0, 0, 0], "kich_thuoc": [3, 2, 0.4], "mau": "cyan"}],
                           "buoc": [{"khi_noi": "rào vườn"}]},
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "100 m lưới, 1 vách ngăn", "the": [{"loai": "chu", "noi_dung": "Rào 3 cạnh + 1 vách, cạnh sát sông bỏ trống"}]},
            {"canh": 2, "khi_noi": "Gọi x là cạnh", "nhan": "Đặt ẩn", "tieu_de": "Đếm đoạn rào", "the": [{"loai": "cong_thuc", "dong": ["3x + y = 100"]}]},
            {"canh": 3, "khi_noi": "diện tích S bằng", "nhan": "Lập hàm", "tieu_de": "Hàm diện tích", "the": [{"loai": "cong_thuc", "dong": ["S(x) = x(100 - 3x)"]}]},
            {"canh": 4, "khi_noi": "Đỉnh parabol", "nhan": "Tính toán", "tieu_de": "Đỉnh parabol", "the": [{"loai": "cong_thuc", "dong": ["x = \\dfrac{50}{3}"]}]},
            {"canh": 5, "khi_noi": "Vậy diện tích lớn nhất", "nhan": "Đáp án", "tieu_de": "Diện tích lớn nhất", "mau": "vang",
             "the": [{"loai": "cong_thuc", "chot": True, "dong": ["\\text{Đáp số: } 416{,}6667"]},
                     {"loai": "chu", "nhan": "Đáp số", "noi_dung": "416,6667"}]},
            {"canh": 6, "khi_noi": "Thử lại", "nhan": "Thử lại", "tieu_de": "Đủ 100 m lưới?", "the": [{"loai": "cong_thuc", "dong": ["3 \\cdot \\dfrac{50}{3} + 50 = 100"]}]},
        ],
        "tom_tat_3_buoc": [{"chien_thuat": "Đếm đúng số đoạn rào", "cong_thuc": "3x + y = 100"},
                           {"chien_thuat": "Lập hàm diện tích bậc hai", "cong_thuc": "S(x) = x(100 - 3x)"},
                           {"chien_thuat": "Tìm giá trị lớn nhất của diện tích tại đỉnh", "cong_thuc": "S_{\\max} \\approx 416{,}67"}],
    },
}

xs = {
    "id": "VD261130-V1026-XS",
    "mon": "XAC_SUAT",
    "luong": "thuc_te_xac_suat",
    "lop": "10",
    "tieu_de": "Tổng hai xúc xắc chia hết cho 3",
    "chu_de": "Xác suất cổ điển",
    "chu_de_ngan": "XÁC SUẤT CỔ ĐIỂN",
    "cau_hook": "BẪY CHIA TRƯỜNG HỢP: XÁC SUẤT TỔNG CHIA HẾT CHO 3 LÀ BAO NHIÊU KHI GIEO HAI CON XÚC XẮC CÂN ĐỐI",
    "de_bai": "Gieo đồng thời hai con xúc xắc cân đối. Tính xác suất để tổng số chấm xuất hiện chia hết cho 3.",
    "dap_an_cuoi": "1/3",
    "canh": [
        {"so": 1, "loai": "de_bai", "loi_thoai": "Gieo hai xúc xắc, tổng chia hết cho 3 có dễ không?", "noi_dung_man_hinh": []},
        {"so": 2, "loai": "tinh_toan", "loi_thoai": "Không gian mẫu có 6 nhân 6 bằng 36 kết quả.", "noi_dung_man_hinh": ["n(\\Omega) = 36"]},
        {"so": 3, "loai": "tinh_toan", "loi_thoai": "Tổng chia hết cho 3 là 3, 6, 9 hoặc 12. Ta đếm lần lượt từng tổng, tổng 3 có 2 cách, tổng 6 có 5 cách, "
                                                    "tổng 9 có 4 cách, tổng 12 có 1 cách, cộng lại là 12 cách.", "noi_dung_man_hinh": ["n(A) = 2 + 5 + 4 + 1 = 12"]},
        {"so": 4, "loai": "dap_an", "loi_thoai": "Vậy xác suất bằng 12 phần 36, tức là 1 phần 3.", "noi_dung_man_hinh": []},
        {"so": 5, "loai": "thu_lai", "loi_thoai": "Thử lại: cứ 3 tổng liên tiếp có đúng 1 tổng chia hết cho 3, hợp lý.", "noi_dung_man_hinh": []},
        {"so": 6, "loai": "ket_luan", "loi_thoai": "Lưu lại mẹo đếm theo tổng nhé!", "noi_dung_man_hinh": []},
    ],
    "khung4tang": {
        "de_ghim": [{"id": "n", "nhan": "2 \\text{ xúc xắc}"}, {"id": "p", "nhan": "P(A) = ?"}],
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "Tổng chia hết cho 3", "the": [{"loai": "chu", "noi_dung": "Gieo 2 xúc xắc cân đối"}]},
            {"canh": 2, "khi_noi": "Không gian mẫu", "nhan": "Phân tích", "tieu_de": "Không gian mẫu", "the": [{"loai": "cong_thuc", "dong": ["n(\\Omega) = 6 \\cdot 6 = 36"]}]},
            # thẻ duy nhất hẹn ở cụm CUỐI lời đọc (cộng lại là 12 cách) -> trước đây T3 trống ~10 s
            {"canh": 3, "khi_noi": "Tổng chia hết cho 3", "nhan": "Tính toán", "tieu_de": "Đếm theo từng tổng",
             "the": [{"loai": "cong_thuc", "khi_noi": "cộng lại là 12 cách", "dong": ["n(A) = 2 + 5 + 4 + 1 = 12"]}]},
            # bước Đáp án KHÔNG có thẻ (lỗi gốc: thẻ "1 · ĐÁP ÁN" bị đẩy sang bước Thử lại)
            {"canh": 4, "khi_noi": "Vậy xác suất bằng", "nhan": "Đáp án", "tieu_de": "Xác suất cần tìm", "the": []},
            {"canh": 5, "khi_noi": "Thử lại", "nhan": "Thử lại", "tieu_de": "Kiểm tra nhanh", "the": [{"loai": "cong_thuc", "dong": ["P(A) = \\dfrac{12}{36} = \\dfrac{1}{3}"]}]},
        ],
        "tom_tat_3_buoc": [{"chien_thuat": "Đếm không gian mẫu", "cong_thuc": "n(\\Omega) = 36"},
                           {"chien_thuat": "Đếm theo từng tổng chia hết cho 3", "cong_thuc": "n(A) = 12"},
                           {"chien_thuat": "Tính xác suất cố định theo công thức", "cong_thuc": "P(A) = \\dfrac{1}{3}"}],
    },
}

for kb in (rao_vuon, xs):
    kb["tom_tat_3_buoc"] = kb["khung4tang"].pop("tom_tat_3_buoc")
for ten, kb in (("rao_vuon_bo_song.json", rao_vuon), ("xs_thu_lai.json", xs)):
    with open(os.path.join(RA, ten), "w", encoding="utf8") as f:
        json.dump(kb, f, ensure_ascii=False, indent=1)
    print("Đã ghi", os.path.join("mau", "v102_6", ten))
