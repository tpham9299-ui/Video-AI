"""v103 (Phần 2/2) — QA trực quan Sân khấu động toàn chiều rộng trên 2 bài từng lỗi (video_1 / video_2).

Dữ liệu QA (KHÔNG nằm trong logic sản xuất) ghi vào mau/qa_sankhaudong/*.json, chạy chuanbi.py --gia-lap ra props,
rồi chụp 6 ảnh PNG (scale 1) vào out/qa_sankhaudong/ bằng scripts/qa_chup_khung.mjs:
  Bài 1 (XS 3 hộp mở 2):  xs_b1_mo_2_hop.png | xs_b3_bien_co_doi.png | xs_outro.png
  Bài 2 (TT khoét góc):   tt_b1_khoet_4_goc.png | tt_b2_danh_so.png | tt_b3_khoet_20_goc.png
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
        _canh(1, "de_bai", "Có ba hộp, mỗi hộp một thẻ xanh một thẻ đỏ. Mở hai hộp, khả năng có thẻ xanh là bao nhiêu?"),
        _canh(2, "phan_tich", "Ta mở hai hộp, mỗi hộp rút một thẻ, nên có hai nhân hai bằng bốn kết quả.", ["n(\\Omega) = 4"]),
        _canh(3, "tinh_toan", "Biến cố đối là cả hai thẻ đều đỏ, chỉ có một trường hợp trong bốn.", ["P(\\bar{A}) = 1/4"]),
        _canh(4, "dap_an", "Vậy xác suất có ít nhất một thẻ xanh bằng một trừ một phần tư, tức ba phần tư.", ["P(A) = 3/4"]),
        _canh(5, "thu_lai", "Thử lại: ba cặp có thẻ xanh trên bốn cặp, đúng ba phần tư.", ["3/4"]),
        _canh(6, "ket_luan", "Nhớ mẹo biến cố đối khi gặp chữ ít nhất nhé!"),
    ]
    kb["khung4tang"] = {
        "de_ghim": [{"id": "n", "nhan": "3 \\text{ hộp, mở 2}"}, {"id": "p", "nhan": "P(A) = ?"}],
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "3 hộp, mở 2 hộp", "the": [{"loai": "chu", "noi_dung": "Mỗi hộp: 1 xanh, 1 đỏ"}]},
            {"canh": 2, "khi_noi": "Ta mở hai hộp", "nhan": "Phân tích", "tieu_de": "Mở 2 hộp, rút mỗi hộp 1 thẻ",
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
        _canh(1, "de_bai", "Tấm bìa vuông cạnh mười đề-xi-mét, khoét góc hai lần thì còn lại bao nhiêu?"),
        _canh(2, "phan_tich", "Chia tấm bìa thành chín ô và khoét bỏ bốn ô ở góc.", ["S_0 = 100"]),
        _canh(3, "phan_tich", "Còn lại năm ô, đánh số từ một đến năm, tức năm phần chín diện tích.", ["S_1 = 5/9 S_0"]),
        _canh(4, "tinh_toan", "Mỗi ô còn lại lại chia chín phần nhỏ hơn.", []),
        _canh(5, "tinh_toan", "Khoét tiếp hai mươi góc tí hon, diện tích nhân thêm năm phần chín.", ["S_2 = (5/9)^2 S_0"]),
        _canh(6, "dap_an", "Vậy diện tích còn lại là hai nghìn năm trăm phần tám mươi mốt đề-xi-mét vuông.", ["2500/81"]),
    ]
    kb["khung4tang"] = {
        "de_ghim": [{"id": "a", "nhan": "a = 10\\text{ dm}"}, {"id": "s", "nhan": "S_2 = ?"}],
        "buoc": [
            {"canh": 1, "nhan": "Đề bài", "tieu_de": "Hình vuông cạnh 10 dm", "the": [{"loai": "chu", "noi_dung": "Chia 9 ô, khoét góc 2 lần"}]},
            {"canh": 2, "khi_noi": "khoét bỏ bốn ô", "nhan": "Phân tích", "tieu_de": "Khoét 4 góc",
             "the": [{"loai": "cong_thuc", "dong": ["S_0 = 10^2 = 100\\text{ dm}^2"]}]},
            {"canh": 3, "khi_noi": "Còn lại năm ô", "nhan": "Phân tích", "tieu_de": "Còn 5 hình vuông",
             "the": [{"loai": "cong_thuc", "dong": ["S_1 = \\dfrac{5}{9} S_0"]}]},
            {"canh": 4, "khi_noi": "lại chia chín", "nhan": "Tính toán", "tieu_de": "Chia nhỏ 5 hình vuông",
             "the": [{"loai": "chu", "noi_dung": "Mỗi ô chia tiếp 9 phần"}]},
            {"canh": 5, "khi_noi": "hai mươi góc", "nhan": "Tính toán", "tieu_de": "Khoét tiếp 20 góc",
             "the": [{"loai": "cong_thuc", "dong": ["S_2 = \\left(\\dfrac{5}{9}\\right)^2 S_0"]}]},
            {"canh": 6, "khi_noi": "Vậy diện tích", "nhan": "Đáp án", "tieu_de": "Diện tích còn lại",
             "the": [{"loai": "cong_thuc", "dong": ["S_2 = \\dfrac{2500}{81} \\approx 30{,}86\\text{ dm}^2"], "chot": True}]},
        ],
    }
    x0, y0, c = 310, 40, 100
    phan_tu = [
        {"loai": "grid", "id": "luoi", "x": x0, "y": y0, "w": 3 * c, "h": 3 * c, "hang": 3, "cot": 3, "o_khoet": [0, 2, 6, 8],
         "danh_so": True, "danhSoTuBuoc": 3, "hienTuBuoc": 1, "gachBoOBuoc": [2], "nhanManhOBuoc": [3], "anTuBuoc": 4, "hieuUngVao": "draw"},
        {"loai": "line", "id": "canh", "x": x0, "y": 370, "x2": x0 + 3 * c, "y2": 370, "nhan": "10 dm", "hienTuBuoc": 1},
        {"loai": "arrow", "id": "mui", "x": 720, "y": 60, "x2": 625, "y2": 70, "nhan": "khoét 4 góc", "mau": "do", "hienTuBuoc": 2, "anTuBuoc": 3},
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
    for ten, p in (("xs", p_xs), ("tt", p_tt)):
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
