"""v104 — kiểm thử khóa 1 phong cách DUY NHẤT `SanKhauDong` Tactile 2.5D cho THUC_TE & XAC_SUAT (0 API, không render).

  1. Cổng kiểm định: đủ 6 mô hình thực tế (land_fence, cylinder_tank, arch_bridge, route_motion, chart_25d, dim_line),
     luật xe ngoài đề (SKD_XE_NGOAI_DE) + cấm khối hộp cho bài tài chính (SKD_HOP_TAI_CHINH).
  2. Tự cứu 0-API `du_phong_t2.dung_san_khau_dong_du_phong`: đúng dạng đề, qua cổng, 0 người que, xe chỉ khi đề có xe.
  3. `la_bai_khoa_skd`: bài mới TT / VD (cờ tuyen_t2) khóa tuyến; Hình học / -10P / kịch bản lưu trữ cũ không cờ giữ đường cũ.
  4. `cuu_kb_t2` (mọi đường tự cứu): bài khóa tuyến -> sanKhauDong (không tu_sinh), giữ đặc tả Gemini hợp lệ.
  5. chuanbi.py --gia-lap: bài TT + VD khóa tuyến KHÔNG có đặc tả -> props chỉ có tuSinh.dacTa (không sanKhau / canh3dv).
  6. Nguồn TS / schema: đủ 6 loại, 0 blur, 0 Math.random; phụ đề chữ số (5 ô, từ 1 đến 5, mở 2 hộp).
Chạy: python -X utf8 scripts/test_skd_hop_nhat.py
"""
import copy
import json
import os
import re
import subprocess
import sys

GOC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(GOC, "scripts"))
import du_phong_t2 as dp   # noqa: E402
import san_khau_dong as skd   # noqa: E402

dat = hong = 0


def kiem(dk, ten, chi_tiet=""):
    global dat, hong
    if dk:
        dat += 1
        print("  ✓ " + ten)
    else:
        hong += 1
        print("  ✗ " + ten + (" — " + str(chi_tiet)[:300] if chi_tiet else ""))


def ma(loi):
    return sorted({x.split(":")[0] for x in loi})


def kb_mau(mon, de, n=4, **kw):
    return dict({"mon": mon, "de_bai": de, "tuyen_t2": "san_khau_dong",
                 "khung4tang": {"buoc": [{"nhan": "B%d" % (i + 1), "tieu_de": "Bước %d" % (i + 1)} for i in range(n)]}}, **kw)


DE = {
    "land_fence": ("THUC_TE", "Bác An có 120 m lưới rào một mảnh vườn hình chữ nhật ven sông, không rào phía bờ sông. Tìm diện tích lớn nhất."),
    "cylinder_tank": ("THUC_TE", "Một bể nước hình trụ cao 2 m đang chứa nước, bơm thêm thì mực nước dâng bao nhiêu?"),
    "arch_bridge": ("THUC_TE", "Một cổng vòm hình parabol rộng 8 m, cao 6 m. Tính chiều cao tại điểm cách chân 1 m."),
    "route_motion": ("THUC_TE", "Hai ô tô xuất phát cùng lúc từ A và B với vận tốc 40 km/h và 60 km/h. Khi nào gặp nhau?"),
    "grid": ("THUC_TE", "Tấm bìa hình vuông cạnh 10 dm chia thành 9 ô bằng nhau rồi khoét 4 góc. Tính diện tích còn lại."),
    "chart_cot": ("THUC_TE", "Gửi tiết kiệm 100 triệu đồng với lãi suất 6% mỗi năm theo hình thức lãi kép. Sau 5 năm được bao nhiêu?"),
    "chart_duong": ("THUC_TE", "Một xưởng sản xuất x sản phẩm mỗi ngày, tìm x để lợi ích lớn nhất."),
    "box_item": ("XAC_SUAT", "Có 3 hộp, mỗi hộp chứa 2 bi đỏ và 1 bi xanh. Lấy ngẫu nhiên mỗi hộp 1 bi."),
}

print("1. Cổng kiểm định — 6 mô hình thực tế + luật xe / hộp tài chính")
kiem(set(skd.LOAI_MO_HINH) == {"land_fence", "cylinder_tank", "arch_bridge", "route_motion", "chart_25d", "dim_line"} and set(skd.LOAI_MO_HINH) <= set(skd.LOAI),
     "LOAI có đủ 6 mô hình thực tế mới (ngoài 10 loại gốc)")
mo_hinh = {"phan_tu": [
    {"loai": "land_fence", "id": "v", "x": 100, "y": 120, "w": 300, "h": 180, "canhRao": ["trai", "duoi", "phai"], "boSong": "tren", "hienTuBuoc": 1, "nhanManhOBuoc": [1, 3]},
    {"loai": "cylinder_tank", "id": "b", "x": 460, "y": 60, "w": 160, "h": 260, "mucNuoc": 0.3, "doiMucNuoc": [{"buoc": 2, "muc": 0.7}]},
    {"loai": "arch_bridge", "id": "c", "x": 650, "y": 80, "w": 240, "h": 160, "kieuVom": "parabol", "trucDoiXung": True},
    {"loai": "route_motion", "id": "r", "diem": [100, 420, 400, 380, 800, 430], "nhanMoc": ["A", "", "B"], "loaiPhuongTien": "tau", "doiViTri": [{"buoc": 3, "vi_tri": 1}]},
    {"loai": "chart_25d", "id": "k", "x": 650, "y": 260, "w": 240, "h": 140, "kieuBieuDo": "cot", "giaTri": [1, 2, 3]},
    {"loai": "dim_line", "id": "d", "x": 100, "y": 300, "x2": 400, "y2": 300, "lech": 30, "nhan": "y"},
]}
loi_mh = skd.kiem_san_khau_dong(mo_hinh, 3, "Ca nô xuôi dòng, bể nước, cổng vòm, mảnh vườn ven sông.")
kiem(not loi_mh, "6 mô hình thực tế qua cổng (đủ hình, đủ 3 bước đổi nhờ doiMucNuoc / doiViTri / nhanManh)", loi_mh)
kiem(skd._trong_so_truc_quan(mo_hinh["phan_tu"][5]) == 0 and skd._trong_so_truc_quan(mo_hinh["phan_tu"][0]) == 4,
     "trọng số: dim_line = 0 (chú thích), land_fence = 4 (mô hình ghép)")
song = skd._hop(mo_hinh["phan_tu"][0])
kiem(song[1] == 120 - skd.SONG_DAY, "land_fence boSong 'tren': dải sông tính vào hộp bao (kiểm tràn khung đúng)", song)
xe = copy.deepcopy(mo_hinh)
xe["phan_tu"][3]["loaiPhuongTien"] = "xe"
kiem("SKD_XE_NGOAI_DE" in ma(skd.kiem_san_khau_dong(xe, 3, "Một ca nô xuôi dòng từ bến A đến bến B.")), "route_motion vẽ xe khi đề KHÔNG có xe -> SKD_XE_NGOAI_DE")
kiem("SKD_XE_NGOAI_DE" not in ma(skd.kiem_san_khau_dong(xe, 3, "Một ô tô chạy với vận tốc 50 km/h.")), "đề có ô tô -> được vẽ xe")
hop_tc = {"phan_tu": [{"loai": "box_item", "id": "h%d" % i, "x": 100 + 200 * i, "y": 100, "w": 150, "h": 200, "hienTuBuoc": i + 1, "nhanManhOBuoc": [3]} for i in range(3)]}
kiem("SKD_HOP_TAI_CHINH" in ma(skd.kiem_san_khau_dong(hop_tc, 3, "Gửi ngân hàng 100 triệu, lãi suất 7% mỗi năm.")), "khối hộp trong bài tài chính -> SKD_HOP_TAI_CHINH")
kiem("SKD_HOP_TAI_CHINH" not in ma(skd.kiem_san_khau_dong(hop_tc, 3, "Có 3 hộp bi, chọn ngẫu nhiên.")), "bài hộp bi (không tài chính) -> hợp lệ")
tran = copy.deepcopy(mo_hinh)
tran["phan_tu"][0]["y"] = 20
kiem("SKD_TRAN_KHUNG" in ma(skd.kiem_san_khau_dong(tran, 3)), "land_fence có sông tràn mép trên khung -> SKD_TRAN_KHUNG")

print("2. Tự cứu 0-API chuẩn sanKhauDong theo dạng đề")
for dang, (mon, de) in DE.items():
    kb = kb_mau(mon, de)
    sk = dp.dung_san_khau_dong_du_phong(kb)
    loi = skd.kiem_san_khau_dong(sk, 4, skd.de_bai_kb(kb))
    loai = {p["loai"] for p in sk["phan_tu"]}
    mong = {"chart_cot": "chart_25d", "chart_duong": "chart_25d"}.get(dang, dang)
    kiem(sk["dang"] == dang and mong in loai and not loi, "%s: dạng đúng, có %s, qua cổng" % (dang, mong), (sk["dang"], loi))
    s_json = json.dumps(sk, ensure_ascii=False)
    kiem(not re.search(r"nguoi_que|người que|stick", s_json), "%s: 0 người que" % dang)
rm = dp.dung_san_khau_dong_du_phong(kb_mau("THUC_TE", DE["route_motion"][1]))
kiem([p["loaiPhuongTien"] for p in rm["phan_tu"] if p["loai"] == "route_motion"] == ["xe"], "đề ô tô -> phương tiện 'xe'")
tau = dp.dung_san_khau_dong_du_phong(kb_mau("THUC_TE", "Một ca nô xuôi dòng từ bến A đến bến B mất 2 giờ, tính vận tốc dòng nước."))
kiem([p["loaiPhuongTien"] for p in tau["phan_tu"] if p["loai"] == "route_motion"] == ["tau"], "đề ca nô (không xe) -> 'tau', KHÔNG vẽ xe")
vuon_k = dp.dung_san_khau_dong_du_phong(kb_mau("THUC_TE", "Rào một mảnh vườn hình chữ nhật bằng 40 m lưới, tìm diện tích lớn nhất."))
kiem(vuon_k["phan_tu"][0]["boSong"] == "khong" and len(vuon_k["phan_tu"][0]["canhRao"]) == 4, "vườn không giáp sông -> rào đủ 4 cạnh, không dải sông")
tc = dp.dung_san_khau_dong_du_phong(kb_mau("THUC_TE", DE["chart_cot"][1]))
kiem(not any(p["loai"] == "box_item" for p in tc["phan_tu"]), "bài tài chính: KHÔNG khối hộp (chart_25d)")
n2 = kb_mau("XAC_SUAT", "Rút 2 thẻ từ 2 túi, mỗi túi có thẻ đỏ và thẻ xanh.", n=2)
kq2 = dp.cuu_kb_skd(n2)
kiem(kq2.get("ok") and len(n2["khung4tang"]["buoc"]) >= 3 and skd.co_skd_hop_le(n2), "kịch bản < 3 bước -> tự bổ sung đủ 3 bước rồi gắn sanKhauDong hợp lệ", kq2)

print("3. Khóa tuyến la_bai_khoa_skd")
kiem(skd.la_bai_khoa_skd({"mon": "THUC_TE", "tuyen_t2": "san_khau_dong"}) and skd.la_bai_khoa_skd({"mon": "XAC_SUAT", "sanKhauDong": {"phan_tu": []}}),
     "TT / VD có cờ tuyen_t2 hoặc đặc tả -> khóa tuyến SanKhauDong")
kiem(not skd.la_bai_khoa_skd({"mon": "THUC_TE"}), "kịch bản lưu trữ cũ (không cờ) -> giữ đường cũ (tương thích CI)")
kiem(not skd.la_bai_khoa_skd({"mon": "THUC_TE", "tuyen_t2": "san_khau_dong", "hinh_phang_chuan": {"a": 1}})
     and not skd.la_bai_khoa_skd({"mon": "XAC_SUAT", "tuyen_t2": "san_khau_dong", "id": "VD1-10P"})
     and not skd.la_bai_khoa_skd({"mon": "HINH_HOC", "tuyen_t2": "san_khau_dong"}), "Hình học / -10P không bao giờ khóa tuyến SKD")
os.environ["SAN_KHAU_DONG"] = "TAT"
kiem(not skd.la_bai_khoa_skd({"mon": "THUC_TE", "tuyen_t2": "san_khau_dong"}), "env SAN_KHAU_DONG=TAT tắt khóa tuyến")
del os.environ["SAN_KHAU_DONG"]

print("4. Mọi đường tự cứu (cuu_kb_t2) của bài khóa tuyến -> sanKhauDong")
kb = kb_mau("THUC_TE", DE["land_fence"][1], canh=[{"loi_thoai": "x"}] * 4)
kb["khung4tang"]["canh_3d_vector"] = {"khuon": "hop"}
kq = dp.cuu_kb_t2(kb)
kiem(kq.get("ok") and str(kq.get("manh")).startswith("skd:") and kb.get("sanKhauDong") and not kb["khung4tang"].get("tu_sinh")
     and not kb["khung4tang"].get("canh_3d_vector"), "cuu_kb_t2 -> sanKhauDong, gỡ tu_sinh / canh_3d_vector", kq)
goc = copy.deepcopy(mo_hinh)
kb_g = kb_mau("THUC_TE", "Ca nô xuôi dòng, bể nước, cổng vòm, mảnh vườn ven sông.", n=3, sanKhauDong=goc)
kq_g = dp.cuu_kb_t2(kb_g)
kiem(kq_g.get("giu_nguyen") and kb_g["sanKhauDong"] is goc, "đặc tả Gemini hợp lệ -> giữ nguyên (không ghi đè bằng tự cứu)", kq_g)
legacy = {"mon": "THUC_TE", "de_bai": DE["grid"][1], "khung4tang": {"buoc": [{}, {}, {}]}}
kq_l = dp.cuu_kb_t2(legacy)
kiem(not legacy.get("sanKhauDong") and legacy["khung4tang"].get("tu_sinh"), "kịch bản cũ không cờ -> giữ đường tự cứu cũ (tương thích)", kq_l)

print("5. chuanbi.py --gia-lap: bài khóa tuyến không có đặc tả -> chỉ SanKhauDong")
thu = os.path.join(GOC, "out", "v104_skd")
os.makedirs(thu, exist_ok=True)
for ten, tep in (("tt", "mau/v102_6/rao_vuon_bo_song.json"), ("xs", "mau/v102_6/xs_thu_lai.json")):
    kb = json.load(open(os.path.join(GOC, tep), encoding="utf8"))
    kb.pop("sanKhauDong", None)
    kb["tuyen_t2"] = "san_khau_dong"
    vao = os.path.join(thu, ten + ".json")
    json.dump(kb, open(vao, "w", encoding="utf8"), ensure_ascii=False)
    ra = os.path.join(thu, ten, "props.json")
    r = subprocess.run([sys.executable, "-X", "utf8", os.path.join(GOC, "scripts", "chuanbi.py"), vao, "--gia-lap", "--props-ra", ra],
                       cwd=GOC, capture_output=True, text=True, encoding="utf8", errors="replace", timeout=600)
    if r.returncode != 0:
        kiem(False, "%s: chuanbi.py chạy được" % ten, (r.stdout + r.stderr)[-400:])
        continue
    k4 = json.load(open(ra, encoding="utf8"))["khung4tang"]
    ts = k4.get("tuSinh") or {}
    loai = [p["loai"] for p in (ts.get("dacTa") or {}).get("phan_tu") or []]
    kiem(bool(loai) and not k4.get("sanKhau") and not k4.get("canh3dv") and not k4.get("tuSinhHong"),
         "%s: props chỉ có tuSinh.dacTa (%s), không sanKhau / canh3dv / tuSinhHong" % (ten, ",".join(loai)), {k: bool(k4.get(k)) for k in ("sanKhau", "canh3dv", "tuSinhHong")})
    kiem(not re.search(r"nguoi_que|người que", json.dumps(ts, ensure_ascii=False)), "%s: 0 người que trong Tầng 2" % ten)

print("6. Nguồn TS / schema / phụ đề")
tsx = open(os.path.join(GOC, "src", "sankhau2d", "SanKhauDong.tsx"), encoding="utf8").read()
ma_tsx = re.sub(r"//.*$", "", re.sub(r"/\*[\s\S]*?\*/", "", tsx), flags=re.M)
for loai in skd.LOAI_MO_HINH:
    kiem("case '%s'" % loai in tsx, "SanKhauDong.tsx dựng %s" % loai)
kiem(not re.search(r"blur\s*\(|<filter|feGaussianBlur|backdrop", ma_tsx) and "Math.random" not in ma_tsx, "SanKhauDong.tsx: 0 blur, 0 <filter>, 0 Math.random")
kiem("radialGradient" in tsx and "pattern" in tsx and "LAP_DAY_SKD = 0.84" in tsx, "nền lưới chấm + vùng sáng tâm radialGradient + auto-fit 84 %")
sc = json.load(open(os.path.join(GOC, "schema", "kich_ban_bp2.json"), encoding="utf8"))["san_khau_dong"]
enum = sc["properties"]["phan_tu"]["items"]["properties"]["loai"]["enum"]
kiem(set(skd.LOAI) == set(enum), "schema/kich_ban_bp2.json san_khau_dong.loai khớp san_khau_dong.LOAI (16 loại)")
k4tsx = open(os.path.join(GOC, "src", "khung4tang", "Khung4Tang.tsx"), encoding="utf8").read()
kiem("p.tuSinh?.dacTa?.phan_tu?.length" in k4tsx, "Khung4Tang: có dacTa -> luôn ưu tiên SanKhauDong")
the = open(os.path.join(GOC, "src", "khung4tang", "TangTheGiai.tsx"), encoding="utf8").read()
kiem("const coSoThe = b.the.length >= 2" in the, "T3: số tròn chỉ hiện khi bước có >= 2 thẻ (không còn '1' kẹt ở mọi bước)")
import chuanbi   # noqa: E402
for vao, mong in (("Còn lại năm ô, đánh số từ một đến năm.", "Còn lại 5 ô, đánh số từ 1 đến 5."),
                  ("Ta mở hai hộp, mỗi hộp rút một thẻ.", "Ta mở 2 hộp, mỗi hộp rút 1 thẻ."),
                  ("Chia tấm bìa thành chín ô.", "Chia tấm bìa thành 9 ô."),
                  ("Từ năm 2020 đến nay", "Từ năm 2020 đến nay")):
    kiem(chuanbi.hien_phu_de(vao) == mong, "phụ đề: '%s' -> '%s'" % (vao, mong), chuanbi.hien_phu_de(vao))
qa = "".join(open(os.path.join(GOC, "scripts", "qa_san_khau_dong.py"), encoding="utf8").read())
kiem(not re.search(r"bốn ô|năm ô, đánh số từ một|mở hai hộp", qa), "dữ liệu QA: lời thoại dùng chữ số (4 ô, 5 ô, mở 2 hộp)")

print("\nKẾT QUẢ: %d đạt, %d hỏng" % (dat, hong))
sys.exit(1 if hong else 0)
