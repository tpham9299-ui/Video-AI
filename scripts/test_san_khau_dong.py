"""v103 (Phần 1/2) — kiểm thử offline (0 API) 5 hạng mục sân khấu động + khóa toán/nhịp TT & VD:
  1. Schema `sanKhauDong`: phần tử khai báo, trạng thái theo bước, biên dịch sang lớp SVG Tầng 2.
  2. Cổng kiểm định: chặn sơ đồ chữ, hình đứng im, tràn khung, nhãn dài, nội dung cấm, path tương đối.
  3. Khóa đẳng thức T3 (chặn "S_2 = 100 dm^2 = 500/9 - 2000/81") + chuẩn ký hiệu xác suất + thẻ không rỗng / thử lại có phép thử.
  4. Đánh số bước liên tục 1..N + mốc bước bám âm thanh TTS thật của cảnh (không trễ 10 s).
  5. Tách phụ đề (S₀, 100 dm²) khỏi lời đọc TTS (S không, đề-xi-mét vuông) + chạy chuanbi.py --gia-lap đầu-cuối.
Chạy: python -X utf8 scripts/test_san_khau_dong.py
"""
import copy
import json
import os
import re
import subprocess
import sys
import tempfile

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(GOC, "scripts"))

import san_khau_dong as skd  # noqa: E402
import tu_sinh_svg  # noqa: E402
from khung4tang import toan_hien_thi as T  # noqa: E402

dat = hong = 0


def kiem(ten, dk, chi_tiet=""):
    global dat, hong
    if dk:
        dat += 1
        print("  ✓ " + ten)
    else:
        hong += 1
        print("  ✗ " + ten + ((" — " + str(chi_tiet)[:300]) if chi_tiet else ""))


def ma(loi):
    return [x.split(":")[0] for x in loi]


# ------------------------------------------------------------------ mẫu đặc tả (dữ liệu test, KHÔNG nằm trong mã sản xuất)
SK_LUOI = {"viewBox": [0, 0, 920, 500], "mo_ta": "Lưới 3×3 khoét 4 góc, đánh số 5 ô còn lại", "phan_tu": [
    {"loai": "grid", "id": "luoi", "x": 300, "y": 60, "w": 330, "h": 330, "hang": 3, "cot": 3, "o_khoet": [0, 2, 6, 8],
     "danh_so": True, "hienTuBuoc": 1, "gachBoOBuoc": [2], "nhanManhOBuoc": [4], "hieuUngVao": "draw"},
    {"loai": "line", "id": "canh", "x": 300, "y": 420, "x2": 630, "y2": 420, "nhan": "a = 30 cm", "hienTuBuoc": 1},
    {"loai": "arrow", "id": "mui", "x": 700, "y": 120, "x2": 640, "y2": 95, "nhan": "khoét", "hienTuBuoc": 2, "mau": "do"},
    {"loai": "rect", "id": "con_lai", "x": 410, "y": 60, "w": 110, "h": 330, "hienTuBuoc": 3, "mau": "vang", "nhanManhOBuoc": [3]},
    {"loai": "label", "id": "s", "x": 465, "y": 470, "nhan": "S₂ = 5 ô", "hienTuBuoc": 4}]}

SK_HOP = {"viewBox": [0, 0, 920, 500], "mo_ta": "3 hộp, mở 2 hộp", "phan_tu": [
    {"loai": "box_item", "id": "h1", "x": 80, "y": 140, "w": 200, "h": 200, "trang_thai": "dong", "bi": ["do", "do", "xanh"],
     "nhan": "Hộp 1", "hienTuBuoc": 1, "doiTrangThai": [{"buoc": 2, "trang_thai": "mo"}]},
    {"loai": "box_item", "id": "h2", "x": 360, "y": 140, "w": 200, "h": 200, "trang_thai": "dong", "bi": ["xanh", "vang"],
     "nhan": "Hộp 2", "hienTuBuoc": 1, "doiTrangThai": [{"buoc": 3, "trang_thai": "mo"}]},
    {"loai": "box_item", "id": "h3", "x": 640, "y": 140, "w": 200, "h": 200, "trang_thai": "dong", "nhan": "Hộp 3",
     "hienTuBuoc": 1, "gachBoOBuoc": [4]},
    {"loai": "label", "id": "p", "x": 460, "y": 450, "nhan": "P = ?", "hienTuBuoc": 4, "nhanManhOBuoc": [5]}]}

SK_CAY = {"viewBox": [0, 0, 920, 500], "phan_tu": [
    {"loai": "tree_node", "id": "goc", "x": 120, "y": 250, "nhan": "O", "hienTuBuoc": 1},
    {"loai": "tree_node", "id": "a", "x": 420, "y": 130, "cha": "goc", "xac_suat": "0,8", "nhan": "A", "hienTuBuoc": 2},
    {"loai": "tree_node", "id": "b", "x": 420, "y": 370, "cha": "goc", "xac_suat": "0,2", "nhan": "B", "hienTuBuoc": 2, "gachBoOBuoc": [4]},
    {"loai": "tree_node", "id": "aa", "x": 720, "y": 90, "cha": "a", "xac_suat": "0,8", "nhan": "AA", "hienTuBuoc": 3, "nhanManhOBuoc": [4]}]}

SK_SO_DO_CHU = {"phan_tu": [
    {"loai": "rect", "id": "o1", "x": 20, "y": 200, "w": 260, "h": 90, "nhan": "Hình vuông cạnh 30", "hienTuBuoc": 1},
    {"loai": "arrow", "id": "m1", "x": 285, "y": 245, "x2": 325, "y2": 245, "hienTuBuoc": 2},
    {"loai": "rect", "id": "o2", "x": 330, "y": 200, "w": 260, "h": 90, "nhan": "Khoét 4 góc vuông", "hienTuBuoc": 3},
    {"loai": "arrow", "id": "m2", "x": 595, "y": 245, "x2": 635, "y2": 245, "hienTuBuoc": 3},
    {"loai": "rect", "id": "o3", "x": 640, "y": 200, "w": 260, "h": 90, "nhan": "Mục tiêu: S = ?", "hienTuBuoc": 4}]}

print("1. Schema sanKhauDong + biên dịch lớp Tầng 2")
for ten, sk in (("lưới 3×3 khoét 4 góc", SK_LUOI), ("3 hộp mở 2", SK_HOP), ("cây xác suất", SK_CAY)):
    kiem("đặc tả hợp lệ: " + ten, skd.kiem_san_khau_dong(sk, 5) == [], skd.kiem_san_khau_dong(sk, 5))
lop_luoi = skd.dung_lop_san_khau_dong(SK_LUOI, 5)
kiem("lưới: >= 3 ảnh chụp theo bước, cùng nhóm 'skd'", len(lop_luoi) >= 3 and all(l["nhom"] == "skd" for l in lop_luoi), len(lop_luoi))
kiem("lưới: mọi lớp qua tu_sinh_svg.kiem_svg (không script / filter / tràn 800×540)", all(tu_sinh_svg.kiem_svg(l["svg"]) for l in lop_luoi))
co_chu = [float(x) for l in lop_luoi for x in re.findall(r'font-size="([\d.]+)"', l["svg"])]
kiem("chữ trên sân khấu >= 22 px", co_chu and min(co_chu) >= 22, co_chu[:5])
l2 = next(l for l in lop_luoi if l["buoc"] == 1)
kiem("lưới bước 2: 4 góc khoét tô đỏ + gạch chéo, số thứ tự 1..5 trên ô còn lại",
     l2["svg"].count('stroke-dasharray="8 6"') == 4 and all('>%d</text>' % k in l2["svg"] for k in range(1, 6)) and '>6</text>' not in l2["svg"])
kiem("lưới bước 1: chưa khoét (không ô đỏ đứt nét)", 'stroke-dasharray="8 6"' not in lop_luoi[0]["svg"])
lop_hop = skd.dung_lop_san_khau_dong(SK_HOP, 5)
kiem("3 hộp: đủ 3 box_item ở bước 1, hộp đóng có dấu '?'", lop_hop[0]["svg"].count('data-skd="h') == 3 and lop_hop[0]["svg"].count(">?</text>") == 3)
b2 = next(l for l in lop_hop if l["buoc"] == 1)
kiem("3 hộp bước 2: hộp 1 mở -> hiện 3 bi, 2 hộp còn đóng", b2["svg"].count("<circle") == 3 and b2["svg"].count(">?</text>") == 2)
kiem("3 hộp: >= 3 lần biến đổi (mở hộp 1, mở hộp 2, loại hộp 3, sáng P)", len(lop_hop) >= 4, [l["buoc"] for l in lop_hop])
buoc_gia = [{"t": 0.0}, {"t": 6.0}, {"t": 12.5}, {"t": 19.0}, {"t": 26.0}]
kb_gia = {"mon": "XAC_SUAT", "sanKhauDong": SK_HOP, "khung4tang": {"buoc": [{}] * 5}}
ts, ghi = skd.gan_san_khau_dong(kb_gia, buoc_gia, 5.0, 33.0)
kiem("gan_san_khau_dong: props tuSinh chiLopKichBan + sanKhauDong, lớp đầu hiện từ cảnh đề (t = 0)",
     ts and ts["chiLopKichBan"] and ts["sanKhauDong"] and ts["lop"][0]["t"] == 0.0 and ts["viewBox"] == "0 0 800 540", ghi)
kiem("gan_san_khau_dong: mốc lớp nằm trong khung thời gian bước của nó",
     ts and all(buoc_gia[l["buoc"]]["t"] - 1e-6 <= l["t"] < (buoc_gia[l["buoc"] + 1]["t"] if l["buoc"] + 1 < 5 else 33.0) for l in ts["lop"][1:]))

print("2. Cổng kiểm định sanKhauDong")
k = ma(skd.kiem_san_khau_dong(SK_SO_DO_CHU, 5))
kiem("chặn sơ đồ 3 khung chữ 'Hình vuông cạnh' -> 'Khoét 4 góc' -> 'Mục tiêu: ?'", "SKD_SO_DO_CHU" in k and "SKD_THIEU_HINH" in k, k)
dung_im = copy.deepcopy(SK_LUOI)
for p in dung_im["phan_tu"]:
    p["hienTuBuoc"], p["nhanManhOBuoc"], p["gachBoOBuoc"] = 1, [], []
kiem("chặn hình đứng yên từ đầu đến cuối (SKD_DUNG_IM)", "SKD_DUNG_IM" in ma(skd.kiem_san_khau_dong(dung_im, 5)))
it = {"phan_tu": SK_LUOI["phan_tu"][1:2] + [{"loai": "label", "id": "l", "x": 400, "y": 200, "nhan": "x", "hienTuBuoc": 2}]}
kiem("chặn < 4 phần tử hình trực quan (SKD_THIEU_HINH)", "SKD_THIEU_HINH" in ma(skd.kiem_san_khau_dong(it, 5)))
tran = copy.deepcopy(SK_HOP)
tran["phan_tu"][2]["x"] = 800
kiem("chặn tọa độ tràn khung 920×500 (SKD_TRAN_KHUNG)", "SKD_TRAN_KHUNG" in ma(skd.kiem_san_khau_dong(tran, 5)))
dai = copy.deepcopy(SK_HOP)
dai["phan_tu"][3]["nhan"] = "Xác suất cần tìm của biến cố A là bao nhiêu"
kiem("chặn nhãn > 24 ký tự (SKD_NHAN_DAI)", "SKD_NHAN_DAI" in ma(skd.kiem_san_khau_dong(dai, 5)))
cam = copy.deepcopy(SK_HOP)
cam["phan_tu"][0]["nhan"] = "<script>x</script>"
kiem("chặn nội dung cấm <script> (SKD_CAM)", "SKD_CAM" in ma(skd.kiem_san_khau_dong(cam, 5)))
mo = copy.deepcopy(SK_HOP)
mo["phan_tu"][1]["mau"] = "blur(4px)"
kiem("chặn blur trong thuộc tính (SKD_CAM)", "SKD_CAM" in ma(skd.kiem_san_khau_dong(mo, 5)))
pth = copy.deepcopy(SK_CAY)
pth["phan_tu"].append({"loai": "path", "id": "p", "d": "M 10 10 l 50 50", "hienTuBuoc": 1})
kiem("chặn path lệnh tương đối (SKD_PATH)", "SKD_PATH" in ma(skd.kiem_san_khau_dong(pth, 5)))
kiem("chặn mốc bước vượt số bước kịch bản (SKD_BUOC_VUOT)", "SKD_BUOC_VUOT" in ma(skd.kiem_san_khau_dong(SK_HOP, 3)))
kiem("đặc tả không đạt -> gan_san_khau_dong trả None (giữ sân khấu cũ, không render hình rác)",
     skd.gan_san_khau_dong({"sanKhauDong": SK_SO_DO_CHU}, buoc_gia, 5.0, 33.0)[0] is None)

print("3. Khóa đẳng thức T3 + ký hiệu xác suất + thẻ không rỗng")
sai = r"S_2 = 100 dm^2 = \frac{500}{9} - \frac{2000}{81}"
kiem("chặn 'S_2 = 100 dm^2 = 500/9 - 2000/81' (TOAN_DANG_THUC_SAI)", ma(T.kiem_chuoi_dang_thuc(sai)) == ["TOAN_DANG_THUC_SAI"])
kiem("chặn bản chữ thường '100 = 500/9 - 2000/81'", bool(T.kiem_chuoi_dang_thuc("100 = 500/9 - 2000/81")))
sua = T.sua_chuoi_dang_thuc(sai)
kiem("tự sửa: bỏ vế lệch, chuỗi còn lại nhất quán", not T.kiem_chuoi_dang_thuc(sua) and "100" not in sua, sua)
kiem("tự sửa theo đáp án: giữ vế khớp dap_an", T.sua_chuoi_dang_thuc(sai, "100 dm^2") == "S_2 = 100 dm^2")
dung = [r"S = \frac{1}{2} \cdot 6 \cdot 8 = 24 \text{ cm}^2", r"P = \frac{2}{3} \approx 0{,}67", r"V = 54\pi \approx 169{,}6 \text{ cm}^3",
        r"P(X \ge 1) = 1 - P(X = 0) = 1 - 0{,}25 = 0{,}75", "500.000 + 250.000 = 750.000 đồng", r"S_{\max} = \dfrac{1250}{3} \approx 416{,}67",
        "x = 3", r"n(\Omega) = C_{9}^{2} = 36", "2^{10} = 1024", "75% = 0,75"]
kiem("không báo nhầm 10 dòng đúng (phân số, ≈, π, %, nghìn, P(X = 0) trong ngoặc, biến)", all(not T.kiem_chuoi_dang_thuc(d) for d in dung),
     [d for d in dung if T.kiem_chuoi_dang_thuc(d)])
kiem("'P >= 1 = 1 - P(0)' -> 'P(X \\ge 1) = 1 - P(X = 0)'", T.chuan_ky_hieu_xac_suat("P >= 1 = 1 - P(0)") == r"P(X \ge 1) = 1 - P(X = 0)")
kiem("'P \\bar{A}' -> 'P(\\overline{A})'; P(A) giữ nguyên", T.chuan_ky_hieu_xac_suat(r"P(A) = 1 - P \bar{A}") == r"P(A) = 1 - P(\overline{A})")
buoc_t3 = [{"t": 0, "nhan": "Đề bài", "tieu_de": "Đọc đề", "the": [{"loai": "chu", "noi_dung": "Cho hình vuông"}]},
           {"t": 5, "nhan": "Tính", "tieu_de": "Diện tích", "the": [{"loai": "cong_thuc", "dong": [sai, "P >= 1 = 1 - P(0)"]}]},
           {"t": 10, "nhan": "Đáp án", "tieu_de": "Kết luận", "the": [{"loai": "cong_thuc", "dong": ["  "]}]},
           {"t": 15, "nhan": "Thử lại", "tieu_de": "Liệt kê kiểm tra", "the": [{"loai": "chu", "noi_dung": "Đúng!"}]}]
T.sua_the_t3(buoc_t3)
kiem("sửa thẻ T3 tại chỗ: hết đẳng thức lệch, ký hiệu xác suất chuẩn", not T.kiem_the_t3(buoc_t3) and r"P(X \ge 1)" in buoc_t3[1]["the"][0]["dong"][1])
ghi = T.bao_dam_the_buoc(buoc_t3, {"thu_lai": {"phep_thu": "5 \\cdot 5 = 25; 25 - 4 = 21"}}, j_dap=2, dap_an_hien="S = 21", t_cong_bo=11.0, tong=22)
kiem("bước ĐÁP ÁN rỗng -> có thẻ đáp số (không còn 'BƯỚC 5 ĐÁP ÁN' trống)",
     any(th.get("chot") and th["noi_dung"] == "S = 21" for th in buoc_t3[2]["the"]), buoc_t3[2]["the"])
kiem("bước 'Thử lại / Liệt kê' hiện phép thử số thật", any("25" in " ".join(th.get("dong") or []) for th in buoc_t3[3]["the"]), buoc_t3[3]["the"])
kiem("không bước nào còn T3 rỗng", all(b["the"] for b in buoc_t3))

print("4. Đánh số bước liên tục 1..N + mốc bám âm thanh TTS")
moc_loi = [0.0, 10.0, 9.5, 12.0, 12.05, 30.0]      # bước 2 bị kéo ngược trước bước 1, bước 4 lóe 0,05 s
moc = T.chot_moc_buoc(moc_loi, 40.0, 5.0)
kiem("mốc tăng nghiêm ngặt, mỗi bước >= 1,2 s", all(b - a >= 1.2 - 1e-6 for a, b in zip(moc, moc[1:])) and 40.0 - moc[-1] >= 1.2, moc)
kiem("số BƯỚC hiện trên T1 liên tục 1..N (không nhảy 1 -> 3 -> 4 -> 6)", T.so_buoc_hien_thi(moc, 40.0) == list(range(1, 7)), T.so_buoc_hien_thi(moc, 40.0))
kiem("mốc cũ lỗi (không chốt) đúng là nhảy cóc — test tái hiện được lỗi gốc", T.so_buoc_hien_thi(moc_loi, 40.0) != list(range(1, 7)))
dau, het = {1: 0.0, 2: 6.0, 3: 14.0, 4: 24.0}, {1: 6.0, 2: 14.0, 3: 24.0, 4: 34.0}
moc_tre = [0.0, 6.0, 25.0, 31.0]          # bước 3 bị chia đều / đẩy trễ 11 s so với lúc giọng đọc cảnh 3 bắt đầu
moc2 = T.chot_moc_buoc(moc_tre, 34.0, 6.0, [None, 2, 3, 4], dau, het, [True, False, False, False])
kiem("bước chưa khớp cụm lời kẹp về đầu âm thanh TTS của đúng cảnh (lệch <= 1,2 s, không trễ 10 s)",
     max(abs(x) for x in T.lech_tieng_hinh(moc2, [None, 2, 3, 4], dau)) <= 1.2, moc2)
moc3 = T.chot_moc_buoc([0.0, 8.0, 13.0, 21.0], 30.0, 4.0, [None, 2, 3, 4], {2: 5.0, 3: 9.0, 4: 14.0}, {2: 9.0, 3: 14.0, 4: 30.0},
                       [True, True, True, True], t_goc=[0.0, 5.2, 9.3, 14.1])
kiem("bước khớp lời bị giãn tối thiểu đẩy trễ -> trả về giây giọng đọc (t_goc)", abs(moc3[2] - 9.3) <= 1.2 and abs(moc3[3] - 14.1) <= 1.2, moc3)
nhieu = T.chot_moc_buoc([0.0] + [5.0] * 11, 14.0, 5.0)
kiem("quá nhiều bước cho thời lượng ngắn: vẫn tăng nghiêm ngặt, không bước nào lóe 0 s", all(b > a for a, b in zip(nhieu, nhieu[1:])) and nhieu[-1] < 14.0, nhieu)

print("5. Tách phụ đề khỏi lời đọc TTS")
import chuanbi  # noqa: E402
pd = chuanbi.hien_phu_de("Vậy S không bằng 100 đề-xi-mét vuông, còn S hai bằng 30 đề-xi-mét vuông")
kiem("phụ đề: 'S không' -> 'S₀', 'S hai' -> 'S₂', 'đề-xi-mét vuông' -> 'dm²'",
     "S₀" in pd and "S₂" in pd and "100 dm²" in pd and not re.search(r"S không|S hai|đề-xi-mét", pd), pd)
_pd2 = re.sub(r"\s", " ", chuanbi.hien_phu_de("S_2 = 100 dm^2"))
kiem("phụ đề: 'S_2 = 100 dm^2' -> 'S₂ = 100 dm²'", "S₂ = 100 dm²" in _pd2, _pd2)
doc = chuanbi.chuan_hoa_doc("S_0 bằng 100 dm², S₂ bằng 30 dm²")
kiem("TTS: 'S_0' / 'S₂' -> 'S không' / 'S hai', đơn vị đọc chữ", "S không" in doc and "S hai" in doc and "đề-xi-mét vuông" in doc and "₂" not in doc and "_" not in doc, doc)
kiem("phụ đề không biến chữ thường thành chỉ số ('Hai bạn', 'A hai lần' giữ nguyên)",
     T.phu_de_ky_hieu("Hai bạn chọn A hai lần") == "Hai bạn chọn A hai lần")

print("6. Đầu-cuối: chuanbi.py --gia-lap với sanKhauDong + thẻ đẳng thức lệch")
kb = json.load(open(os.path.join(GOC, "mau", "v102_6", "xs_thu_lai.json"), encoding="utf8"))
nb = len(kb["khung4tang"]["buoc"])
sk = copy.deepcopy(SK_HOP)
for p in sk["phan_tu"]:
    for k2 in ("nhanManhOBuoc", "gachBoOBuoc"):
        if p.get(k2):
            p[k2] = [min(nb, x) for x in p[k2]]
    for d in p.get("doiTrangThai") or []:
        d["buoc"] = min(nb, d["buoc"])
kb["sanKhauDong"] = sk
kb["khung4tang"]["buoc"][1].setdefault("the", []).append({"loai": "cong_thuc", "dong": ["100 = 500/9 - 2000/81"]})
kb["canh"][1]["loi_thoai"] = str(kb["canh"][1].get("loi_thoai") or "") + " Ta gọi S không là diện tích ban đầu, bằng 100 đề-xi-mét vuông."
with tempfile.TemporaryDirectory() as td:
    tep = os.path.join(td, "kb.json")
    json.dump(kb, open(tep, "w", encoding="utf8"), ensure_ascii=False)
    ra = os.path.join(td, "props.json")
    kq = subprocess.run([sys.executable, "-X", "utf8", os.path.join(GOC, "scripts", "chuanbi.py"), tep, "--gia-lap", "--props-ra", ra],
                        cwd=GOC, capture_output=True, text=True, encoding="utf8", errors="replace", timeout=300)
    ok = kq.returncode == 0 and os.path.isfile(ra)
    kiem("chuanbi.py chạy xong (mã 0)", ok, (kq.stdout or "")[-400:] + (kq.stderr or "")[-600:])
    if ok:
        props = json.load(open(ra, encoding="utf8"))
        k4 = props.get("khung4tang") or {}
        tsp = k4.get("tuSinh") or {}
        kiem("Tầng 2 dựng từ sanKhauDong (ưu tiên trên sân khấu mẫu cứng)", tsp.get("sanKhauDong") and len(tsp.get("lop") or []) >= 3 and not k4.get("sanKhau"),
             {k: v for k, v in tsp.items() if k != "lop"})
        mb = [b["t"] for b in k4.get("buoc") or []]
        kiem("mốc bước props tăng nghiêm ngặt (số bước hiện liên tục)", all(b - a >= 1.2 - 1e-6 for a, b in zip(mb, mb[1:])), mb)
        kiem("thẻ T3 không còn đẳng thức lệch", not T.kiem_the_t3(k4.get("buoc")), T.kiem_the_t3(k4.get("buoc")))
        kiem("không bước nào T3 rỗng", all(b.get("the") for b in k4.get("buoc") or []))
        cau = [c2["text"] for c in props.get("canh") or [] for c2 in c.get("cau") or []]
        kiem("phụ đề props: có 'S₀' / '100 dm²', không có 'S không' / 'đề-xi-mét'",
             any("S₀" in x for x in cau) and any("dm²" in x for x in cau) and not any(re.search(r"S không|đề-xi-mét", x) for x in cau),
             [x for x in cau if "S" in x][:4])

print("\nKẾT QUẢ: %d đạt, %d hỏng" % (dat, hong))
sys.exit(1 if hong else 0)
