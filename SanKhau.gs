/**
 * v96 — SÂN KHẤU 2D + NHẬN ĐỀ TỰ DO (Apps Script). Bản JS của scripts/khung4tang_v96.py (test_v96_gs.cjs so khớp kết quả).
 *  - chonSanKhau_(kb, r): định tuyến MỘT lần -> kb.khung4tang.san_khau.loai (hình phẳng v94 không đụng; vật thể khối thật -> 3D;
 *    xác suất -> rut_mau | so_do_cay | luoi_bayes | cot_phan_phoi; kinh tế / chuyển động 2D / tăng trưởng -> nhánh 2D;
 *    đề lạ / đại số thuần -> tu_duy_dai_so). Ghi chú đạo diễn (cột chi_dao / thẻ Zalo [chidao: ...]) ưu tiên tuyệt đối
 *    nhưng KHÔNG vượt GDPT 2018 (lưới Bayes chỉ lớp 12).
 *  - tuSuaSanKhau_(kb, r): Auto-fix (nhóm thẻ THEO GIÁ TRỊ, đếm n(Ω) / n(A) với trần vét cạn 100 000, đối chiếu đáp án),
 *    ký hiệu "không chia hết" (\text{ không } \vdots), đọc đề 1 lần, đọc đủ công thức, mã TeX thô ở trường chữ thường.
 *  - loiSanKhau_(kb): lỗi cứng XS_SAI_DAP_SO | KB_DOC_LAP_DE | KB_CUT_CONG_THUC | MA_THO_HIEN_THI.
 *  - huongDanSanKhau_(r), yeuCauDaDangSinhDe_(lop, mon), tachChiDao_(s).
 * Mọi hàm được gọi qua `typeof ... === 'function'` -> thiếu tệp này (chưa đồng bộ) thì hệ thống chạy như v95.
 */

var TRAN_VET_CAN_ = 100000;
var LOAI_XS_2D_ = ['rut_mau', 'so_do_cay', 'luoi_bayes', 'cot_phan_phoi'];
var PHA_RUT_THEO_BUOC_ = 'Với rút bi chia trường hợp, dừng theo lượt hoặc chọn người bằng biến cố đối, ghi khung4tang.buoc[i].hanh_dong = {pha: "hien|mau|dieu_kien|truong_hop|loai|khoa|ti_le"}. Mỗi TH ghi thêm do là số bi đỏ thực sự chọn. Khi đọc biểu đồ phải đặt pha ti_le trong chính bước đó, dùng n(A), n(Ω) đã kiểm. Với cây, lưới Bayes và cột, mỗi bước ghi hanh_dong.pha đúng tên pha của sân khấu và hanh_dong.nhanh là chỉ số nhánh cấp một / cột đang xét (bắt đầu ở 0). Chỉ nhắc thanh tỉ lệ theo đúng biến cố đang xét.';
var LOAI_TT_2D_ = ['kinh_te_do_thi', 'so_do_2d', 'tang_truong'];
var LOAI_SAN_KHAU_ = LOAI_XS_2D_.concat(LOAI_TT_2D_, ['tu_duy_dai_so']);
var KHUON_VAT_THE_ = ['tam_bia_gap_hop', 'tru_non_toi_uu', 'hai_mat_cau_oxyz', 'khung_day_cap', 'mat_phang_cat_khoi', 'chop_lang_tru', 'parabol_quy_dao'];
var RE_VAT_THE_ = /hộp|bìa|tấm|lon|hình trụ|hình nón|phễu|cốc|mặt cầu|quả cầu|hình chóp|lăng trụ|tứ diện|dây cáp|sợi dây|treo|mặt phẳng|thiết diện|khối|bể|bồn|thùng|oxyz|tòa nhà|cột|kim tự tháp/i;
// Siết khớp 8 khuôn 3D: chỉ nhận 3d_vector khi đề thực sự khớp rõ 1 trong các khuôn 3D (không khớp mơ hồ theo 1 từ đơn như "hộp bánh").
var RE_KHUON_RO_ = {
  tam_bia_gap_hop: /(?:tấm|miếng|tờ)\s*(?:bìa|tôn|nhôm|giấy|carton|thép)|gấp\s*(?:lại\s*)?(?:thành\s*)?(?:một\s*)?(?:cái\s*)?(?:hộp|thùng)|cắt\s*(?:bỏ\s*)?(?:đi\s*)?(?:4|bốn)\s*(?:hình vuông|góc)|gập\s*hộp/i,
  tru_non_toi_uu: /hình trụ|\blon\b|bồn|cốc|thùng phuy|hộp sữa|hình nón|phễu/i,
  hai_mat_cau_oxyz: /mặt cầu.*(?:oxyz|tọa độ)|(?:oxyz|tọa độ).*mặt cầu/i,
  khung_day_cap: /dây cáp|sợi dây|lực căng|treo/i,
  mat_phang_cat_khoi: /mặt phẳng cắt|thiết diện|cắt khối|mặt cắt/i,
  chop_lang_tru: /hình chóp|lăng trụ|tứ diện|kim tự tháp/i,
  parabol_quy_dao: /vận tốc|quãng đường|ném|quỹ đạo|tích phân|parabol|chuyển động|phanh/i
};
function khopKhuon3DRo_(van, khuon) {
  var t = String(van || '');
  if (!khuon) return false;
  if (khuon === '__tu_do__') return RE_VAT_THE_.test(t) && !choDoThiThuan_(t);
  var re = RE_KHUON_RO_[khuon];
  return re ? re.test(t) : false;
}
var TU_CHI_DAO_ = [
  [/bayes|lưới diện tích|hình vuông đơn vị|mosaic/i, 'luoi_bayes'],
  [/sơ đồ cây|cây xác suất|tree/i, 'so_do_cay'],
  [/biểu đồ cột|cột phân phối|phân phối/i, 'cot_phan_phoi'],
  [/rút (?:thẻ|mẫu)|bốc (?:thẻ|bi)|lật thẻ|thẻ số|rút mẫu/i, 'rut_mau'],
  [/đồ thị lợi nhuận|doanh thu|kinh tế|giá bán|thanh gạt/i, 'kinh_te_do_thi'],
  [/sơ đồ 2d|qua sông|dây cáp|bờ sông|chuyển động 2d|khoảng cách/i, 'so_do_2d'],
  [/tăng trưởng|lãi suất|lãi kép|hàm mũ|logarit/i, 'tang_truong'],
  [/sơ đồ tư duy|tư duy|biến đổi đại số|khóa màu/i, 'tu_duy_dai_so'],
  [/3d|khối|hình hộp|gập hộp|hình trụ/i, '3d_vector']
];

/* ===================== GHI CHÚ ĐẠO DIỄN ===================== */
function tachChiDao_(s) {
  s = String(s || '');
  var m = /\[\s*chi\s*_?dao\s*:\s*([^\]]+)\]/i.exec(s);
  if (!m) return {de: s, chi_dao: ''};
  return {de: (s.slice(0, m.index) + s.slice(m.index + m[0].length)).trim(), chi_dao: m[1].trim()};
}
function docChiDao_(s) {
  s = String(s || '').trim();
  var m = /\[\s*chi\s*_?dao\s*:\s*([^\]]+)\]/i.exec(s);
  var loi = (m ? m[1] : s).trim();
  if (!loi) return {loai: null, loi: ''};
  for (var i = 0; i < TU_CHI_DAO_.length; i++) if (TU_CHI_DAO_[i][0].test(loi)) return {loai: TU_CHI_DAO_[i][1], loi: loi.slice(0, 200)};
  return {loai: null, loi: loi.slice(0, 200)};
}

/* ===================== BỘ ĐỊNH TUYẾN ===================== */
function loaiXacSuat_(van, lop) {
  var t = String(van || '').toLowerCase();
  if (/bayes|xét nghiệm|dương tính|âm tính|xác suất có điều kiện|biết rằng|với điều kiện|p\(\s*\w\s*\|/.test(t)) {
    return String(lop) === '12' && /xét nghiệm|dương tính|bayes|tỉ lệ (?:mắc|nhiễm|lỗi|phế phẩm)|nhà máy|phân xưởng|máy\s*[ab12]/.test(t) ? 'luoi_bayes' : 'so_do_cay';
  }
  if (/lần lượt|liên tiếp|lần thứ (?:nhất|hai)|bắn|thi đấu|độc lập|vòng (?:1|một)|ván|trận|mỗi lần/.test(t) && !/thẻ đánh số|tấm thẻ/.test(t)) {
    // ít phép thử (<= 3 lần) -> sơ đồ cây rõ hơn; nhiều lần / khoanh bừa / phân phối -> biểu đồ cột
    var soLan = Math.max.apply(null, (t.match(/(\d+)\s*(?:lần|lượt|câu|ván|trận)/g) || ['0']).map(function (x) { return parseInt(x, 10) || 0; }));
    return soLan >= 4 && /đúng\s*\d+\s*lần|ít nhất\s*\d+\s*lần|bao nhiêu lần|số lần|phân phối|khoanh (?:bừa|ngẫu nhiên)|trắc nghiệm/.test(t) ? 'cot_phan_phoi' : 'so_do_cay';
  }
  if (/khoanh (?:bừa|ngẫu nhiên)|đúng\s*\d+\s*câu|ít nhất\s*\d+\s*câu|phân phối|so sánh hai phương án|phương án nào/.test(t)) return 'cot_phan_phoi';
  return 'rut_mau';
}
function choDoThiThuan_(van) {
  return /giá vé|giá bán|lợi nhuận|doanh thu|giảm giá|tăng giá|chiết khấu|tiền lãi|lãi suất|lãi kép|gửi tiết kiệm|lạm phát|dân số|tăng trưởng/i.test(van) && !/mét|(?:^|[^a-zà-ỹ])(?:km|dm|cm|mm|m)(?:[²³23]|(?=$|[^a-zà-ỹ]))|diện tích|thể tích|chu vi|kích thước|chiều (?:dài|rộng|cao)|bán kính|đất|vườn|ruộng|hộp|rào|lối đi|tường|góc|quãng đường|vận tốc|tốc độ chuyển động|cắt|gấp (?:giấy|hình)|gập|máng|vòm|sông|thuyền|bìa|quỹ đạo|bể|hình trụ|hình nón|khối|đường ống|dây cáp|mặt cầu|thang dựa|bánh răng|vi khuẩn/i.test(van) && !RE_VAT_THE_.test(van);
}
function loaiThucTe_(van, khuon) {
  var t = String(van || '').toLowerCase();
  if ((khuon === '__tu_do__' || (KHUON_VAT_THE_.indexOf(khuon) >= 0 && khuon !== 'parabol_quy_dao')) && khopKhuon3DRo_(t, khuon)) return '3d_vector';
  if (/giá vé|chiết khấu|giá bán|lợi nhuận|doanh thu|chi phí|giảm giá|tăng giá|tiền lãi thu|bán được|khách hàng/.test(t)) return 'kinh_te_do_thi';
  if (/lãi suất|lãi kép|gửi tiết kiệm|tăng trưởng|dân số|vi khuẩn|phân rã|chu kì bán rã|logarit|\blog\b|hàm mũ|lạm phát/.test(t)) return 'tang_truong';
  if (/bờ sông|qua sông|chèo thuyền|bơi qua|kéo dây điện|dây cáp từ|đường ống từ|sát tường|rào.*(?:tường|bờ)|cổng (?:hình )?parabol|thang dựa/.test(t)) return 'so_do_2d';
  if (khuon === 'parabol_quy_dao' && khopKhuon3DRo_(t, 'parabol_quy_dao')) return '3d_vector';
  return null;
}
// -> {loai, nguon: chi_dao|ai|suy|lui|khoa_luong, chi_dao}
function thucTeNgan_(kb, r) {
  kb = kb || {}; r = r || {};
  var mon = r.mon || kb.mon || (/^T[TI]\d/i.test(kb.id || r.id || '') ? 'THUC_TE' : '');
  return String(mon).toUpperCase() === 'THUC_TE' &&
    (kb.kieu_video || r.kieu_video) !== 'DAI_10_PHUT' && !/-10P$/i.test(kb.id || r.id || '');
}
function chonSanKhau_(kb, r) {
  kb = kb || {}; r = r || {};
  var mon = String(kb.mon || r.mon || '').toUpperCase(), lop = String(kb.lop || r.lop || '');
  // v98: đặc tả Lego (hinh_khong_gian phien_ban 2) thắng mọi sân khấu (Oxyz lớp 12 / thực tế 3D không khớp khuôn)
  var hkgL = kb.hinh_khong_gian;
  if (hkgL && typeof hkgL === 'object' && (String(hkgL.phien_ban) === '2' || Array.isArray(hkgL.doi_tuong))) return {loai: 'lego_3d', nguon: 'lego', chi_dao: ''};
  if (kb.luong === 'hinh_hoc_thuan' || mon === 'HINH_HOC') return {loai: 'hinh_hoc', nguon: 'khoa_luong', chi_dao: ''};
  var van = [kb.de_bai, r.de_bai, kb.can_tim, kb.chu_de].filter(Boolean).join(' ');
  var cd = docChiDao_(kb.chi_dao || r.chi_dao || '');
  var batBuoc = thucTeNgan_(kb, r);
  var loaiTT = choDoThiThuan_(van) ? LOAI_TT_2D_ : ['so_do_2d'];
  if (batBuoc && (kb.san_khau_dich === 'tu_sinh_svg' || (kb.khung4tang || {}).tu_sinh || ((kb.khung4tang || {}).san_khau || {}).loai === 'tu_sinh_svg')) return {loai: 'tu_sinh_svg', nguon: 'hop_dong', chi_dao: cd.loi};
  if (batBuoc && /lối đi/i.test(van) && !(kb.khung4tang || {}).canh_3d_vector) return {loai: 'tu_sinh_svg', nguon: 'suy', chi_dao: cd.loi};
  if (cd.loai && (!batBuoc || loaiTT.indexOf(cd.loai) >= 0 || cd.loai === '3d_vector')) return {loai: cd.loai === 'luoi_bayes' && lop !== '12' ? 'so_do_cay' : cd.loai, nguon: 'chi_dao', chi_dao: cd.loi};
  if (!batBuoc && kb.san_khau_dich === 'cay_bayes') return {loai: 'so_do_cay', nguon: 'hop_dong', chi_dao: cd.loi};   // v99.2: hợp đồng hình BP0
  var k4 = kb.khung4tang && typeof kb.khung4tang === 'object' ? kb.khung4tang : {};
  var sk = k4.san_khau && typeof k4.san_khau === 'object' ? k4.san_khau : {};
  if ((batBuoc ? loaiTT : LOAI_SAN_KHAU_).indexOf(sk.loai) >= 0) return {loai: sk.loai === 'luoi_bayes' && lop !== '12' ? 'so_do_cay' : sk.loai, nguon: 'ai', chi_dao: cd.loi};
  var c3 = k4.canh_3d_vector && typeof k4.canh_3d_vector === 'object' ? k4.canh_3d_vector : {};
  if (mon === 'XAC_SUAT' || !batBuoc && /tính xác suất|xác suất để/i.test(van)) return {loai: loaiXacSuat_(van, lop), nguon: 'suy', chi_dao: cd.loi};
  var c3TuDo = Array.isArray(c3.doi_tuong) && c3.doi_tuong.length &&
    (typeof suaTruong3DV_ !== 'function' || suaTruong3DV_(c3)) &&
    (typeof dong3DV_ !== 'function' || dong3DV_(c3));
  var khuonHopLe = c3.khuon && c3.khuon !== 'luoi_the_bi_xac_suat' && (typeof tenKhuon_ !== 'function' || tenKhuon_(c3.khuon));
  var khuon = khuonHopLe ? c3.khuon : (c3TuDo ? '__tu_do__' : null);
  if (!khuon && typeof suyKhuon_ === 'function') { var s = suyKhuon_(kb, r); if (s && s.khuon !== 'luoi_the_bi_xac_suat') khuon = s.khuon; }
  var l = loaiThucTe_(van, khuon);
  if (batBuoc && !choDoThiThuan_(van) && /^(kinh_te_do_thi|tang_truong)$/.test(l)) l = null;
  if (l) return {loai: l, nguon: 'suy', chi_dao: cd.loi};
  return {loai: batBuoc ? 'tu_sinh_svg' : 'tu_duy_dai_so', nguon: 'lui', chi_dao: cd.loi};
}

/* ===================== v99.1: SÂN KHẤU TỰ SINH 2.5D (tu_sinh_svg) ===================== */
// Đề thực tế giàu hình ảnh / dạng lạ không có mẫu cứng (bông tuyết Koch, parabol giá vé, gấp hình, cầu vòm, bánh răng...)
// -> BP2 xin thêm MỘT lời gọi riêng (lapTuSinh_, BoPhan1.gs) viết mã Python thuần toán học sinh lớp SVG theo bước;
// máy kiểm bằng hộp cát scripts/tu_sinh_svg.py (kiemTuSinhMay_ của chay_bp1.js). Tắt: CAU_HINH TU_SINH_SVG = TAT.
var RE_TU_SINH_ = /bông tuyết|koch|fractal|phân hình|cầu vòm|mái vòm|cổng vòm|bánh răng|gấp (?:giấy|hình|tờ)|origami|giá vé|parabol|quỹ đạo|đường đi của|hòn đảo|cánh đồng|thửa ruộng|vòi phun|cầu treo|cánh quạt|hoa văn|lát gạch|xếp gạch/i;
function dungTuSinh_(r, kb) {
  r = r || {}; kb = kb || {};
  if (typeof cauHinh_ === 'function' && String(cauHinh_('TU_SINH_SVG') || '').toUpperCase() === 'TAT') return false;
  if ((typeof laMonHinhHoc_ === 'function' && laMonHinhHoc_(r)) || kb.luong === 'hinh_hoc_thuan') return false;
  if ((typeof laVideoDai_ === 'function' && laVideoDai_(r)) || kb.kieu_video === 'DAI_10_PHUT') return false;
  if (typeof laLegoKb_ === 'function' && laLegoKb_(kb)) return false;
  // v104: bài TT / VD khóa tuyến SanKhauDong -> không bao giờ gọi tu_sinh_svg (người que / mảnh cũ)
  if (typeof laBaiSanKhauDong_ === 'function' && laBaiSanKhauDong_(r, kb)) return false;
  var cd = String(kb.chi_dao || r.chi_dao || '');
  if (/tự sinh|tu_sinh|svg/i.test(cd)) return true;
  // v99.2: hợp đồng hình BP0 (kb.san_khau_dich, apHopDongVaoKb_) thắng - kể cả đề xác suất (Monty Hall, xác suất hình học)
  var dich = String(kb.san_khau_dich || ((typeof docHopDongHinh_ === 'function' && docHopDongHinh_(r)) || {}).san_khau_dich || '');
  if (dich === 'tu_sinh_svg') return true;
  if (thucTeNgan_(kb, r)) {
    var q = chonSanKhau_(kb, r).loai, k4 = kb.khung4tang || {}, sk = k4.san_khau || {}, c3 = k4.canh_3d_vector || {};
    var c3Ok = (c3.khuon && (typeof tenKhuon_ !== 'function' || tenKhuon_(c3.khuon))) ||
      (Array.isArray(c3.doi_tuong) && c3.doi_tuong.length && (typeof suaTruong3DV_ !== 'function' || suaTruong3DV_(c3)) && (typeof dong3DV_ !== 'function' || dong3DV_(c3)));
    if (q === 'tu_sinh_svg' || (q === 'so_do_2d' && !(sk.tham_so || {}).mau)) return true;
    if (q === '3d_vector' && !c3Ok && !(typeof suyKhuon_ === 'function' && suyKhuon_(kb, r))) return true;
  }
  if (dich && dich !== 'tu_sinh_svg') return false;
  if (String(kb.mon || r.mon || '').toUpperCase() === 'XAC_SUAT') return false;   // 4 mô-đun xác suất v96 đã đủ
  return RE_TU_SINH_.test(String(r.de_bai || kb.de_bai || ''));
}
/* ===================== v101.4: HỢP ĐỒNG HÌNH TỰ SUY TẠI BP2 (đề Zalo / đề thiếu hợp đồng của BP0) ===================== */
// Đề có ngữ cảnh hình ảnh / dãy số - đệ quy / xác suất mô hình lạ mà các sân khấu v96 không phủ -> ưu tiên tu_sinh_svg.
var RE_DAY_DEQUY_ = /dãy số|cấp số|truy hồi|đệ quy|số hạng|lặp lại|lồng nhau|lần thứ \d+|bước thứ \d+|sau \d+ (?:lần|bước)|nhân đôi|chia (?:ba|ba phần|đôi) rồi|tam giác sierpinski|sierpinski/i;
var RE_NGU_CANH_HINH_ = /hình vẽ|bản vẽ|sơ đồ|miền (?:tô|gạch)|phần tô|diện tích phần|lát|xếp|tô màu|vòng tròn|đường tròn|tam giác đều|lục giác|ngũ giác|đa giác|bàn cờ|lưới ô|ô vuông|trục số|tập hợp|giao của|hợp của|venn|góc|cung|đoạn thẳng|chia đoạn/i;
var RE_XS_MO_HINH_LA_ = /monty hall|ba cánh cửa|cánh cửa|nghịch lý|ngày sinh|hẹn gặp|gặp nhau|điểm ngẫu nhiên|rơi ngẫu nhiên|chọn ngẫu nhiên một điểm|xác suất hình học|kim buffon|ném (?:phi tiêu|kim)|bàn cờ|mê cung|đường đi|bước ngẫu nhiên|đi bộ ngẫu nhiên|hình vuông|đường tròn|tam giác/i;
// -> {san_khau_dich, kich_ban_hinh[4-6], nut_that, goi_y_hinh_anh, mang, nhom: ''} | null (không cần hợp đồng: sân khấu v96 / hình chuẩn tự phủ)
// buoc = mảng câu bước giải (c2.cac_buoc / c1.cac_buoc) để bám sát thứ tự giải.
function suyHopDongHinh_(r, buoc) {
  r = r || {};
  var tach = tachChiDao_(r.de_bai), de = tach.de || String(r.de_bai || '');
  var chiDao = String(r.chi_dao || tach.chi_dao || '');
  var mon = String(r.mon || '').toUpperCase(), lop = String(r.lop || '');
  if (/^HINH_/.test(mon)) return null;                                  // hình phẳng / không gian chuẩn có luồng riêng (v94 / v97)
  if (typeof laVideoDai_ === 'function' && laVideoDai_(r)) return null;  // video -10P không dùng Khung 4 tầng ngắn
  if (typeof cauHinh_ === 'function' && String(cauHinh_('TU_SINH_SVG') || '').toUpperCase() === 'TAT') return null;
  var cd = docChiDao_(chiDao), dich = '';
  var t = de.toLowerCase();
  if (/tự sinh|tu_sinh|svg/i.test(chiDao)) dich = 'tu_sinh_svg';
  else if (cd.loai) return null;                                         // chỉ đạo đã chỉ rõ sân khấu -> chonSanKhau_ tự tôn trọng, không cần hợp đồng
  else {
    var q = chonSanKhau_({mon: mon, lop: lop, de_bai: de}, r);           // CÙNG bộ định tuyến với Python chon_san_khau (không thêm nhánh mới)
    var la = RE_TU_SINH_.test(t) || RE_DAY_DEQUY_.test(t);
    if (mon === 'XAC_SUAT') {
      if (q.loai === 'luoi_bayes' || /bayes|xét nghiệm|dương tính/.test(t)) return null;   // xác suất có điều kiện đã có lưới Bayes / sơ đồ cây
      if (RE_XS_MO_HINH_LA_.test(t) && !/thẻ|tấm thẻ|xúc xắc|viên bi/.test(t)) dich = 'tu_sinh_svg';
    } else if (q.loai === 'tu_sinh_svg') dich = q.loai;
    else if (q.loai === 'tu_duy_dai_so' && q.nguon === 'lui') {
      // đề rơi về sơ đồ chữ: có ngữ cảnh hình / dãy lặp / bối cảnh thực tế -> hộp cát hình thay vì sơ đồ tư duy chữ
      if (la || RE_NGU_CANH_HINH_.test(t) || mon === 'THUC_TE') dich = 'tu_sinh_svg';
    } else if (la && (q.loai === '3d_vector' ? RE_TU_SINH_.test(t) : true) && q.nguon !== 'chi_dao') {
      if (q.loai === 'kinh_te_do_thi' || q.loai === 'tang_truong' || q.loai === 'so_do_2d') { if (RE_TU_SINH_.test(t)) dich = 'tu_sinh_svg'; }
      else dich = 'tu_sinh_svg';
    }
  }
  if (!dich) return null;
  var gt = (buoc || []).map(function (b) { return String(b || '').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  var kbh = [];
  if (gt.length) {
    // chọn đều 4-6 bước giải: đầu (dựng đối tượng) - giữa (biến đổi) - cuối (kết quả)
    var n = Math.max(4, Math.min(6, gt.length));
    for (var i = 0; i < n; i++) {
      var s = gt[Math.min(gt.length - 1, Math.round(i * (gt.length - 1) / Math.max(1, n - 1)))];
      kbh.push('(' + (i + 1) + ') ' + (i === 0 ? 'dựng đúng đối tượng / thông số đề: ' : i === n - 1 ? 'hình chốt đáp án (không ghi số đáp án trước câu công bố): ' : 'biến đổi / thêm yếu tố / tô nhấn: ') + s.slice(0, 100));
    }
  } else kbh = ['(1) dựng đúng đối tượng và số liệu của đề', '(2) thêm / tách yếu tố then chốt của lời giải', '(3) biến đổi hình theo bước tính', '(4) hình chốt đáp án (không ghi số đáp án)'];
  return {san_khau_dich: dich, kich_ban_hinh: kbh.map(function (x) { return x.replace(/^\(\d\)\s*/, ''); }).slice(0, 6),
    nut_that: String((gt.length && gt[Math.floor(gt.length / 2)]) || 'bước đột phá của lời giải').slice(0, 160),
    goi_y_hinh_anh: 'hình tự sinh bám đề, mỗi bước giải thêm / đổi một lớp đúng lúc lời đọc nhắc tới', mang: mon, nhom: ''};
}
// Gắn hợp đồng suy ra vào r.yeu_to_tu_duy (trong bộ nhớ) khi thiếu -> docHopDongHinh_ / apHopDongVaoKb_ / dungTuSinh_ đều thấy.
function damBaoHopDongHinh_(r, buoc) {
  if (!r || (typeof docHopDongHinh_ === 'function' && docHopDongHinh_(r))) return null;
  var hd = null;
  try { hd = suyHopDongHinh_(r, buoc); } catch (e) { hd = null; }
  if (!hd || typeof ganHopDong_ !== 'function') return null;
  r.yeu_to_tu_duy = ganHopDong_(r.yeu_to_tu_duy, hd);
  try { Logger.log('v101.4: hợp đồng hình tự suy (' + hd.san_khau_dich + ') cho đề ' + String(r.id || '')); } catch (e2) {}
  return hd;
}
function huongDanTuSinh_(kb, r) {
  var buoc = ((kb.khung4tang || {}).buoc || []).map(function (b, i) { return i + ': ' + String(b.nhan || '') + ' — ' + String(b.tieu_de || '') + (b.khi_noi ? ' (khi_noi: "' + b.khi_noi + '")' : ''); });
  var loi = (kb.canh || []).map(function (c, i) { return (i + 1) + '. ' + String(c.loi_thoai || ''); }).join('\n');
  return 'Bạn là họa sĩ minh họa toán 2.5D. Viết MỘT đoạn Python ngắn, thuần toán học, vẽ hình minh họa cho tầng 2 của video toán dọc.\n' +
    'ĐỀ: ' + String((r && r.de_bai) || kb.de_bai || '') + '\nĐÁP ÁN: ' + String((r && r.dap_an) || kb.dap_an_cuoi || '') + '\n' +
    'CÁC BƯỚC GIẢI (chỉ số: nhãn — tiêu đề):\n' + buoc.join('\n') + '\nLỜI ĐỌC TỪNG CẢNH:\n' + loi + '\n\n' +
    'HỢP ĐỒNG MÃ (máy chạy trong hộp cát, sai là bị loại):\n' +
    '- Đề thực tế có vật thể: vẽ chính vật thể, kích thước thay đổi theo biến qua các pha. Nếu có tường, hàng rào hoặc lối đi, vẽ riêng từng phần theo số liệu đề. Không thay hình bằng trục hay thanh gạt.\n' +
    '- Chỉ `import math` và `import ve25d` (thư viện vẽ dựng sẵn, xem dưới). Định nghĩa `def ve():` trả list lớp {"buoc": <chỉ số bước>, "svg": "<g>...</g>", "hieu_ung": "moc|no|ve|sang", "khi_noi": "cụm 3-6 từ NGUYÊN VĂN trong lời đọc lúc lớp này hiện", "nhan": "tên lớp"}.\n' +
    '- Mọi tọa độ TÍNH trong Python, nằm trong viewBox 0 0 800 540 (chừa lề 24 px). path chỉ lệnh TUYỆT ĐỐI M L C Q A Z. Không filter, không transform (trừ translate <= 40 px), không href / ảnh / script, không chuỗi chứa "__".\n' +
    '- Thẻ được dùng: g path polygon polyline line circle ellipse rect text tspan defs linearGradient radialGradient stop. Chữ: font-family "Be Vietnam Pro", cỡ >= 22, tô #E9EEF5.\n' +
    '- PHONG CÁCH 2.5D vector hiện đại trên nền TỐI: mỗi mảng có mặt bên đậm hơn lệch xuống 6-10 px (độ dày nổi), bóng mềm = bản sao rgba(0,0,0,.28) lệch xuống-phải 10 px; lớp MỚI tô màu nhấn #5CE1E6 (cyan) hoặc #FFB547 (hổ phách, chỉ cho lớp kết quả), viền sáng 2-3 px; lớp cũ dịu xám xanh #7C8DA6.\n' +
    '- Mỗi bước giải phải có ít nhất 1 lớp mới (tối thiểu 3 bước khác nhau) - hình đổi theo đúng lời đang giảng; KHÔNG ghi đáp số trước bước đáp án.\n' +
    // v99.2: luật thẩm mỹ CỨNG (hộp cát --chi-kiem chặn: TS_CHU_NHO / TS_MAU_LA / TS_NHAN_DE_NET) + thư viện ve25d dựng sẵn
    '- LUẬT THẨM MỸ CỨNG (máy đo, sai là bị loại): (1) MỌI chữ có font-size >= 24 (sàn 22) - màn hình dọc điện thoại; (2) nhãn KHÔNG đè lên nét vẽ / đỉnh hình: đặt NGOÀI hình kèm đường gióng mảnh, hoặc nằm trọn trong hộp nền đặc (rect fill-opacity >= 0.6); ' +
    '(3) màu CHỈ dùng biến theme ve25d.MAU (nhan = cyan nhấn, nhan_dam, nhan_toi, ket = hổ phách kết quả, ket_toi, cu = xám lớp cũ, chu, chu_mo, mat, mat_toi, nen, dung, sai) - máy tự đổi họ màu nhấn theo theme nền của video.\n' +
    'Cấm _, ^ và lệnh LaTeX thô trong thẻ <text> SVG. Dùng S₀, u₁, x², √3, Ā hoặc tspan cho chỉ số dài. - THƯ VIỆN ve25d (được `import ve25d as v`, khuyên dùng): v.chu(x, y, s, co=28, mau) | v.nhan(x, y, s, tranh=[điểm cần tránh], co=26) tự chọn 1 trong 8 hướng không đè đỉnh + đường gióng + hộp nền | ' +
    'v.da_giac(pts, mau, day=7) mảng nổi 2.5D | v.hop(x, y, a, b, c, mau) -> (svg, P đỉnh A..H) | v.tru(cx, cy, r, h, mau) | v.trai_phang_2mat(x, y, rong1, rong2, cao) -> (svg, P A/G) | ' +
    'v.luoi(...), v.ban_co(x, y, o, n, to=[(i, j)]) | v.he_truc(x, y, w, h, u_max, v_max, nhan_x, nhan_y, vach) -> (svg, f(u, v)) | v.do_thi(x, y, w, h, ham, a, b, cuc_tri=t) -> (svg, f, P) | ' +
    'v.cua(x, y, w, h, so, mo, ben_trong) cánh cửa Monty Hall | v.the_bai | v.mien_to(pts, mau, mo) | v.cung(cx, cy, r, a0, a1, to=mau) | v.mui_ten | v.duong(pts, net_dut) | v.cham | v.lop(buoc, svg, hieu_ung, khi_noi, nhan_lop, nhom).\n' +
    // v101.4: hàm chuẩn mới của ve25d (ưu tiên gọi thay vì tự tính chuỗi <path> thô)
    '- HÀM CHUẨN MỚI (ƯU TIÊN GỌI, KHÔNG tự tính <path> thô khi đã có hàm): v.tam_nhan(x, y, "chữ", mau, co=24) nhãn viên thuốc nền đặc | v.da_giac_deu(cx, cy, r, so_canh, goc_bd=-90, mau, to_nen) -> (svg, đỉnh) | ' +
    'v.mui_ten_kich_thuoc(x1, y1, x2, y2, "5 cm", lech=26) đoạn đo kích thước | v.cung_goc(ox, oy, x1, y1, x2, y2, r=36, text="60°") cung góc (~90° = góc vuông) | ' +
    'v.truc_so(x1, x2, y, [0, (2, "a"), 5], mien_to=(a, b)) trục số + dải khoảng | v.luoi_o(x, y, cot, hang, kich_thuoc=56, o_to={(i, j): "ket"}, nhan_o={(i, j): "3"}) lưới ô vuông | ' +
    'v.so_do_venn([("A", "12"), ("B", "9")], nhan_giao="5") Venn 2-3 tập | v.phan_nhanh_de_quy(cx, cy, r, bac=0..3, kieu="koch|tam_giac_chia|cay_nhi_phan") - gọi lại với bac TĂNG DẦN ở từng bước, cùng (cx, cy, r).\n' +
    '- CHIA LỚP BÁM CÂU THOẠI (bắt buộc): (a) bước ĐẦU dựng đúng đối tượng với thông số của đề (số đo, số phần tử, số bậc); (b) các bước GIỮA tách / biến đổi / thêm yếu tố / tô nhấn đúng lúc câu thoại đang giảng ý đó; (c) bước CHỐT bật hình kết quả (màu hổ phách) với "khi_noi" đặt ĐÚNG câu công bố đáp án, tuyệt đối không hiện sớm hơn. ' +
    '"khi_noi" của mỗi lớp là cụm 3-6 từ lấy NGUYÊN VĂN trong lời đọc của đúng bước đó (không bịa cụm, không ghi giây). Không để quá 4-5 giây không có lớp mới hay chuyển động (nhiều lớp nhỏ nối nhau thay vì một lớp to đứng yên).\n' +
    '- DÙNG `nhom` cho các nhãn / lớp THAY THẾ nhau (cùng một vị trí, bước sau thay bước trước): đặt cùng chuỗi nhom để máy ẩn lớp cũ khi lớp mới hiện, tránh chồng chữ; lớp cộng dồn (hình nền, khung) thì không đặt nhom.\n' +
    (kb.kich_ban_hinh && kb.kich_ban_hinh.length ? '- HỢP ĐỒNG HÌNH TỪ BỘ PHẬN 0 (bám đúng thứ tự, mỗi bước hình ứng một bước giải): ' + kb.kich_ban_hinh.map(function (x, i) { return (i + 1) + ') ' + x; }).join(' ') + (kb.nut_that ? ' | Nút thắt: ' + kb.nut_that : '') + '\n' : '') +
    '- Bám đúng số liệu đề (ví dụ bông tuyết Koch: tam giác đều cạnh a, mỗi cạnh chia 3 bật tam giác đều ra ngoài, lớp n+1 = các tam giác mới; parabol: trục, đỉnh nổi bật, điểm chạy).\n' +
    'Chỉ trả JSON {"ma": "<mã Python>", "mo_ta": "1 câu"}.';
}

// v102.6 (bản đôi du_phong_t2.la_de_vuon_rao): bài rào vườn / chia đất / sát bờ sông -> sơ đồ vườn chữ nhật 2D, không khối hộp 3D
function laDeVuonRao_(van) {
  var s = String(van || '').toLowerCase();
  return /mảnh vườn|khu vườn|vườn rau|vườn hoa|mảnh đất|thửa ruộng|khu đất|hàng rào|rào lưới|lưới rào|(?:^|[^a-zà-ỹ])rào(?![a-zà-ỹ])|làm rào|bờ sông|sát tường|dựa tường|vách ngăn|chuồng|sân chơi|bãi cỏ/.test(s) &&
    !/hình hộp|thùng|bể nước|bể cá|lập phương|lăng trụ|cắt (?:bỏ )?(?:4|bốn) góc|gập/.test(s);
}

// Khung mẫu tu_sinh_svg tối giản (< 15 dòng) dùng helper trong scripts/kho_manh_svg.py — bơm vào lần sửa AI duy nhất khi gặp KHUNG4TANG_3D_RONG / t2_trong.
function mauTuSinhToiGian_(kb, r) {
  kb = kb || {}; r = r || {};
  var mon = String(kb.mon || r.mon || '').toUpperCase();
  var van = String((r && r.de_bai) || kb.de_bai || '').toLowerCase();
  var manh = 'bieu_do_loi_nhuan';
  if (mon === 'XAC_SUAT' || /xác suất|biến cố|ngẫu nhiên/.test(van)) {
    manh = /xúc xắc|súc sắc/.test(van) ? 'xuc_xac_1_6' : /đồng xu|sấp|ngửa/.test(van) ? 'dong_xu' :
      /(?:^|[^a-zà-ỹ0-9_])bi(?![a-zà-ỹ0-9_])|viên bi|quả bóng|quả cầu/.test(van) ? 'hop_bi_mau' : /thẻ|lá bài|bộ bài|phiếu/.test(van) ? 'la_bai_the_so' : 'nut_cay_xac_suat';   // v102.1: không khớp vật -> sơ đồ cây trung tính ("bóng đèn" không phải bi)
  } else {
    manh = /bể|nước|chất lỏng|vòi/.test(van) ? 'be_nuoc_muc_chat_long' : /xe|ô tô|vận tốc|chuyển động/.test(van) ? 'xe_di_chuyen' :
      /lãi suất|lãi kép|tiết kiệm/.test(van) ? 'tui_tien_lai_suat' : /đồng hồ|phút|giờ/.test(van) ? 'dong_ho_thoi_gian' :
      laDeVuonRao_(van) ? 'vuon_chu_nhat_bo_song' : /hộp|bìa|thùng|khối/.test(van) ? 'hop_chu_nhat_3d' : 'bieu_do_loi_nhuan';   // v102.6: vườn / rào -> sơ đồ 2D, cấm khối hộp 3D
  }
  return [
    'import kho_manh_svg as km',
    'def ve():',
    '    return [',
    '        {"buoc": 0, "svg": km.nguoi_que_gai_dau(210, 272, scale=1.24, nhan="Đọc đề"), "hieu_ung": "moc", "nhom": "nv"},',
    '        {"buoc": 0, "svg": km.' + manh + '(585, 272, scale=1.26, nhan="Mô hình đề"), "hieu_ung": "moc", "nhom": "mh"},',
    '        {"buoc": 1, "svg": km.nguoi_que_chi_bang(210, 272, scale=1.24, nhan="Lập công thức"), "hieu_ung": "no", "nhom": "nv"},',
    '        {"buoc": 1, "svg": km.' + manh + '(585, 272, scale=1.26, nhan="Thiết lập", mau="la"), "hieu_ung": "ve", "nhom": "mh"},',
    '        {"buoc": 2, "svg": km.nguoi_que_aha(210, 272, scale=1.24, nhan="Giải nhanh"), "hieu_ung": "no", "nhom": "nv"},',
    '        {"buoc": 2, "svg": km.' + manh + '(585, 272, scale=1.26, nhan="Chốt số liệu", mau="ket"), "hieu_ung": "sang", "nhom": "mh"},',
    '    ]'
  ].join('\n');
}

/* ===================== KÝ HIỆU "KHÔNG CHIA HẾT" & MÃ THÔ ===================== */
var RE_KHONG_CHIA_HET_ = /\\not\s*\\vdots|\\nmid|∤|\\not\s*⋮|(^|[^\wÀ-ỹ])not\s*⋮/g;
// kieu: 'tex' (công thức KaTeX) -> \text{ không } \vdots ; 'tron' (tiêu đề / nhãn ChuTron) -> không \vdots ; 'chu' -> không ⋮
function chuanKhongChiaHet_(s, kieu) {
  if (typeof s !== 'string' || !s) return s;
  var thay = kieu === 'chu' ? 'không ⋮ ' : kieu === 'tron' ? 'không \\vdots ' : '\\text{ không } \\vdots ';
  return s.replace(RE_KHONG_CHIA_HET_, function (all, p1) { return (typeof p1 === 'string' ? p1 : '') + thay; }).replace(/[ \t]{2,}/g, ' ').trim();
}
var RE_MA_THO_ = /\\[A-Za-z]+|\\\\|[_^]\{|(^|[^A-Za-z])Omega(?![A-Za-z])|\bC_\d/;
var MACRON_ = {A: 'Ā', E: 'Ē', I: 'Ī', O: 'Ō', U: 'Ū'};
// TeX -> chữ Unicode GIỮ NGHĨA (\overline{A} -> Ā, \not\vdots -> không ⋮, \Omega -> Ω, C_{10}^{3} -> C₁₀³)
function texSangChu_(s) {
  var x = chuanKhongChiaHet_(String(s || ''), 'chu').replace(/\$/g, '').replace(/\\\\(?=[A-Za-z])/g, '\\');
  var TREN = {'0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', n: 'ⁿ'};
  var DUOI = {'0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', n: 'ₙ', k: 'ₖ'};
  var doi = function (a, bang) { return a.split('').map(function (c) { return bang[c] || c; }).join(''); };
  for (var i = 0; i < 4; i++) {
    var x0 = x;
    x = x.replace(/\\(?:overline|bar)\s*\{\s*([A-Za-z])\s*\}/g, function (a, c) { return MACRON_[c] || c + '̄'; });
    x = x.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1/$2').replace(/\\binom\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, 'C($1,$2)')
      .replace(/\\(?:text|mathrm|mathbf|operatorname)\s*\{([^{}]*)\}/g, '$1');
    if (x === x0) break;
  }
  x = x.replace(/_\{([0-9nk]+)\}|_([0-9nk])/g, function (a, b, c) { return doi(b || c, DUOI); })
    .replace(/\^\{([0-9n]+)\}|\^([0-9n])/g, function (a, b, c) { return doi(b || c, TREN); });
  var L = {cdot: '·', times: '×', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', approx: '≈', Omega: 'Ω', cap: '∩', cup: '∪', pi: 'π', vdots: '⋮', Rightarrow: '⇒', mid: '|'};
  x = x.replace(/\\([A-Za-z]+)/g, function (a, t) { return L[t] || ''; }).replace(/(^|[^A-Za-z])Omega(?![A-Za-z])/g, '$1Ω');
  return x.replace(/\{,\}/g, ',').replace(/[{}\\]/g, '').replace(/\s+/g, ' ').trim();
}

/* ===================== SỐ / ĐỌC SỐ (kiểm câu cụt công thức) ===================== */
// '2/3' -> ['2/3','2 phần 3','hai phần ba']; '0,5' -> ['0,5','không phẩy năm']; '120' -> ['120','một trăm hai mươi']
function cacDangDocSo_(s) {
  s = String(s || '').trim().replace(/\{,\}/g, ',').replace(/\\dfrac/g, '\\frac');
  var doc = typeof soThanhChu_ === 'function' ? soThanhChu_ : function (n) { return String(n); };
  var CH = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  var m = /^\\frac\{(\d+)\}\{(\d+)\}$/.exec(s) || /^(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (m) {
    // v102.2: mọi cách đọc phân số tiếng Việt (tu_dien_doc_toan.py): "4 phần 3", "bốn phần ba", "bốn trên ba", "4 chia 3", "1,33" xấp xỉ
    var ra = [m[1] + '/' + m[2]];
    ['phần', 'trên', 'chia', 'chia cho'].forEach(function (n) { ra.push(m[1] + ' ' + n + ' ' + m[2], doc(+m[1]) + ' ' + n + ' ' + doc(+m[2])); });
    if (+m[2]) {
      var v = +m[1] / +m[2];
      [1, 2, 3].forEach(function (k) { var x = v.toFixed(k); if (Math.abs(+x - v) > 1e-12 || k === 1) ra.push(x.replace('.', ','), x); });
      if (Math.abs(v * 100 - Math.round(v * 100)) < 1e-9) ra.push(Math.round(v * 100) + ' phần trăm', Math.round(v * 100) + '%');
    }
    return ra;
  }
  m = /^(\d+)[.,](\d+)$/.exec(s);
  if (m) {
    var tung = m[2].split('').map(function (c) { return CH[+c]; }).join(' ');
    return [m[1] + ',' + m[2], m[1] + '.' + m[2], doc(+m[1]) + ' phẩy ' + (m[2].charAt(0) === '0' ? tung : doc(+m[2])), doc(+m[1]) + ' phẩy ' + tung];
  }
  m = /^(\d+)\s*%$/.exec(s);
  if (m) return [s, m[1] + ' phần trăm', doc(+m[1]) + ' phần trăm'];
  if (/^\d+$/.test(s)) return [s, doc(+s)];
  return [s];
}
// v99.1: biến thể cách đọc số tiếng Việt ("mươi tư", "mươi mốt", "mươi lăm", "linh" ↔ "lẻ", "nghìn" ↔ "ngàn") + nhóm
// nghìn "4.500" ↔ "4500" ↔ "4 500" -> câu đã đọc kết quả bằng chữ không bị Auto-fix nối thêm "bằng 144" (lỗi đọc lặp số)
function bienTheDocSo_(ds) {
  var ra = [];
  ds.forEach(function (d) {
    var v = [d];
    v.push(d.replace(/mươi bốn/g, 'mươi tư'), d.replace(/mươi một/g, 'mươi mốt'), d.replace(/(mươi|mười) năm/g, '$1 lăm'),
      d.replace(/ linh /g, ' lẻ '), d.replace(/nghìn/g, 'ngàn'));
    if (/^\d{4,}$/.test(d)) { var nh = d.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); v.push(nh, nh.replace(/\./g, ' ')); }
    if (/^\d{1,3}(\.\d{3})+$/.test(d)) v.push(d.replace(/\./g, ''));
    v.forEach(function (x) { if (ra.indexOf(x) < 0) ra.push(x); });
  });
  return ra;
}
function loiNoiSo_(loi, so) {
  var l = ' ' + String(loi || '').toLowerCase().replace(/\{,\}/g, ',').replace(/\s+/g, ' ') + ' ';
  return bienTheDocSo_(cacDangDocSo_(so)).some(function (d) {
    d = d.toLowerCase().replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
    return new RegExp('(^|[^\\d.,/])' + d + '(?![\\d/]|[.,]\\d)').test(l);
  });
}
function soKetQuaDong_(d) {
  var s = String(d || '').replace(/\{,\}/g, ',').replace(/\\dfrac/g, '\\frac');
  if (s.indexOf('=') < 0) return null;
  var ve = s.slice(s.lastIndexOf('=') + 1).trim().replace(/\.$/, '').replace(/\\(?:text|mathrm)\{[^{}]*\}/g, '').trim();
  return /^(\\frac\{\d+\}\{\d+\}|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?\s*%?)$/.test(ve) ? ve.replace(/\s+/g, '') : null;
}

/* ===================== ĐỌC LẶP ĐỀ ===================== */
function ngram3_(s) {
  var w = String(s || '').toLowerCase().match(/[0-9a-zà-ỹđ]+/g) || [], o = {};
  for (var i = 0; i + 2 < w.length; i++) o[w[i] + ' ' + w[i + 1] + ' ' + w[i + 2]] = 1;
  return o;
}
// chỉ số các cảnh đọc lại >= 60 % cụm 3 từ của đề (cảnh đọc đề đầu tiên được giữ)
function canhLapDe_(kb) {
  var de = ngram3_(kb && kb.de_bai), nDe = Object.keys(de).length;
  if (nDe < 6) return [];
  var doc = [];
  (kb.canh || []).forEach(function (c, i) {
    var g = ngram3_(c && c.loi_thoai), k = Object.keys(g), chung = k.filter(function (x) { return de[x]; }).length;
    if (k.length && chung >= 5 && chung / Math.max(1, Math.min(nDe, k.length)) >= 0.6) doc.push(i);
  });
  return doc.slice(1);
}

/* ===================== XÁC SUẤT: RÚT MẪU (nhóm theo GIÁ TRỊ, vét cạn có trần) ===================== */
function v2_(n) { n = Math.abs(n); if (!n) return 99; var k = 0; while (n % 2 === 0) { n /= 2; k++; } return k; }
function viTuNhan_(nhan) {
  var s = chuanKhongChiaHet_(String(nhan || ''), 'chu').toLowerCase().replace(/\\text\s*\{\s*không\s*\}\s*(?:\\vdots|⋮)/g, ' không ⋮ ').replace(/\\vdots/g, '⋮').replace(/\$/g, '');
  var dk = [], m, re = /(không\s*(?:chia hết cho|⋮)|chia hết cho|⋮)\s*(\d+)/g;
  while ((m = re.exec(s))) {
    (function (k, phu) { if (k) dk.push(function (v) { return phu ? v % k !== 0 : v % k === 0; }); })(+m[2], /^không/.test(m[1]));
  }
  var s2 = s.replace(re, ' ');
  if (/(^|[^à-ỹa-z])chẵn([^à-ỹa-z]|$)/.test(s2)) dk.push(function (v) { return v % 2 === 0; });
  if (/(^|[^à-ỹa-z])lẻ([^à-ỹa-z]|$)/.test(s2)) dk.push(function (v) { return Math.abs(v % 2) === 1; });
  return dk.length ? function (v) { return dk.every(function (f) { return f(v); }); } : null;
}
function suyBienCo_(van) {
  var t = String(van || '').toLowerCase(), m;
  if ((m = /tích[^.;?]{0,40}?(?:chia hết cho|⋮|\\vdots)\s*(\d+)/.exec(t))) return {loai: 'tich_chia_het', so: +m[1], phu_dinh: /tích[^.;?]{0,30}?không\s*(?:chia hết|⋮)/.test(t)};
  if (/tích[^.;?]{0,30}?(?:là\s*)?(?:một\s*)?số chẵn/.test(t)) return {loai: 'tich_chia_het', so: 2};
  if (/tích[^.;?]{0,30}?(?:là\s*)?(?:một\s*)?số lẻ/.test(t)) return {loai: 'tich_chia_het', so: 2, phu_dinh: true};
  if ((m = /tổng[^.;?]{0,40}?(?:chia hết cho|⋮|\\vdots)\s*(\d+)/.exec(t))) return {loai: 'tong_chia_het', so: +m[1], phu_dinh: /tổng[^.;?]{0,30}?không\s*(?:chia hết|⋮)/.test(t)};
  if (/tổng[^.;?]{0,30}?(?:là\s*)?(?:một\s*)?số chẵn/.test(t)) return {loai: 'tong_chia_het', so: 2};
  if (/tổng[^.;?]{0,30}?(?:là\s*)?(?:một\s*)?số lẻ/.test(t)) return {loai: 'tong_chia_het', so: 2, phu_dinh: true};
  if ((m = /tổng[^.;?]{0,30}?(bằng|lớn hơn|nhỏ hơn|không nhỏ hơn|không vượt quá|ít nhất là)\s*(\d+)/.exec(t))) {
    return {loai: {'bằng': 'tong_bang', 'lớn hơn': 'tong_lon_hon', 'nhỏ hơn': 'tong_nho_hon',
      'không nhỏ hơn': 'tong_it_nhat', 'ít nhất là': 'tong_it_nhat', 'không vượt quá': 'tong_toi_da'}[m[1]], so: +m[2]};
  }
  if ((m = /ít nhất (?:một|1)\s*(?:viên|quả|thẻ|bạn|người)?\s*(?:bi\s*)?(?:màu\s*)?(đỏ|xanh lá|xanh|vàng|trắng|đen|nữ|nam|chẵn|lẻ)/.exec(t))) {
    return {loai: 'it_nhat_mot', nhom: m[1]};
  }
  if ((m = /(?:đúng|có)\s*(\d+|hai|ba|một)\s*(?:viên|quả|thẻ|bạn|người)?\s*(?:bi\s*)?(?:màu\s*)?(đỏ|xanh lá|xanh|vàng|trắng|đen|nữ|nam|chẵn|lẻ)/.exec(t))) {
    var sl = ({'một': 1, 'hai': 2, 'ba': 3})[m[1]] || +m[1];
    return {loai: 'dung', nhom: m[2], so_luong: sl};
  }
  if (/cùng màu/.test(t)) return {loai: 'cung_nhom'};
  if (/khác màu|đủ (?:ba|3) màu|ba màu khác nhau/.test(t)) return {loai: 'khac_nhom'};
  return null;
}
function timNhomRutMau_(nhom) {
  return function (x) {
    if (typeof x === 'number' && x >= 0 && x < nhom.length) return x;
    var s = String(x || '').trim().toLowerCase();
    if (!s) return null;
    for (var i = 0; i < nhom.length; i++) {
      var n = texSangChu_(nhom[i] && nhom[i].nhan).toLowerCase();
      if (s === n || n.split(/\s+/).indexOf(s) >= 0 || n.indexOf('màu ' + s) >= 0 || n === 'bi ' + s) return i;
    }
    for (var j = 0; j < nhom.length; j++) {
      if (texSangChu_(nhom[j] && nhom[j].nhan).toLowerCase().indexOf(s) >= 0) return j;
    }
    return null;
  };
}
function thoaBienCo_(gt, bc, nhomBo, timNhom) {
  if (!bc || !bc.loai) return null;
  var loai = bc.loai, ok;
  if (/^(tich_chia_het|tong_chia_het|tong_bang|tong_lon_hon|tong_nho_hon|tong_it_nhat|tong_toi_da)$/.test(loai)) {
    if (gt.some(function (v) { return typeof v !== 'number'; })) return null;
    var tich = 1, tong = 0, k = +bc.so || 0;
    gt.forEach(function (v) { tich *= v; tong += v; });
    if (loai === 'tich_chia_het') ok = !!k && tich % k === 0;
    else if (loai === 'tong_chia_het') ok = !!k && tong % k === 0;
    else if (loai === 'tong_bang') ok = tong === +bc.so;
    else if (loai === 'tong_lon_hon') ok = tong > +bc.so;
    else if (loai === 'tong_nho_hon') ok = tong < +bc.so;
    else if (loai === 'tong_it_nhat') ok = tong >= +bc.so;
    else ok = tong <= +bc.so;
  } else if (loai === 'it_nhat_mot' || loai === 'dung' || loai === 'khong_co') {
    if (!Array.isArray(nhomBo) || typeof timNhom !== 'function') return null;
    var g = timNhom(bc.nhom);
    if (g === null) return null;
    var demG = nhomBo.filter(function (gi) { return gi === g; }).length;
    ok = loai === 'it_nhat_mot' ? demG >= 1 : loai === 'khong_co' ? demG === 0 : demG === (+bc.so_luong || 0);
  } else if (loai === 'cung_nhom') {
    if (!Array.isArray(nhomBo) || !nhomBo.length || nhomBo.some(function (gi) { return gi < 0; })) return null;
    ok = nhomBo.every(function (gi) { return gi === nhomBo[0]; });
  } else if (loai === 'khac_nhom') {
    if (!Array.isArray(nhomBo) || !nhomBo.length || nhomBo.some(function (gi) { return gi < 0; })) return null;
    var tapG = {};
    ok = nhomBo.every(function (gi) { if (tapG[gi]) return false; tapG[gi] = 1; return true; });
  } else {
    return null;
  }
  return bc.phu_dinh ? !ok : ok;
}
function nhomTuBienCo_(gt, bc) {
  if (!bc) return [];
  var k = +bc.so;
  if (bc.loai === 'tich_chia_het' && k === 4) return [
    {nhan: '\\vdots 4', mau: 'vang', phan_tu: gt.filter(function (v) { return v2_(v) >= 2; })},
    {nhan: '\\text{chẵn, không } \\vdots 4', mau: 'cyan', phan_tu: gt.filter(function (v) { return v2_(v) === 1; })},
    {nhan: '\\text{lẻ}', mau: 'xam', phan_tu: gt.filter(function (v) { return v % 2 !== 0; })}];
  if (bc.loai === 'tich_chia_het' && k >= 2) return [
    {nhan: '\\vdots ' + k, mau: 'vang', phan_tu: gt.filter(function (v) { return v % k === 0; })},
    {nhan: '\\text{không } \\vdots ' + k, mau: 'xam', phan_tu: gt.filter(function (v) { return v % k !== 0; })}];
  return [{nhan: '\\text{chẵn}', mau: 'cyan', phan_tu: gt.filter(function (v) { return v % 2 === 0; })},
    {nhan: '\\text{lẻ}', mau: 'hong', phan_tu: gt.filter(function (v) { return v % 2 !== 0; })}];
}
function toHop_(n, k) { if (k < 0 || k > n) return 0; var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
function ucln_(a, b) { while (b) { var t = a % b; a = b; b = t; } return Math.abs(a); }
// giá trị xác suất trong chuỗi đáp án -> {p, sai} | null
function giaTriDapAn_(dap) {
  var s = String(dap || '').replace(/\{,\}/g, ','), m;
  if ((m = /\\[dt]?frac\s*\{\s*(\d+)\s*\}\s*\{\s*(\d+)\s*\}/.exec(s) || /(^|[^\d.,])(\d+)\s*\/\s*(\d+)(?![\d.,])/.exec(s))) {
    var a = m.length === 4 ? +m[2] : +m[1], b = m.length === 4 ? +m[3] : +m[2];
    return b ? {p: a / b, sai: 1e-9} : null;
  }
  if ((m = /(^|[^\d.,])(\d+(?:[.,](\d+))?)\s*%/.exec(s))) return {p: parseFloat(m[2].replace(',', '.')) / 100, sai: 5 * Math.pow(10, -((m[3] || '').length + 3))};
  if ((m = /(^|[^\d.,])(0[.,](\d+))(?!\d)/.exec(s))) return {p: parseFloat(m[2].replace(',', '.')), sai: 5 * Math.pow(10, -(m[3].length + 1))};
  return null;
}
// rut_mau: {phan_tu, nhom (theo giá trị), n_omega, n_a, p, khop}
function tinhRutMau_(ts, kb) {
  ts = ts || {};
  var de = String((kb && kb.de_bai) || ''), sua = [];
  var coBiDe = /viên bi|(?:^|[^a-zà-ỹ0-9_])bi(?![a-zà-ỹ0-9_])|quả cầu|quả bóng/i.test(de);
  // v102.1: AI ghi vat="bi" cho đề không có bi (trạm phát tín hiệu, học sinh...) -> bỏ, suy lại từ đề
  var vat = /^(the|bi|xuc_xac)$/.test(ts.vat) && !(ts.vat === 'bi' && !coBiDe) ? ts.vat : /xúc xắc/i.test(de) ? 'xuc_xac' : coBiDe ? 'bi' : 'the';
  if (vat === 'bi') return {vat: 'bi', sua: sua};   // bi cùng màu không đánh số: nhóm theo số lượng là đúng bản chất (Python dựng chi tiết)
  var gt;
  if (Array.isArray(ts.phan_tu) && ts.phan_tu.length) gt = ts.phan_tu.map(Number).filter(isFinite).slice(0, 40);
  else {
    var tu = 1, den = +(ts.den || ts.N) || 0, m;
    if (vat === 'xuc_xac') den = 6;
    else if (!den && (m = /(?:từ|đánh số)\s*(\d+)\s*(?:đến|tới|-)\s*(\d+)/.exec(de))) { tu = +m[1]; den = +m[2]; }
    else if (!den && (m = /(\d+)\s*(?:tấm\s*)?thẻ/.exec(de))) den = +m[1];
    den = den || 10; gt = [];
    for (var v = tu; v <= Math.min(den, tu + 39); v++) gt.push(v);
  }
  var k = +ts.k, m2;
  if (!k && (m2 = /(?:lấy|chọn|rút|bốc)\s*(?:ra\s*)?(?:ngẫu nhiên\s*)?(?:đồng thời\s*|cùng lúc\s*)?(\d+)/i.exec(de))) k = +m2[1];
  k = Math.max(1, Math.min(k || 2, gt.length));
  var bc = ts.bien_co && ts.bien_co.loai ? ts.bien_co : suyBienCo_(de);
  // nhóm THEO GIÁ TRỊ — tuyệt đối không tô theo chỉ số ô
  var nhom = [], hong = false;
  (Array.isArray(ts.nhom) ? ts.nhom : []).slice(0, 5).forEach(function (g) {
    if (hong || !g) return;
    var ds;
    if (Array.isArray(g.phan_tu) && g.phan_tu.length) ds = g.phan_tu.map(Number).filter(function (x) { return gt.indexOf(x) >= 0; });
    else {
      var f = viTuNhan_(g.nhan);
      if (!f) { hong = true; return; }
      ds = gt.filter(f);
      sua.push('rut_mau: nhóm "' + texSangChu_(g.nhan) + '" ghi số lượng -> tô theo giá trị [' + ds.join(', ') + ']');
    }
    nhom.push({nhan: g.nhan, mau: g.mau, phan_tu: ds});
  });
  if (hong || !nhom.length) { nhom = bc ? nhomTuBienCo_(gt, bc) : []; if (nhom.length) sua.push('rut_mau: dựng nhóm từ bản chất biến cố'); }
  var da = {};
  nhom.slice().sort(function (a, b) { return a.phan_tu.length - b.phan_tu.length; }).forEach(function (g) {
    g.phan_tu = g.phan_tu.filter(function (v) { if (da[v]) return false; da[v] = 1; return true; });
  });
  nhom = nhom.filter(function (g) { return g.phan_tu.length; });
  var hoanLai = !!ts.co_hoan_lai || vat === 'xuc_xac';
  var nhomCuaGt = gt.map(function (v) {
    for (var gi = 0; gi < nhom.length; gi++) if (nhom[gi].phan_tu.indexOf(v) >= 0) return gi;
    return -1;
  });
  var timNhom = timNhomRutMau_(nhom);
  var nO = hoanLai ? Math.pow(gt.length, k) : toHop_(gt.length, k), nA = null;
  if (bc) {
    var dem = 0, n = gt.length, tong = 0, huyDem = false;
    if (nO <= TRAN_VET_CAN_) {
      // vét cạn tổ hợp (không hoàn lại) / chỉnh hợp lặp (có hoàn lại / xúc xắc)
      var chi = [];
      var duyet = function (bd, sau) {
        if (huyDem) return;
        if (sau === k) {
          tong++;
          var ket = thoaBienCo_(chi.map(function (i) { return gt[i]; }), bc, chi.map(function (i) { return nhomCuaGt[i]; }), timNhom);
          if (ket === null) { huyDem = true; dem = null; return; }
          if (ket) dem++;
          return;
        }
        for (var i = hoanLai ? 0 : bd; i < n; i++) { chi.push(i); duyet(i + 1, sau + 1); chi.pop(); if (huyDem) return; }
      };
      duyet(0, 0);
      nA = dem;
    } else {
      // n(Ω) quá lớn: lấy mẫu 20 000 lần (hạt giống cố định) -> ước lượng, không treo script
      var hat = 96, ngau = function () { hat = (hat * 1103515245 + 12345) % 2147483648; return hat / 2147483648; };
      for (var lan = 0; lan < 20000; lan++) {
        var chon = [], nhomChon = [], co = {};
        while (chon.length < k) { var j = Math.floor(ngau() * n); if (hoanLai || !co[j]) { co[j] = 1; chon.push(gt[j]); nhomChon.push(nhomCuaGt[j]); } }
        var ketM = thoaBienCo_(chon, bc, nhomChon, timNhom);
        if (ketM === null) { dem = null; break; }
        if (ketM) dem++;
      }
      nA = dem === null ? null : Math.round(dem / 20000 * nO);
    }
  }
  var kq = {vat: vat, k: k, phan_tu: gt, nhom: nhom, n_omega: nO, bien_co: bc, vet_can: nO <= TRAN_VET_CAN_, sua: sua};
  if (nA !== null) {
    var g = ucln_(nA, nO) || 1;
    kq.n_a = nA; kq.p = nA / nO; kq.p_tex = nA % nO === 0 ? String(nA / nO) : '\\dfrac{' + nA / g + '}{' + nO / g + '}';
    var d = giaTriDapAn_((kb && (kb.dap_an_cuoi || kb.dap_an)) || '');
    kq.khop = d ? Math.abs(d.p - kq.p) <= (kq.vet_can ? d.sai : Math.max(d.sai, 0.01)) : null;
  }
  return kq;
}
// so_do_cay / luoi_bayes / cot_phan_phoi: kiểm số học tối thiểu (tổng nhánh = 1, P(A|B) khớp đáp án)
function docTiLe_(x) {
  if (typeof x === 'number') return x;
  var s = String(x || '').replace(/\{,\}/g, ',').replace(/\s/g, ''), m;
  if ((m = /^\\[dt]?frac\{(\d+)\}\{(\d+)\}$/.exec(s) || /^(\d+)\/(\d+)$/.exec(s))) return +m[2] ? +m[1] / +m[2] : null;
  if ((m = /^(\d+(?:[.,]\d+)?)%$/.exec(s))) return parseFloat(m[1].replace(',', '.')) / 100;
  return /^\d+(?:[.,]\d+)?$/.test(s) ? parseFloat(s.replace(',', '.')) : null;
}
function kiemBayes_(ts, kb) {
  var A = ts.A || {}, pa = docTiLe_(A.p != null ? A.p : ts.p_A), pba = docTiLe_(ts.p_B_A), pbna = docTiLe_(ts.p_B_khong_A);
  if (pa === null || pba === null || pbna === null || !(pa > 0 && pa < 1)) return {hop_le: false};
  var pb = pa * pba + (1 - pa) * pbna, p = ts.hoi === 'B' || ts.hoi === 'toan_phan' ? pb : (pb ? pa * pba / pb : null);
  var d = giaTriDapAn_((kb && (kb.dap_an_cuoi || kb.dap_an)) || '');
  return {hop_le: true, p: p, khop: d && p !== null ? Math.abs(d.p - p) <= Math.max(d.sai, 1e-4) : null};
}

/* ===================== AUTO-FIX TỔNG ===================== */
function tuSuaSanKhau_(kb, r) {
  var sua = [];
  if (!kb || !kb.khung4tang || typeof kb.khung4tang !== 'object') return sua;
  var k4 = kb.khung4tang;
  if (r && r.chi_dao && !kb.chi_dao) kb.chi_dao = String(r.chi_dao).slice(0, 200);
  var q = chonSanKhau_(kb, r);
  kb._v96_loi = [];
  if ((kb.mon || (r || {}).mon) === 'XAC_SUAT' && kb.kieu_video !== 'DAI_10_PHUT' && !/-10P$/i.test(kb.id || (r || {}).id || '')) {
    var cacBuoc = k4.buoc || [];
    (kb.canh || []).forEach(function (c, i) {
      if (!c || !/biểu đồ (?:cột|t[ỉỷ] lệ)/i.test(c.loi_thoai || '')) return;
      var b = cacBuoc.filter(function (x) { return x && Number(x.canh) === Number(c.so || i+1); })[0] || cacBuoc[i];
      if (b && b.hanh_dong && typeof b.hanh_dong.pha === 'string' && q.loai === 'rut_mau') return; // Python dựng biểu đồ ngay mốc lời trong bước.
      else if (['cot_phan_phoi', 'luoi_bayes', 'so_do_cay', 'tu_sinh_svg'].indexOf(q.loai) < 0 && !k4.tu_sinh && !(b && b.doi_chieu)) {
        c.loi_thoai = c.loi_thoai.replace(/biểu đồ (?:cột(?: tần suất)?|t[ỉỷ] lệ)/gi, 'kết quả đếm');
        sua.push('đồng bộ lời kiểm chứng với sân khấu ở cảnh ' + (i+1));
      }
    });
  }
  // v101.5: đã định tuyến vào sân khấu 2D chuyên dụng (chỉ đạo / AI chọn rõ) -> đồng bộ hợp đồng, không để sót san_khau_dich = tu_sinh_svg
  // (nếu sót, dungTuSinh_ vẫn đòi mã tu_sinh và Mắt thần báo nhầm tu_sinh_hong dù sân khấu chuyên dụng đã dựng hợp lệ)
  if (kb.san_khau_dich === 'tu_sinh_svg' && (q.nguon === 'chi_dao' || q.nguon === 'ai') && LOAI_SAN_KHAU_.indexOf(q.loai) >= 0) {
    kb.san_khau_dich = q.loai;
    delete kb.tu_sinh_hong;
    sua.push('san_khau_dich tu_sinh_svg -> ' + q.loai + ' (khớp định tuyến ' + q.nguon + ')');
  }
  if (q.loai === '3d_vector' && thucTeNgan_(kb, r)) delete k4.san_khau;
  if (q.loai === 'tu_sinh_svg') {
    kb.san_khau_dich = q.loai;
    if (k4.san_khau && k4.san_khau.loai !== q.loai) delete k4.san_khau;
    var vanSk = [kb.de_bai, r && r.de_bai, kb.can_tim, kb.chu_de].filter(Boolean).join(' ');
    var tenK3 = k4.canh_3d_vector && k4.canh_3d_vector.khuon && (typeof tenKhuon_ === 'function' ? tenKhuon_(k4.canh_3d_vector.khuon) : k4.canh_3d_vector.khuon);
    if (k4.canh_3d_vector && (!tenK3 || !khopKhuon3DRo_(vanSk, tenK3))) {
      delete k4.canh_3d_vector;
      sua.push('gỡ canh_3d_vector không khớp rõ 8 khuôn 3D -> chuyển tuyến tu_sinh_svg');
    }
  } else if (q.loai !== 'hinh_hoc' && q.loai !== '3d_vector') {
    var cu = k4.san_khau && typeof k4.san_khau === 'object' ? k4.san_khau : {};
    var ts = cu.loai === q.loai && cu.tham_so && typeof cu.tham_so === 'object' ? cu.tham_so : {};
    var c3 = k4.canh_3d_vector || {};
    if (q.loai === 'rut_mau' && !Object.keys(ts).length && c3.khuon === 'luoi_the_bi_xac_suat' && c3.tham_so) { ts = JSON.parse(JSON.stringify(c3.tham_so)); delete ts.chon; }
    if (q.loai === 'rut_mau') {
      var rm = tinhRutMau_(ts, kb);
      sua = sua.concat(rm.sua);
      if (rm.vat !== 'bi') {
        ts.vat = rm.vat; ts.k = rm.k; ts.phan_tu = rm.phan_tu;
        ts.nhom = rm.nhom.map(function (g) { return {nhan: chuanKhongChiaHet_(g.nhan, 'tex'), mau: g.mau, phan_tu: g.phan_tu}; });
        if (rm.bien_co) ts.bien_co = rm.bien_co;
        if (rm.khop === false) kb._v96_loi.push('XS_SAI_DAP_SO: máy đếm n(A) = ' + rm.n_a + ', n(Ω) = ' + rm.n_omega + ' -> P(A) = ' + texSangChu_(rm.p_tex) +
          (rm.vet_can ? '' : ' (ước lượng lấy mẫu)') + ' khác đáp án "' + (kb.dap_an_cuoi || kb.dap_an) + '". Kiểm lại cách đếm biến cố.');
      }
    } else if (q.loai === 'luoi_bayes') {
      var kbz = kiemBayes_(ts, kb);
      if (kbz.hop_le && kbz.khop === false) kb._v96_loi.push('XS_SAI_DAP_SO: lưới Bayes tính được ' + kbz.p.toFixed(4) + ' khác đáp án "' + (kb.dap_an_cuoi || kb.dap_an) + '".');
    }
    k4.san_khau = {loai: q.loai, tham_so: ts, pha: Array.isArray(cu.pha) && cu.loai === q.loai ? cu.pha : []};
    if (q.chi_dao) k4.san_khau.chi_dao = q.chi_dao;
    // sân khấu 2D thay khuôn 3D: bỏ khuôn sai ngữ cảnh (lưới thẻ cũ / hộp nhét vào đề đại số)
    if (k4.canh_3d_vector) { delete k4.canh_3d_vector; sua.push('sân khấu 2D ' + q.loai + ' (' + q.nguon + ') thay khuôn 3D'); }
    else sua.push('sân khấu 2D ' + q.loai + ' (' + q.nguon + ')');
  } else if (k4.san_khau && q.loai === '3d_vector') { delete k4.san_khau; }
  sua = sua.concat(tuSuaKyHieuV96_(kb), tuSuaDocLapDe_(kb), tuSuaCutCongThuc_(kb));
  return sua;
}
// ký hiệu "không chia hết" + mã thô ở trường chữ thường (Intro / Outro / CTA)
function tuSuaKyHieuV96_(kb) {
  var dem = 0, k4 = kb.khung4tang || {};
  var doi = function (o, k, kieu) { if (o && typeof o[k] === 'string') { var m = chuanKhongChiaHet_(o[k], kieu); if (m !== o[k]) { o[k] = m; dem++; } } };
  (k4.buoc || []).forEach(function (b) {
    doi(b, 'tieu_de', 'tron'); doi(b, 'nhan', 'tron');
    (b.the || []).forEach(function (t) {
      if (Array.isArray(t.dong)) t.dong = t.dong.map(function (d) { var m = chuanKhongChiaHet_(d, 'tex'); if (m !== d) dem++; return m; });
      doi(t, 'noi_dung', 'tron'); doi(t, 'nhan', 'tron');
    });
  });
  (k4.de_ghim || []).forEach(function (d) { doi(d, 'nhan', 'tex'); });
  (kb.canh || []).forEach(function (c) {
    if (Array.isArray(c.noi_dung_man_hinh)) c.noi_dung_man_hinh = c.noi_dung_man_hinh.map(function (d) { return typeof d === 'string' ? chuanKhongChiaHet_(d, 'tex') : d; });
  });
  (kb.tom_tat_3_buoc || []).forEach(function (d) { doi(d, 'chien_thuat', 'tron'); doi(d, 'cong_thuc', 'tex'); });
  ['tieu_de_intro', 'phu_de_intro', 'cau_hook', 'cta', 'nhan_thi'].forEach(function (k) {
    if (typeof kb[k] === 'string' && (RE_MA_THO_.test(kb[k]) || RE_KHONG_CHIA_HET_.test(kb[k]))) { kb[k] = texSangChu_(kb[k]); dem++; }
    RE_KHONG_CHIA_HET_.lastIndex = 0;
  });
  return dem ? ['v96: chuẩn ký hiệu "không chia hết" / mã TeX thô ở ' + dem + ' chỗ'] : [];
}
// đọc đề đúng 1 lần: bỏ cảnh mở đầu / nhắc lại đọc lại đề, đánh số lại cảnh + bước khung 4 tầng
function tuSuaDocLapDe_(kb) {
  var lap = canhLapDe_(kb);
  if (!lap.length) return [];
  var xoa = lap.filter(function (i) { return /^(mo_dau|hook|de_bai|nhac_lai|dat_van_de|nhac_de)$/.test(String((kb.canh[i] || {}).loai || '')); });
  // giữ cảnh mo_dau ngắn nhất làm câu hỏi nếu cảnh bị trùng là de_bai đầu tiên -> đơn giản: luôn giữ cảnh đọc đề ĐẦU TIÊN
  if (!xoa.length) return [];
  var giu = [], moi = {};
  kb.canh.forEach(function (c, i) { if (xoa.indexOf(i) < 0) { moi[i + 1] = giu.length + 1; giu.push(c); } });
  giu.forEach(function (c, i) { c.so = i + 1; });
  kb.canh = giu;
  ((kb.khung4tang || {}).buoc || []).forEach(function (b) {
    if (b && b.canh !== undefined) {
      var c = +b.canh, t = c;
      while (t > 1 && moi[t] === undefined) t--;
      b.canh = moi[t] || 1;
      if (c && moi[c] === undefined && b.khi_noi) delete b.khi_noi;
    }
  });
  return ['v96: bỏ ' + xoa.length + ' cảnh đọc lặp đề (đọc đề đúng 1 lần)'];
}
// v102: câu CUỐI của lời thoại chỉ là GIẢI THÍCH KHÁI NIỆM / LÝ THUYẾT (vd "Đạo hàm theo thời gian cho mình mối liên hệ giữa hai vận tốc")
// -> KHÔNG phải vế trái của một phép tính, tuyệt đối không nối "bằng <số>" (trước đây Auto-fix chèn "bằng 0" vô nghĩa vào loại câu này).
// Chỉ coi là câu giải thích khi có dấu hiệu giảng khái niệm và KHÔNG có dấu hiệu đang tính ("ta có", thay, nhân, cộng, trừ, chia, tính, bằng, được).
function laCauGiaiThichKhaiNiem_(loi) {
  var cau = String(loi || '').split(/[.!?…]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  var cuoi = cau.length ? cau[cau.length - 1] : '';
  if (!cuoi) return false;
  var tinh = /(?:^|\s)(?:ta\s+có|thay|nhân|cộng|trừ|chia|tính|bằng|được|ra\s*$|suy\s+ra|vậy)(?:\s|$)/i.test(cuoi) || /\d/.test(cuoi) || /bằng\s*$/i.test(cuoi);
  var khaiNiem = /mối\s+liên\s+hệ|liên\s+hệ\s+giữa|quan\s+hệ\s+giữa|cho\s+(?:mình|ta|chúng\s+ta|bạn|biết)|nghĩa\s+là|tức\s+là|giúp|thể\s+hiện|biểu\s+diễn|mô\s+tả|áp\s+dụng|dùng\s+khi|khi\s+nào|vì\s+sao|tại\s+sao|bản\s+chất|ý\s+nghĩa|khái\s+niệm|quy\s+tắc|định\s+lý|nguyên\s+lý|hiểu\s+rằng|nhớ\s+rằng|lưu\s+ý/i.test(cuoi);
  if (tinh) return false;
  return khaiNiem || cuoi.split(/\s+/).length >= 16;
}
// đọc đủ công thức: lời thoại phải nói ra số kết quả của dòng màn hình "... = số"
function tuSuaCutCongThuc_(kb) {
  var dem = 0;
  (kb.canh || []).forEach(function (c) {
    if (!c || !Array.isArray(c.noi_dung_man_hinh) || /ket_luan|bai_hoc|cta/.test(String(c.loai || ''))) return;
    c.noi_dung_man_hinh.forEach(function (d) {
      var so = soKetQuaDong_(d);
      if (!so || loiNoiSo_(c.loi_thoai, so)) return;
      if (laCauGiaiThichKhaiNiem_(c.loi_thoai)) return;   // v102: câu giải thích khái niệm không bị nối "bằng <số>"
      // v99.1: câu đã kết bằng "bằng / là <một con số>" (AI đọc kết quả theo cách khác) -> không nối thêm vế lặp
      if (/(?:bằng|=|là|được)\s*[\d.,/]+\s*[^\s\d]{0,12}\s*[.!…]*\s*$/i.test(String(c.loi_thoai || ''))) return;
      var hien = so.replace(/\\frac\{(\d+)\}\{(\d+)\}/, '$1/$2');
      c.loi_thoai = String(c.loi_thoai || '').replace(/\s*[.!…]*\s*$/, '') + ' bằng ' + hien + '.';
      dem++;
    });
  });
  return dem ? ['v96: bổ sung đáp số vào ' + dem + ' câu đọc cụt công thức'] : [];
}
// lỗi cứng còn lại sau Auto-fix
function loiSanKhau_(kb) {
  var nang = (kb && kb._v96_loi) || [];
  if (!kb || !kb.khung4tang) return nang;
  var lap = canhLapDe_(kb);
  if (lap.length) nang = nang.concat(['KB_DOC_LAP_DE: cảnh ' + lap.map(function (i) { return i + 1; }).join(', ') + ' đọc lại đề lần nữa. Chỉ đọc tóm tắt đề ĐÚNG 1 lần (1-2 câu, 5-7 giây).']);
  var cut = [];
  (kb.canh || []).forEach(function (c, i) {
    (c && Array.isArray(c.noi_dung_man_hinh) ? c.noi_dung_man_hinh : []).forEach(function (d) {
      var so = soKetQuaDong_(d);
      if (so && !loiNoiSo_(c.loi_thoai, so) && !laCauGiaiThichKhaiNiem_(c.loi_thoai) && !/ket_luan|bai_hoc|cta/.test(String(c.loai || ''))) cut.push('cảnh ' + (i + 1) + ' (' + so + ')');
    });
  });
  if (cut.length) nang.push('KB_CUT_CONG_THUC: lời thoại không đọc ra kết quả ' + cut.slice(0, 3).join(', ') + '. Đọc đủ biểu thức và đáp số.');
  var tho = ['tieu_de_intro', 'phu_de_intro', 'cau_hook', 'cta'].filter(function (k) { return typeof kb[k] === 'string' && RE_MA_THO_.test(kb[k]); });
  if (tho.length) nang.push('MA_THO_HIEN_THI: mã TeX thô ở ' + tho.join(', ') + ' (trường chữ thường không dựng KaTeX).');
  return nang;
}

/* ===================== PROMPT ===================== */
function huongDanSanKhau_(r) {
  var lop = String((r && r.lop) || ''), cd = docChiDao_((r && r.chi_dao) || '');
  var bayes = lop === '12' ? ' | {"loai":"luoi_bayes","tham_so":{"A":{"nhan":"mắc bệnh","p":"1%"},"B":{"nhan":"dương tính"},"p_B_A":"99%","p_B_khong_A":"5%","hoi":"A|B"},"pha":[vuong, cat_doc, cat_ngang, giao, ket]} (CHỈ lớp 12: xét nghiệm, kiểm định, Bayes)' : '';
  return 'SÂN KHẤU 2D (v96, tầng 2): thêm "khung4tang.san_khau" = {"loai","tham_so","pha":[{"ten","khi_noi":"cụm NGUYÊN VĂN lời đọc lúc chuyển pha"}]}. Máy TỰ TÍNH mọi con số (n(Ω), n(A), P, tích các nhánh, điểm tối ưu) và đối chiếu đáp án. ' +
    'XÁC SUẤT: {"loai":"rut_mau","tham_so":{"vat":"the|bi|xuc_xac","tu":1,"den":10,"k":3,"bien_co":{"loai":"tich_chia_het|tong_chia_het|tong_bang|tong_lon_hon|tong_nho_hon|it_nhat_mot|dung|cung_nhom|khac_nhom","so":4,"phu_dinh":false},' +
    '"nhom":[{"nhan":"\\\\vdots 4","mau":"vang","phan_tu":[4,8]},{"nhan":"\\\\text{chẵn, không } \\\\vdots 4","mau":"cyan","phan_tu":[2,6,10]},{"nhan":"\\\\text{lẻ}","mau":"xam","phan_tu":[1,3,5,7,9]}]},' +
    '"pha":[hien, nhom, khong_gian_mau, thu {"chon":[1,2,3] = GIÁ TRỊ trên thẻ}, doi, ket]} — nhóm BẮT BUỘC liệt kê GIÁ TRỊ phần tử (phan_tu), cấm chỉ ghi số lượng; pha "thu"/"doi" lúc giảng biến cố đối chọn bộ thuộc \\overline{A}, pha "ket" (chốt P(A)) chọn bộ THỎA A' +
    ' | {"loai":"so_do_cay","tham_so":{"tang":["Lần 1","Lần 2"],"goc":{"con":[{"nhan":"Trúng","p":"0,8","con":[{"nhan":"Trúng","p":"0,8"},{"nhan":"Trượt","p":"0,2"}]},{"nhan":"Trượt","p":"0,2","con":[...]}]},"duong":[[0,1],[1,0]] (chỉ số nhánh của các đường thỏa)},"pha":[goc, tang_1, tang_2, duong, tich, ket]}' + bayes +
    ' | {"loai":"cot_phan_phoi","tham_so":{"nhi_thuc":{"n":5,"p":"0,25"} hoặc "cot":[{"nhan":"0","p":"1/8"}...],"dich":[3,4,5]},"pha":[truc, cot, dich, cong, ket]}. ' +
    'THỰC TẾ KHÔNG CÓ VẬT KHỐI: {"loai":"kinh_te_do_thi","tham_so":{"ham":"(20-x)(200+20x)","bien":"x","mien":[0,20],"kieu":"max","ten_ham":"L","nhan_bien":"Giảm giá x (nghìn đồng)","phu":[{"ten":"Giá bán","ham":"30-x","don_vi":"k"}]},"pha":[truc, ve, keo, toi_uu, ket]}' +
    ' | {"loai":"so_do_2d","tham_so":{"mau":"song_bo|day_cap|cong_parabol|rao_tuong|thang_tuong","tham_so":{"rong":3,"dai":8} (day_cap: h1,h2,d; cong_parabol: rong,cao; rao_tuong: L; thang_tuong: h),"bien":"x","mien":[0,8],"ham":"tổng thời gian/độ dài theo x","kieu":"min","ten_ham":"T"},"pha":[hinh, bien, keo, toi_uu, ket]}' +
    ' | {"loai":"tang_truong","tham_so":{"ham":"100*(1+0.06)^t","bien":"t","mien":[0,10],"moc":[0,10],"ten_ham":"T","don_vi":"triệu"},"pha":[truc, ve, moc, so_sanh, ket]}' +
    ' | {"loai":"tu_duy_dai_so"} (chỉ đại số thuần ngoài THUC_TE; THUC_TE thiếu khuôn phải dùng tu_sinh_svg vẽ vật thể theo từng bước: máy dựng sơ đồ suy luận từ các bước, khóa màu ẩn số — KHÔNG nhét hình hộp). ' +
    'Ký hiệu "không chia hết": công thức viết "\\\\text{ không } \\\\vdots 4", tiêu đề viết "không \\\\vdots 4"; CẤM \\\\not\\\\vdots, \\\\nmid. ' +
    'Hook 2 giây đầu: pha đầu (hien/goc/truc) bật ngay, KHÔNG để sân khấu đứng yên.\n' +
    (cd.loi ? 'CHỈ ĐẠO CỦA NGƯỜI DÙNG (ƯU TIÊN TUYỆT ĐỐI, trong giới hạn GDPT 2018): "' + cd.loi + '"' + (cd.loai ? ' -> dùng sân khấu "' + (cd.loai === 'luoi_bayes' && lop !== '12' ? 'so_do_cay' : cd.loai) + '"' : '') + '; dàn cảnh, lời giảng và thứ tự pha theo đúng ý này.\n' : '');
}

// sinh đề đa dạng: xác suất xoay vòng bối cảnh đời thực; thực tế xen kẽ khuôn 3D (null -> dùng khuôn cũ) với 3 nhóm 2D
var BOI_CANH_XS_ = [
  'xét nghiệm y tế (độ nhạy / tỉ lệ dương tính giả)', 'khoanh lụi trắc nghiệm (đúng ít nhất k câu)', 'tỉ lệ rơi vật phẩm trong trò chơi (mở hộp nhiều lần)',
  'kiểm định lô hàng (lấy mẫu sản phẩm lỗi)', 'mật khẩu / lập số tự nhiên từ các chữ số', 'bốc thăm chia đội / chọn ban cán sự',
  'rút thẻ đánh số (tích / tổng chia hết)', 'bắn cung / ném bóng nhiều lượt độc lập', 'gieo xúc xắc (tổng điểm)', 'hai nhà máy / hai phân xưởng sản xuất (xác suất toàn phần)'
];
function yeuCauDaDangSinhDe_(lop, mon) {
  mon = String(mon || '').toUpperCase();
  var p = typeof PropertiesService !== 'undefined' ? PropertiesService.getScriptProperties() : null;
  var lay = function (k, n) { if (!p) return 0; var v = Number(p.getProperty(k) || 0); p.setProperty(k, String((v + 1) % 997)); return v % n; };
  if (mon === 'XAC_SUAT') {
    var ds = BOI_CANH_XS_.filter(function (b) { return String(lop) === '12' || !/y tế|nhà máy/.test(b); });
    var bc = ds[lay('BOI_CANH_XS_KE', ds.length)];
    return '\nBỐI CẢNH LẦN NÀY (BẮT BUỘC, v96 đa dạng hóa xác suất): ' + bc + '. Đề phải dựng được bằng một trong các sân khấu 2D: rut_mau | so_do_cay | cot_phan_phoi' +
      (String(lop) === '12' ? ' | luoi_bayes (xác suất có điều kiện / Bayes lớp 12)' : '') + '. Thêm vào mỗi phần tử JSON trường "san_khau" (tên sân khấu dự định).\n';
  }
  if (mon === 'THUC_TE') {
    var vong = ['3d', 'kinh_te_do_thi', '3d', 'so_do_2d', 'tang_truong'];
    var v = vong[lay('NHOM_TT_KE', vong.length)];
    if (v === '3d') return null;
    var mo = {kinh_te_do_thi: 'KINH TẾ: giá bán ↔ lượng khách ↔ doanh thu / lợi nhuận tối ưu (hàm bậc 2 hoặc bậc 3)',
      so_do_2d: 'CHUYỂN ĐỘNG / KHOẢNG CÁCH 2D: chèo thuyền qua sông rồi chạy bờ, kéo dây cáp giữa hai cột, hình chữ nhật dưới cổng parabol, rào khu đất sát tường',
      tang_truong: 'TĂNG TRƯỞNG / LÃI SUẤT / HÀM MŨ – LOGARIT: lãi kép, dân số, vi khuẩn, phân rã (so sánh mốc đầu - mốc đích)'}[v];
    return '\nNHÓM ĐỀ LẦN NÀY (BẮT BUỘC, v96): ' + mo + '. KHÔNG ra đề gập hộp / hình khối. Đúng chương trình lớp ' + lop + (String(lop) !== '12' && v === 'tang_truong' ? ' (lớp ' + lop + ': chỉ lãi đơn / cấp số nhân đơn giản, không logarit nếu chưa học)' : '') +
      '. Thêm vào mỗi phần tử JSON trường "san_khau":"' + v + '".\n';
  }
  return null;
}

/* ===================== v103 SÂN KHẤU ĐỘNG `sanKhauDong` (TT / VD) =====================
 * Bản đôi của scripts/san_khau_dong.py (cổng kiểm định) + scripts/khung4tang/toan_hien_thi.py (đẳng thức T3, ký hiệu xác suất).
 * Test so khớp JS <-> Python: scripts/test_san_khau_dong_gs.cjs. Tắt: CAU_HINH SAN_KHAU_DONG = TAT.
 * Gemini mô tả TRỰC TIẾP đối tượng thật của đề trên viewBox 0 0 920 500 (khai báo, không mã): rect | circle | polygon | line |
 * path | arrow | grid | box_item | tree_node | label; trạng thái theo bước hienTuBuoc / nhanManhOBuoc / gachBoOBuoc /
 * doiTrangThai / hieuUngVao. Không đạt cổng -> gọi Gemini sửa đúng phần sanKhauDong tối đa 2 lần kèm lý do cụ thể.
 */
var SKD_ = {W: 920, H: 500, LOAI: ['rect', 'circle', 'polygon', 'line', 'path', 'arrow', 'grid', 'box_item', 'tree_node', 'label',
  // v104: 6 mô hình thực tế Tactile 2.5D (đồng bộ san_khau_dong.LOAI_MO_HINH, schema/kich_ban_bp2.json, SanKhauDong.tsx)
  'land_fence', 'cylinder_tank', 'arch_bridge', 'route_motion', 'chart_25d', 'dim_line'],
  CANH_RAO: ['tren', 'duoi', 'trai', 'phai'], KIEU_VOM: ['parabol', 'cau_treo', 'dia_hinh'], PHUONG_TIEN: ['xe', 'tau', 'flycam', 'diem'],
  KIEU_BIEU_DO: ['cot', 'duong'], SONG_DAY: 46, TOI_DA_COT: 12,
  TRANG_THAI: ['dong', 'mo', 'bi_loai', 'chon'], HIEU_UNG: ['fade', 'pop', 'slide_out', 'draw'], TOI_DA_NHAN: 24, TOI_DA_PHAN_TU: 40,
  TOI_THIEU_TRUC_QUAN: 4, TOI_THIEU_BUOC_DOI: 3, CO_CHU: 26, NUT_CAY_R: 22, HOP_CHU: 10, TRAN_VA: 2};
var RE_SKD_CAM_ = /<|script|foreignobject|blur|javascript:|filter\s*[:=(]|url\(/i;
var RE_SKD_SO_DO_CHU_ = /mục\s*tiêu|yêu\s*cầu|tóm\s*tắt|cần\s*tìm|giả\s*thiết|dữ\s*kiện|đề\s*bài/i;
var RE_SKD_SO_ = /-?\d*\.?\d+(?:e-?\d+)?/g;
var RE_SKD_XE_DE_ = /ô\s*tô|ôtô|xe hơi|xe máy|xe đạp|xe buýt|xe khách|xe tải|lái xe|chiếc xe|đoàn tàu|tàu hỏa|tàu điện|giao thông|km\/h/i;
var RE_SKD_TAI_CHINH_DE_ = /lãi suất|lãi kép|lãi đơn|gửi tiết kiệm|tiết kiệm|ngân hàng|lợi nhuận|doanh thu|tiền vốn|tiền lãi|trả góp|khoản vay/i;
var RE_SKD_HOP_DE_ = /hộp|thùng|kiện hàng|hình hộp|khối hộp/i;
function skdGiaTri_(p) {
  return (Array.isArray(p.giaTri) ? p.giaTri.slice(0, SKD_.TOI_DA_COT) : []).map(skdSo_).filter(function (v) { return v !== null && v >= 0; });
}
function skdLechVuong_(p) {
  var x = skdSo_(p.x) || 0, y = skdSo_(p.y) || 0, x2 = skdSo_(p.x2) || 0, y2 = skdSo_(p.y2) || 0, lech = skdSo_(p.lech) || 0;
  var L = Math.sqrt((x2 - x) * (x2 - x) + (y2 - y) * (y2 - y)) || 1;
  return [-(y2 - y) / L * lech, (x2 - x) / L * lech];
}

function skdNfc_(v) { var s = v ? String(v) : ''; return s.normalize ? s.normalize('NFC') : s; }
function skdSo_(v) {
  if (typeof v === 'boolean' || v === null || v === undefined) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v === 'string' && /^\s*-?\d+(?:\.\d+)?\s*$/.test(v)) return Number(v);
  return null;
}
function skdDsBuoc_(v) {
  if (v === null || v === undefined || v === '') return [];
  var vs = Array.isArray(v) ? v : [v], ra = [];
  vs.forEach(function (x) { var n = skdSo_(x); if (n !== null && n >= 0 && ra.indexOf(Math.floor(n)) < 0) ra.push(Math.floor(n)); });
  return ra.sort(function (a, b) { return a - b; });
}
function skdHienTu_(p) { var n = skdSo_(p.hienTuBuoc); return n !== null ? Math.max(1, Math.floor(n)) : 1; }
function skdDiem_(p) {
  var d = p.diem, ra = [];
  if (!Array.isArray(d)) return [];
  if (d.length && d.every(function (q) { return Array.isArray(q); })) {
    d.forEach(function (q) { if (q.length >= 2) ra.push([skdSo_(q[0]), skdSo_(q[1])]); });
  } else {
    var so = d.map(skdSo_);
    for (var i = 0; i + 1 < so.length; i += 2) ra.push([so[i], so[i + 1]]);
  }
  return ra.filter(function (q) { return q[0] !== null && q[1] !== null; });
}
function skdPathDiem_(d) {
  var lenh = String(d).match(/[A-Za-z]/g) || [];
  if (lenh.some(function (c) { return 'MLHVCSQTAZ'.indexOf(c) < 0; })) return {pts: [], loi: 'SKD_PATH: path chỉ dùng lệnh tuyệt đối M L H V C S Q T A Z'};
  var pts = [], x0 = 0, y0 = 0, re = /([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/g, m;
  while ((m = re.exec(String(d)))) {
    var c = m[1], so = (m[2].match(RE_SKD_SO_) || []).map(Number), k;
    if (c === 'Z') continue;
    if (c === 'H') so.forEach(function (x) { pts.push([x, y0]); });
    else if (c === 'V') so.forEach(function (y) { pts.push([x0, y]); });
    else if (c === 'A') { for (k = 0; k < so.length - 6; k += 7) pts.push([so[k + 5], so[k + 6]]); }
    else { for (k = 0; k + 1 < so.length; k += 2) pts.push([so[k], so[k + 1]]); }
    if (pts.length) { x0 = pts[pts.length - 1][0]; y0 = pts[pts.length - 1][1]; }
  }
  return {pts: pts, loi: ''};
}
function skdRongChu_(s) { return skdNfc_(s).length * SKD_.CO_CHU * 0.56; }
function skdHop_(p) {
  var loai = p.loai, x = skdSo_(p.x), y = skdSo_(p.y), w = skdSo_(p.w), h = skdSo_(p.h), r = skdSo_(p.r), nhan = skdNfc_(p.nhan);
  var thieu = function (ds) { return ds.some(function (v) { return v === null; }); };
  var bao = function (pts) {
    var xs = pts.map(function (q) { return q[0]; }), ys = pts.map(function (q) { return q[1]; });
    return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
  };
  if (loai === 'rect' || loai === 'grid' || loai === 'box_item') return thieu([x, y, w, h]) || w <= 0 || h <= 0 ? null : [x, y, x + w, y + h];
  if (loai === 'circle') return thieu([x, y, r]) || r <= 0 ? null : [x - r, y - r, x + r, y + r];
  if (loai === 'tree_node') {
    if (thieu([x, y])) return null;
    var rr = SKD_.NUT_CAY_R;
    return [x - rr, y - rr, x + rr + (nhan.length > 3 ? 8 + skdRongChu_(nhan) : 0), y + rr];
  }
  if (loai === 'line' || loai === 'arrow') {
    var x2 = skdSo_(p.x2), y2 = skdSo_(p.y2);
    return thieu([x, y, x2, y2]) ? null : [Math.min(x, x2), Math.min(y, y2), Math.max(x, x2), Math.max(y, y2)];
  }
  if (loai === 'polygon') { var pd = skdDiem_(p); return pd.length < 3 ? null : bao(pd); }
  if (loai === 'path') { var pp = skdPathDiem_(String(p.d || '')); return pp.loi || pp.pts.length < 2 ? null : bao(pp.pts); }
  if (loai === 'label') {
    if (thieu([x, y]) || !nhan.trim()) return null;
    var rw = skdRongChu_(nhan);
    return [x - rw / 2, y - SKD_.CO_CHU, x + rw / 2, y + 6];
  }
  if (loai === 'land_fence') {
    var pl = skdDiem_(p), h0;
    if (pl.length >= 3) h0 = bao(pl);
    else if (thieu([x, y, w, h]) || w <= 0 || h <= 0) return null;
    else h0 = [x, y, x + w, y + h];
    var song = String(p.boSong || '');
    if (song === 'tren') h0[1] -= SKD_.SONG_DAY; else if (song === 'duoi') h0[3] += SKD_.SONG_DAY;
    else if (song === 'trai') h0[0] -= SKD_.SONG_DAY; else if (song === 'phai') h0[2] += SKD_.SONG_DAY;
    return h0;
  }
  if (loai === 'cylinder_tank' || loai === 'arch_bridge' || loai === 'chart_25d') {
    if (thieu([x, y, w, h]) || w <= 0 || h <= 0) return null;
    if (loai === 'chart_25d' && !skdGiaTri_(p).length) return null;
    return [x, y, x + w, y + h];
  }
  if (loai === 'route_motion') {
    var pr = skdDiem_(p);
    if (pr.length < 2) return null;
    var br = bao(pr);
    return [br[0] - 14, br[1] - 14, br[2] + 14, br[3] + 14];
  }
  if (loai === 'dim_line') {
    var dx2 = skdSo_(p.x2), dy2 = skdSo_(p.y2);
    if (thieu([x, y, dx2, dy2]) || (x === dx2 && y === dy2)) return null;
    var lv = skdLechVuong_(p);
    return bao([[x, y], [dx2, dy2], [x + lv[0], y + lv[1]], [dx2 + lv[0], dy2 + lv[1]]]);
  }
  return null;
}
function skdLaHopChu_(p) { return p.loai === 'rect' && skdNfc_(p.nhan).trim().length >= SKD_.HOP_CHU; }
function skdTrongSo_(p) {
  if (p.loai === 'label' || p.loai === 'dim_line' || skdLaHopChu_(p)) return 0;
  // v104: mô hình vật thể ghép (cỏ + rào + sông | thân + đáy + mực nước | vòm + trụ + nền | tuyến + mốc + phương tiện)
  if (['land_fence', 'cylinder_tank', 'arch_bridge', 'route_motion'].indexOf(p.loai) >= 0) return 4;
  if (p.loai === 'chart_25d') return String(p.kieuBieuDo || 'cot') === 'cot' ? Math.min(4, skdGiaTri_(p).length) : 4;
  if (p.loai === 'grid') return Math.floor(Math.min(4, Math.max(0, skdSo_(p.hang) || 0) * Math.max(0, skdSo_(p.cot) || 0)));
  // hộp + bi / thẻ bên trong (v103 Phần 2: `the` [màu | {mau, nhan}] tính như bi)
  var vat = (Array.isArray(p.bi) ? p.bi : []).concat(Array.isArray(p.the) ? p.the : []);
  if (p.loai === 'box_item' && vat.some(function (b) { return String(b && typeof b === 'object' ? (b.mau || '') : b).trim(); })) return 2;
  return 1;
}
function skdChuoi_(v, ra) {
  ra = ra || [];
  if (typeof v === 'string') ra.push(v);
  else if (Array.isArray(v)) v.forEach(function (x) { skdChuoi_(x, ra); });
  else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { ra.push(k); skdChuoi_(v[k], ra); });
  return ra;
}
function docSanKhauDong_(kb) {
  if (!kb || typeof kb !== 'object') return null;
  var k4 = kb.khung4tang && typeof kb.khung4tang === 'object' ? kb.khung4tang : {};
  var ds = [kb.sanKhauDong, kb.san_khau_dong, k4.sanKhauDong, k4.san_khau_dong];
  for (var i = 0; i < ds.length; i++) if (ds[i] && typeof ds[i] === 'object' && Array.isArray(ds[i].phan_tu)) return ds[i];
  return null;
}
function deBaiKbSkd_(kb, r) {
  kb = kb || {}; r = r || {};
  var s = ['de_bai', 'chu_de', 'can_tim', 'tieu_de'].map(function (k) { return String(kb[k] || ''); }).join(' ').trim();
  return s || String(r.de_bai || '');
}
function soBuocKb_(kb) {
  var k4 = kb && kb.khung4tang && typeof kb.khung4tang === 'object' ? kb.khung4tang : {};
  return (Array.isArray(k4.buoc) ? k4.buoc : []).filter(function (b) { return b && typeof b === 'object' && !Array.isArray(b); }).length;
}

// Cổng kiểm định: danh sách lỗi "MÃ: chi tiết" (rỗng = đạt). CÙNG LUẬT với san_khau_dong.kiem_san_khau_dong.
function kiemSanKhauDong_(sk, soBuoc, de) {
  if (!sk || typeof sk !== 'object' || !Array.isArray(sk.phan_tu) || !sk.phan_tu.length) return ['SKD_RONG: thiếu sanKhauDong.phan_tu'];
  var ds = sk.phan_tu.filter(function (p) { return p && typeof p === 'object' && !Array.isArray(p); });
  var loi = [], trongSo = 0, hopChu = 0, buocDoi = {};
  if (ds.length > SKD_.TOI_DA_PHAN_TU) loi.push('SKD_RONG: quá ' + SKD_.TOI_DA_PHAN_TU + ' phần tử');
  var them = function (arr) { arr.forEach(function (b) { buocDoi[b] = 1; }); };
  ds.forEach(function (p, i) {
    var ten = String(p.id || ('#' + (i + 1))), loai = p.loai;
    if (SKD_.LOAI.indexOf(loai) < 0) { loi.push('SKD_LOAI_LA: ' + ten + " loại '" + loai + "' không hỗ trợ"); return; }
    if (skdChuoi_(p).some(function (s) { return RE_SKD_CAM_.test(s); })) { loi.push('SKD_CAM: ' + ten + ' chứa nội dung cấm (<script, foreignObject, blur, url, thẻ HTML)'); return; }
    if (loai === 'path') { var lp = skdPathDiem_(String(p.d || '')).loi; if (lp) { loi.push(lp + ' (' + ten + ')'); return; } }
    var hop = skdHop_(p);
    if (!hop) { loi.push('SKD_THIEU_TOA_DO: ' + ten + ' (' + loai + ') thiếu / sai tọa độ'); return; }
    if (hop[0] < 0 || hop[1] < 0 || hop[2] > SKD_.W || hop[3] > SKD_.H) {
      loi.push('SKD_TRAN_KHUNG: ' + ten + ' (' + loai + ') ra ngoài khung 0..920 × 0..500 (' + hop.map(function (v) { return Math.round(v); }).join(',') + ')');
    }
    if (de !== undefined && de !== null && loai === 'route_motion' && String(p.loaiPhuongTien || 'diem') === 'xe' && !RE_SKD_XE_DE_.test(String(de))) {
      loi.push('SKD_XE_NGOAI_DE: ' + ten + ' vẽ xe nhưng đề không có xe cộ — dùng loaiPhuongTien tau | flycam | diem');
    }
    if (de !== undefined && de !== null && loai === 'box_item' && RE_SKD_TAI_CHINH_DE_.test(String(de)) && !RE_SKD_HOP_DE_.test(String(de))) {
      loi.push('SKD_HOP_TAI_CHINH: ' + ten + ' là khối hộp trong bài tài chính / tiền bạc — dùng chart_25d');
    }
    ['nhan', 'xac_suat', 'donVi'].forEach(function (k) {
      var s = skdNfc_(p[k]);
      if (s.length > SKD_.TOI_DA_NHAN) loi.push('SKD_NHAN_DAI: ' + ten + '.' + k + ' dài ' + s.length + ' > ' + SKD_.TOI_DA_NHAN + " ký tự ('" + s.slice(0, 20) + "…')");
      if (RE_SKD_SO_DO_CHU_.test(s)) loi.push('SKD_SO_DO_CHU: ' + ten + " là ô chữ tóm tắt đề ('" + s.slice(0, 24) + "') — vẽ đối tượng thật của đề");
    });
    trongSo += skdTrongSo_(p);
    hopChu += skdLaHopChu_(p) ? 1 : 0;
    var ht = skdHienTu_(p);
    if (ht > 1) buocDoi[ht] = 1;
    them(skdDsBuoc_(p.nhanManhOBuoc));
    them(skdDsBuoc_(p.gachBoOBuoc));
    them(skdDsBuoc_(p.anTuBuoc).concat(skdDsBuoc_(p.danhSoTuBuoc)).filter(function (b) { return b > 1; }));   // v103 Phần 2
    (Array.isArray(p.doiTrangThai) ? p.doiTrangThai : []).forEach(function (d) {
      if (d && typeof d === 'object' && SKD_.TRANG_THAI.indexOf(String(d.trang_thai)) >= 0) them(skdDsBuoc_(d.buoc));
    });
    ['doiMucNuoc', 'doiViTri'].forEach(function (kd) {   // v104: mực nước / vị trí phương tiện đổi theo bước
      (Array.isArray(p[kd]) ? p[kd] : []).forEach(function (d) {
        if (d && typeof d === 'object') them(skdDsBuoc_(d.buoc).filter(function (b) { return b > 1; }));
      });
    });
    if (soBuoc) {
      var moc = [ht].concat(skdDsBuoc_(p.nhanManhOBuoc), skdDsBuoc_(p.gachBoOBuoc));
      var mx = Math.max.apply(null, moc);
      if (mx > soBuoc) loi.push('SKD_BUOC_VUOT: ' + ten + ' gắn bước ' + mx + ' > ' + soBuoc + ' bước của kịch bản');
    }
  });
  if (trongSo < SKD_.TOI_THIEU_TRUC_QUAN) loi.push('SKD_THIEU_HINH: chỉ ' + trongSo + ' phần tử hình trực quan (< ' + SKD_.TOI_THIEU_TRUC_QUAN + '; nhãn và hộp chữ không tính)');
  if (hopChu >= 3 && hopChu >= trongSo) loi.push('SKD_SO_DO_CHU: ' + hopChu + ' hộp chữ chiếm ưu thế — cấm sơ đồ khung chữ tóm tắt đề');
  var nDoi = Object.keys(buocDoi).length;
  if (nDoi < SKD_.TOI_THIEU_BUOC_DOI) loi.push('SKD_DUNG_IM: chỉ ' + nDoi + ' bước có biến đổi thị giác (cần >= ' + SKD_.TOI_THIEU_BUOC_DOI + ': hienTuBuoc / nhanManhOBuoc / gachBoOBuoc)');
  return loi;
}
function coSanKhauDongHopLe_(kb) {
  var sk = docSanKhauDong_(kb);
  return !!sk && !kiemSanKhauDong_(sk, soBuocKb_(kb) || null, deBaiKbSkd_(kb)).length;
}
function laBaiSanKhauDong_(r, kb) {
  var tat = '';
  try { tat = typeof cauHinh_ === 'function' ? String(cauHinh_('SAN_KHAU_DONG') || '') : ''; } catch (e) { tat = ''; }
  if (/^(TAT|OFF|0|FALSE)$/i.test(tat.trim())) return false;
  r = r || {};
  var mon = String((kb && kb.mon) || r.mon || '').toUpperCase(), id = String((kb && kb.id) || r.id || '');
  if (!/^(THUC_TE|XAC_SUAT)$/.test(mon)) return false;
  if ((kb && (kb.kieu_video === 'DAI_10_PHUT' || kb.luong === 'hinh_hoc_thuan' || kb.hinh_phang_chuan || kb.hinh_khong_gian)) || /-10P$/i.test(id)) return false;
  return soBuocKb_(kb) >= 2;
}
function schemaSanKhauDong_() {
  var so = {type: 'NUMBER'}, ds = {type: 'ARRAY', items: {type: 'INTEGER'}};
  return {type: 'OBJECT', required: ['mo_ta', 'phan_tu'], properties: {
    mo_ta: {type: 'STRING'},
    phan_tu: {type: 'ARRAY', items: {type: 'OBJECT', required: ['loai', 'id', 'hienTuBuoc'], properties: {
      loai: {type: 'STRING', enum: SKD_.LOAI.slice()}, id: {type: 'STRING'},
      x: so, y: so, w: so, h: so, r: so, x2: so, y2: so,
      diem: {type: 'ARRAY', items: {type: 'NUMBER'}}, d: {type: 'STRING'},
      hang: {type: 'INTEGER'}, cot: {type: 'INTEGER'}, o_khoet: ds, o_to: ds, danh_so: {type: 'BOOLEAN'},
      trang_thai: {type: 'STRING', enum: SKD_.TRANG_THAI.slice()},
      doiTrangThai: {type: 'ARRAY', items: {type: 'OBJECT', required: ['buoc', 'trang_thai'], properties: {buoc: {type: 'INTEGER'}, trang_thai: {type: 'STRING', enum: SKD_.TRANG_THAI.slice()}}}},
      bi: {type: 'ARRAY', items: {type: 'STRING'}}, the: {type: 'ARRAY', items: {type: 'STRING'}}, cha: {type: 'STRING'}, xac_suat: {type: 'STRING'},
      nhan: {type: 'STRING'}, mau: {type: 'STRING', enum: ['cyan', 'vang', 'do', 'xanh_la', 'xam', 'trang']},
      hienTuBuoc: {type: 'INTEGER'}, anTuBuoc: {type: 'INTEGER'}, danhSoTuBuoc: {type: 'INTEGER'}, nhanManhOBuoc: ds, gachBoOBuoc: ds,
      hieuUngVao: {type: 'STRING', enum: SKD_.HIEU_UNG.slice()},
      // v104: trường riêng của 6 mô hình thực tế
      canhRao: {type: 'ARRAY', items: {type: 'STRING', enum: SKD_.CANH_RAO.slice()}}, boSong: {type: 'STRING', enum: ['khong'].concat(SKD_.CANH_RAO)},
      chatLieu: {type: 'STRING', enum: ['kim_loai', 'kinh']}, mucNuoc: so,
      doiMucNuoc: {type: 'ARRAY', items: {type: 'OBJECT', required: ['buoc', 'muc'], properties: {buoc: {type: 'INTEGER'}, muc: so}}},
      kieuVom: {type: 'STRING', enum: SKD_.KIEU_VOM.slice()}, trucDoiXung: {type: 'BOOLEAN'},
      loaiPhuongTien: {type: 'STRING', enum: SKD_.PHUONG_TIEN.slice()}, nhanMoc: {type: 'ARRAY', items: {type: 'STRING'}},
      doiViTri: {type: 'ARRAY', items: {type: 'OBJECT', required: ['buoc', 'vi_tri'], properties: {buoc: {type: 'INTEGER'}, vi_tri: so}}},
      kieuBieuDo: {type: 'STRING', enum: SKD_.KIEU_BIEU_DO.slice()}, giaTri: {type: 'ARRAY', items: so}, nhanCot: {type: 'ARRAY', items: {type: 'STRING'}},
      donVi: {type: 'STRING'}, diemNhan: {type: 'INTEGER'}, lech: so}}}}};
}
function huongDanSanKhauDong_(kb, r) {
  var buoc = ((kb.khung4tang || {}).buoc || []).filter(function (b) { return b && typeof b === 'object'; });
  var dsBuoc = buoc.map(function (b, i) { return 'BƯỚC ' + (i + 1) + ': ' + String(b.nhan || '') + ' — ' + String(b.tieu_de || '') + (b.khi_noi ? ' (lời: "' + String(b.khi_noi).slice(0, 60) + '")' : ''); }).join('\n');
  return 'Bạn là đạo diễn hình minh họa cho video Toán dọc 9:16. Viết ĐẶC TẢ SÂN KHẤU ĐỘNG (sanKhauDong) cho Tầng 2: vẽ TRỰC TIẾP đối tượng thật của đề bài trên hệ tọa độ viewBox 0 0 920 500 (gốc trên-trái, x sang phải, y xuống dưới).\n' +
    'ĐỀ: ' + String((r && r.de_bai) || kb.de_bai || '') + '\nĐÁP ÁN: ' + String((r && r.dap_an) || kb.dap_an_cuoi || '') + '\n' +
    'CÁC BƯỚC GIẢI (số bước dùng cho hienTuBuoc / nhanManhOBuoc / gachBoOBuoc, đánh từ 1):\n' + dsBuoc + '\n' +
    'PHẦN TỬ (chỉ khai báo, KHÔNG mã, KHÔNG thẻ HTML/SVG, KHÔNG <script>, KHÔNG blur/filter/url): ' +
    'rect{x,y,w,h} | circle{x,y (tâm),r} | polygon{diem:[x1,y1,x2,y2,...]} | line/arrow{x,y,x2,y2} | path{d: CHỈ lệnh tuyệt đối M L H V C S Q T A Z} | ' +
    'grid{x,y,w,h,hang,cot,o_khoet:[chỉ số ô từ 0 theo hàng],o_to:[...],danh_so:true đánh số ô còn lại,danhSoTuBuoc:bước bắt đầu hiện số} | box_item{x,y,w,h,trang_thai:dong|mo|bi_loai|chon,doiTrangThai:[{buoc,trang_thai}],bi:["do","xanh","vang"...] bi bên trong hoặc the:["do","xanh"...] thẻ màu bên trong (lộ ra khi nắp bật mở)} | ' +
    'tree_node{x,y,cha:id nút cha,xac_suat:nhãn nhánh,nhan} | label{x,y (tâm chữ),nhan}.\n' +
    'MÔ HÌNH THỰC TẾ 2.5D (ƯU TIÊN cho đề thực tế, máy tự dựng chất liệu nổi khối): ' +
    'land_fence{x,y,w,h (mảnh đất/vườn) | diem đa giác, canhRao:["tren","trai","phai","duoi"] cạnh có hàng rào, boSong:"tren|duoi|trai|phai|khong" dải sông nằm NGOÀI mảnh đất rộng 46 (cạnh giáp sông không rào)} | ' +
    'cylinder_tank{x,y,w (đường kính),h (cả 2 đáy elip),chatLieu:kim_loai|kinh,mucNuoc:0..1,doiMucNuoc:[{buoc,muc}]} (lon, bể, bồn trụ) | ' +
    'arch_bridge{x,y,w,h (y = đỉnh vòm, y+h = chân),kieuVom:parabol|cau_treo|dia_hinh,trucDoiXung} | ' +
    'route_motion{diem:[x1,y1,x2,y2,...] tuyến đường/sông,nhanMoc:["A","","B"],loaiPhuongTien:xe|tau|flycam|diem (CHỈ "xe" khi đề có xe cộ),doiViTri:[{buoc,vi_tri:0..1}]} | ' +
    'chart_25d{x,y,w,h,kieuBieuDo:cot|duong,giaTri:[số >= 0],nhanCot:[...],donVi,diemNhan: chỉ số cột/điểm cực trị} (tài chính, tăng trưởng, tối ưu — CẤM khối hộp cho bài tiền bạc) | ' +
    'dim_line{x,y,x2,y2,lech (dời vuông góc),nhan:"10 dm"|"x"} (thước đo kiểu bản vẽ, không tính là hình). CẤM người que / nhân vật.\n' +
    'Mọi phần tử: id, nhan (<= 24 ký tự, số/ký hiệu rõ ràng như "6 cm", "P = 1/3"), mau cyan|vang|do|xanh_la|xam|trang, ' +
    'hienTuBuoc (bước bắt đầu hiện), nhanManhOBuoc (các bước phát sáng), gachBoOBuoc (từ bước đó trở đi tô đỏ + gạch chéo: khoét bỏ, loại biến cố), anTuBuoc (rút phần tử khỏi sân khấu từ bước đó, nhường chỗ hình mới), hieuUngVao fade|pop|slide_out|draw.\n' +
    'LUẬT BẮT BUỘC:\n' +
    '1) Đúng SỐ LƯỢNG và ĐỐI TƯỢNG của đề: đề có n hộp vẽ đủ n box_item (hộp được mở đổi trang_thai "mo" đúng bước mở, hiện bi); đề cắt/khoét/chia lưới vẽ grid đúng hang×cot với o_khoet đúng các ô bị khoét và danh_so cho ô còn lại; đề chuyển động vẽ trục đường + vị trí các vật bằng line/arrow/circle; đề tối ưu vẽ đồ thị (path) / miền (polygon) + điểm tối ưu; đề cây xác suất vẽ tree_node có xac_suat trên nhánh.\n' +
    '2) Ít nhất 4 phần tử HÌNH (nhãn và hộp chữ không tính) và ít nhất 3 BƯỚC KHÁC NHAU có biến đổi thị giác rõ (xuất hiện thêm, phát sáng, gạch bỏ, đổi trạng thái). CẤM một hình đứng yên từ đầu đến cuối.\n' +
    '3) CẤM TUYỆT ĐỐI sơ đồ 3–4 khung chữ tóm tắt đề (kiểu "Hình vuông cạnh..." -> "Khoét 4 góc" -> "Mục tiêu: ?"): không dùng rect chứa câu chữ, không nhãn "Mục tiêu / Yêu cầu / Tóm tắt / Dữ kiện / Đề bài".\n' +
    '4) Mọi tọa độ nằm gọn trong 0..920 × 0..500 (chừa lề >= 20); nhãn chữ cỡ 26 đơn vị, ước rộng 15 đơn vị/ký tự — không để nhãn tràn khung hay đè nhau; tối đa 40 phần tử.\n' +
    '5) Con số trên hình khớp đề và lời giải (không lộ đáp số trước bước công bố đáp án).\n' +
    'Trả JSON đúng schema {mo_ta, phan_tu:[...]}.';
}
// Lập sanKhauDong (1 lượt Gemini) + cổng kiểm định + vá tối đa 2 lần kèm lý do. Trả true nếu gắn được đặc tả hợp lệ.
function lapSanKhauDong_(kb, r, sn) {
  if (!kb || !kb.khung4tang) return false;
  kb.skd_da_thu = true;
  kb.tuyen_t2 = 'san_khau_dong';   // v104: khóa 1 tuyến SanKhauDong cho bài TT / VD mới (BP3 chuanbi.py đọc cờ này)
  var soBuoc = soBuocKb_(kb), deSkd = deBaiKbSkd_(kb, r);
  var goi = function (p) {
    var kq = goiGemini_(p, 0.35, {cheDo: 'nang', schema: schemaSanKhauDong_()});
    if (typeof kq === 'string') { try { kq = JSON.parse(String(kq).replace(/^```(?:json)?|```$/g, '')); } catch (e) { kq = null; } }
    return kq && Array.isArray(kq.phan_tu) ? {viewBox: [0, 0, SKD_.W, SKD_.H], mo_ta: String(kq.mo_ta || '').slice(0, 160), phan_tu: kq.phan_tu} : null;
  };
  var goc = huongDanSanKhauDong_(kb, r);
  var sk = goi(goc);
  var loi = sk ? kiemSanKhauDong_(sk, soBuoc, deSkd) : ['SKD_RONG: Gemini không trả đặc tả'];
  for (var lan = 0; lan < SKD_.TRAN_VA && loi.length && sk && conDuGoiGemini_(); lan++) {
    nhatKy_('SAN_KHAU_DONG', ((r && r.id) || '') + ': cổng kiểm định từ chối lần ' + (lan + 1) + ' (' + loi.map(function (x) { return String(x).split(':')[0]; }).join(', ') + ') -> Gemini sửa sanKhauDong');
    var sua = goi(goc + '\n\nĐẶC TẢ TRƯỚC BỊ CỔNG KIỂM ĐỊNH TỪ CHỐI. LÝ DO CỤ THỂ:\n- ' + loi.slice(0, 8).join('\n- ') +
      '\nĐẶC TẢ TRƯỚC:\n' + JSON.stringify({mo_ta: sk.mo_ta, phan_tu: sk.phan_tu}).slice(0, 9000) + '\nSửa ĐÚNG các lỗi trên, giữ phần đúng, trả lại toàn bộ sanKhauDong.');
    if (!sua) break;
    sk = sua;
    loi = kiemSanKhauDong_(sk, soBuoc, deSkd);
  }
  if (!sk || loi.length) {
    delete kb.sanKhauDong;
    nhatKy_('SAN_KHAU_DONG', ((r && r.id) || '') + ': không đạt cổng kiểm định (' + loi.map(function (x) { return String(x).split(':')[0]; }).slice(0, 6).join(', ') + ') -> tự cứu 0-API tuCuuSanKhauDong_');
    return false;
  }
  kb.sanKhauDong = sk;
  nhatKy_('SAN_KHAU_DONG', ((r && r.id) || '') + ': gắn sân khấu động ' + sk.phan_tu.length + ' phần tử, khớp ' + soBuoc + ' bước');
  return true;
}

/* ---------- v104 TỰ CỨU 0-API CHUẨN sanKhauDong (bản đôi du_phong_t2.dung_san_khau_dong_du_phong) ----------
 * Bài TT / VD mới KHÓA 1 TUYẾN SanKhauDong.tsx: Gemini trượt cổng / hết lượt -> đặc tả tất định theo dạng đề (land_fence,
 * cylinder_tank, arch_bridge, route_motion, grid, box_item, chart_25d) — KHÔNG người que, KHÔNG tu_sinh_svg / khuôn 3D / SanKhau2D.
 * CÙNG regex, CÙNG tọa độ nguyên với Python (test so khớp scripts/test_skd_hop_nhat_gs.cjs). */
var SKD_RE_ = {
  vuon: /mảnh vườn|khu vườn|vườn rau|vườn hoa|mảnh đất|thửa ruộng|khu đất|hàng rào|rào lưới|lưới rào|làm rào|bờ rào|chuồng|sân chơi|bãi cỏ/i,
  song: /bờ sông|ven sông|giáp sông|dọc sông|con sông|bờ kênh|bức tường|bờ tường|sát tường/i,
  tru: /hình trụ|trụ tròn|ống trụ|bồn|bể nước|bể chứa|bể bơi|thùng nước|thùng phuy|lon |lon,|lon\.|cái lon|vỏ lon|cốc|ly nước|téc nước|bình nước|bồn chứa|mực nước/i,
  kim_loai: /lon |lon,|lon\.|cái lon|vỏ lon|nhôm|sắt|tôn|kim loại|thép/i,
  vom: /cầu vòm|cổng vòm|mái vòm|cổng parabol|vòm|cầu treo|nhịp cầu|parabol|cây cầu|đồi|ngọn núi|địa hình/i,
  cau_treo: /cầu treo|dây cáp/i,
  dia_hinh: /đồi|ngọn núi|địa hình|mặt cắt/i,
  di_chuyen: /km\/h|m\/s|vận tốc|tốc độ|quãng đường|xuất phát|khởi hành|gặp nhau|đuổi kịp|chuyển động|ô\s*tô|xe |xe,|tàu|thuyền|ca nô|sà lan|flycam|drone|máy bay/i,
  tau: /tàu thủy|thuyền|ca nô|sà lan|xuôi dòng|ngược dòng|dòng nước|bến/i,
  flycam: /flycam|drone|máy bay không người lái/i,
  luoi: /lưới ô|ô vuông|bàn cờ|khoét|cắt góc|cắt bỏ|tấm bìa|chia thành \d+ (?:ô|hình vuông|phần bằng nhau)|lát gạch|viên gạch/i,
  khoet: /khoét|cắt góc|cắt bỏ|bỏ đi \d+ góc|4 góc|bốn góc/i,
  tai_chinh: /lãi suất|lãi kép|lãi đơn|gửi tiết kiệm|tiết kiệm|ngân hàng|lợi nhuận|doanh thu|tiền vốn|trả góp|khoản vay|tăng trưởng|dân số|tiền lương|mỗi năm tăng|mỗi tháng tăng/i,
  toi_uu: /lớn nhất|nhỏ nhất|tối đa|tối thiểu|cực đại|cực tiểu|tối ưu/i,
  lai: /lãi suất|lãi kép|lãi đơn|gửi tiết kiệm|ngân hàng|trả góp|khoản vay/i,
  thang: /tháng/i,
  nho_nhat: /nhỏ nhất|tối thiểu|ít nhất|cực tiểu|tiết kiệm nhất|rẻ nhất/i,
  tui: /túi/i,
  the: /thẻ|lá bài|tấm thẻ/i
};
var SKD_CHU_SO_ = {'hai': 2, 'ba': 3, 'bốn': 4, 'tư': 4, 'năm': 5, 'sáu': 6, 'bảy': 7, 'tám': 8, 'chín': 9, 'mười': 10};
function skdVanDe_(kb) { kb = kb || {}; return ['de_bai', 'chu_de', 'can_tim', 'tieu_de'].map(function (k) { return String(kb[k] || ''); }).join(' ') + ' '; }
function skdSoHop_(van) {
  var m = /(\d+|hai|ba|bốn|năm|sáu)\s*(?:chiếc\s*|cái\s*)?(?:hộp|túi|thùng|bình|giỏ)/i.exec(van);
  if (!m) return 3;
  var v = m[1].toLowerCase(), n = /^\d+$/.test(v) ? parseInt(v, 10) : (SKD_CHU_SO_[v] || 3);
  return Math.max(2, Math.min(4, n));
}
function skdMauDe_(van) {
  var low = van.toLowerCase(), ra = [];
  [['đỏ', 'do'], ['xanh', 'xanh'], ['vàng', 'vang'], ['trắng', 'trang'], ['đen', 'den']].forEach(function (c) { if (low.indexOf(c[0]) >= 0 && ra.indexOf(c[1]) < 0) ra.push(c[1]); });
  return ra.length < 2 ? ra.concat(['do', 'xanh']).slice(0, 2) : ra.slice(0, 2);
}
function skdCanhDe_(van) {
  var m = /cạnh\s*(?:bằng\s*|là\s*|dài\s*)?(\d+(?:[.,]\d+)?)\s*(cm|dm|mm|m)(?![a-zà-ỹ²])/i.exec(van);
  return m ? m[1].replace('.', ',') + ' ' + m[2] : 'a';
}
function skdSoO_(van) {
  var m = /(\d+)\s*(?:ô|hình vuông|phần bằng nhau)/i.exec(van), n = m ? parseInt(m[1], 10) : 9;
  return [4, 9, 16, 25].indexOf(n) >= 0 ? Math.round(Math.sqrt(n)) : 3;
}
function chonDangSkd_(kb) {
  var van = skdVanDe_(kb), mon = String((kb || {}).mon || '').toUpperCase();
  if (mon === 'XAC_SUAT' || /^VD/.test(String((kb || {}).id || ''))) return SKD_RE_.luoi.test(van) ? 'grid' : 'box_item';
  if (SKD_RE_.vuon.test(van)) return 'land_fence';
  if (SKD_RE_.tru.test(van)) return 'cylinder_tank';
  if (SKD_RE_.luoi.test(van)) return 'grid';
  if (SKD_RE_.di_chuyen.test(van)) return 'route_motion';
  if (SKD_RE_.vom.test(van)) return 'arch_bridge';
  if (SKD_RE_.tai_chinh.test(van) && (SKD_RE_.lai.test(van) || !SKD_RE_.toi_uu.test(van))) return 'chart_cot';
  return 'chart_duong';
}
function dungSanKhauDongDuPhong_(kb) {
  var van = skdVanDe_(kb), k4 = kb && kb.khung4tang && typeof kb.khung4tang === 'object' ? kb.khung4tang : {};
  var n = Math.max(3, (Array.isArray(k4.buoc) ? k4.buoc : []).filter(function (b) { return b && typeof b === 'object' && !Array.isArray(b); }).length);
  var s3 = 3, sL = n, dang = chonDangSkd_(kb), pt = [];
  if (dang === 'land_fence') {
    var song = SKD_RE_.song.test(van) ? 'tren' : 'khong';
    pt.push({loai: 'land_fence', id: 'vuon', x: 250, y: 130, w: 420, h: 220, canhRao: song === 'tren' ? ['trai', 'duoi', 'phai'] : ['tren', 'trai', 'duoi', 'phai'], boSong: song,
      hienTuBuoc: 1, nhanManhOBuoc: [1, s3], hieuUngVao: 'draw'});
    pt.push({loai: 'dim_line', id: 'kt_y', x: 250, y: 350, x2: 670, y2: 350, lech: 36, nhan: 'y', hienTuBuoc: 2});
    pt.push({loai: 'dim_line', id: 'kt_x', x: 250, y: 130, x2: 250, y2: 350, lech: 40, nhan: 'x', hienTuBuoc: 2});
    pt.push({loai: 'label', id: 'kq', x: 460, y: 468, nhan: 'S = x · y', hienTuBuoc: s3, nhanManhOBuoc: [sL]});
  } else if (dang === 'cylinder_tank') {
    var kl = SKD_RE_.kim_loai.test(van);
    var tru = {loai: 'cylinder_tank', id: 'tru', x: 360, y: 70, w: 200, h: 310, chatLieu: kl ? 'kim_loai' : 'kinh', mucNuoc: kl ? 0 : 0.3,
      hienTuBuoc: 1, nhanManhOBuoc: [1], hieuUngVao: 'pop'};
    if (!kl) tru.doiMucNuoc = [{buoc: 2, muc: 0.6}, {buoc: s3, muc: 0.85}];
    pt.push(tru);
    pt.push({loai: 'dim_line', id: 'kt_h', x: 560, y: 70, x2: 560, y2: 380, lech: -44, nhan: 'h', hienTuBuoc: 2});
    pt.push({loai: 'dim_line', id: 'kt_r', x: 360, y: 70, x2: 560, y2: 70, lech: -26, nhan: '2r', hienTuBuoc: 2});
    pt.push({loai: 'label', id: 'kq', x: 460, y: 462, nhan: 'V = πr²h', hienTuBuoc: s3, nhanManhOBuoc: [sL]});
  } else if (dang === 'arch_bridge') {
    var kieu = SKD_RE_.cau_treo.test(van) ? 'cau_treo' : (SKD_RE_.dia_hinh.test(van) ? 'dia_hinh' : 'parabol');
    pt.push({loai: 'arch_bridge', id: 'vom', x: 200, y: 80, w: 520, h: 290, kieuVom: kieu, trucDoiXung: true, hienTuBuoc: 1, nhanManhOBuoc: [1, s3], hieuUngVao: 'draw'});
    pt.push({loai: 'dim_line', id: 'kt_rong', x: 200, y: 370, x2: 720, y2: 370, lech: 40, nhan: 'Chiều rộng', hienTuBuoc: 2});
    pt.push({loai: 'dim_line', id: 'kt_cao', x: 760, y: 80, x2: 760, y2: 370, lech: 0, nhan: 'Chiều cao', hienTuBuoc: 2});
    pt.push({loai: 'label', id: 'kq', x: 460, y: 474, nhan: 'y = ax² + c', hienTuBuoc: s3, nhanManhOBuoc: [sL]});
  } else if (dang === 'route_motion') {
    var xe = RE_SKD_XE_DE_.test(van) ? 'xe' : (SKD_RE_.tau.test(van) ? 'tau' : (SKD_RE_.flycam.test(van) ? 'flycam' : 'diem'));
    pt.push({loai: 'route_motion', id: 'tuyen', diem: [130, 340, 460, 230, 790, 340], nhanMoc: ['A', '', 'B'], loaiPhuongTien: xe,
      doiViTri: [{buoc: 2, vi_tri: 0.5}, {buoc: s3, vi_tri: 1}], hienTuBuoc: 1, nhanManhOBuoc: [1], hieuUngVao: 'draw'});
    pt.push({loai: 'dim_line', id: 'kt_s', x: 130, y: 400, x2: 790, y2: 400, lech: 0, nhan: 's', hienTuBuoc: 2});
    pt.push({loai: 'label', id: 'kq', x: 460, y: 474, nhan: 's = v · t', hienTuBuoc: s3, nhanManhOBuoc: [sL]});
  } else if (dang === 'grid') {
    var k = skdSoO_(van), khoet = SKD_RE_.khoet.test(van);
    var g = {loai: 'grid', id: 'luoi', x: 310, y: 40, w: 300, h: 300, hang: k, cot: k, o_khoet: khoet ? [0, k - 1, k * (k - 1), k * k - 1] : [],
      hienTuBuoc: 1, nhanManhOBuoc: [1], hieuUngVao: 'draw'};
    if (khoet) { g.gachBoOBuoc = [2]; g.danh_so = true; g.danhSoTuBuoc = s3; }
    else { g.o_to = [Math.floor(k * k / 2)]; g.danh_so = true; g.danhSoTuBuoc = 2; g.nhanManhOBuoc = [1, s3]; }
    pt.push(g);
    pt.push({loai: 'dim_line', id: 'kt_a', x: 310, y: 340, x2: 610, y2: 340, lech: 34, nhan: skdCanhDe_(van), hienTuBuoc: 1});
    pt.push({loai: 'label', id: 'kq', x: 460, y: 470, nhan: khoet ? 'Phần còn lại = ?' : 'Đếm ô = ?', hienTuBuoc: s3, nhanManhOBuoc: [sL]});
  } else if (dang === 'box_item') {
    var nh = skdSoHop_(van), mau = skdMauDe_(van), ten = SKD_RE_.tui.test(van) ? 'Túi' : 'Hộp', w = 170, gap = 50;
    var x0 = Math.floor((920 - (nh * w + (nh - 1) * gap)) / 2);
    for (var i = 0; i < nh; i++) {
      var b = {loai: 'box_item', id: 'hop' + (i + 1), x: x0 + i * (w + gap), y: 100, w: w, h: 210, trang_thai: 'dong',
        doiTrangThai: [{buoc: 2, trang_thai: 'mo'}], nhan: ten + ' ' + (i + 1), hienTuBuoc: 1, nhanManhOBuoc: [1]};
      if (SKD_RE_.the.test(van)) b.the = [mau[0], mau[1]]; else b.bi = [mau[0], mau[0], mau[1]];
      if (i === 0) b.nhanManhOBuoc = [1, s3];
      pt.push(b);
    }
    pt.push({loai: 'label', id: 'kq', x: 460, y: 440, nhan: 'P(A) = ?', hienTuBuoc: s3, nhanManhOBuoc: [sL]});
  } else if (dang === 'chart_cot') {
    var lai = SKD_RE_.lai.test(van), nc = [];
    for (var c = 0; c < 5; c++) nc.push(SKD_RE_.thang.test(van) ? 'T' + (c + 1) : 'Kỳ ' + (c + 1));
    pt.push({loai: 'chart_25d', id: 'bd', x: 170, y: 70, w: 580, h: 320, kieuBieuDo: 'cot', giaTri: [40, 52, 64, 80, 100], nhanCot: nc, diemNhan: 4,
      hienTuBuoc: 1, nhanManhOBuoc: [1, s3], hieuUngVao: 'pop'});
    pt.push({loai: 'label', id: 'nhip', x: 460, y: 44, nhan: lai ? '× (1 + r) mỗi kỳ' : 'Tăng đều mỗi kỳ', hienTuBuoc: 2});
    pt.push({loai: 'label', id: 'kq', x: 460, y: 470, nhan: 'Sau n kỳ = ?', hienTuBuoc: s3, nhanManhOBuoc: [sL]});
  } else {
    var nho = SKD_RE_.nho_nhat.test(van);
    pt.push({loai: 'chart_25d', id: 'bd', x: 170, y: 60, w: 580, h: 330, kieuBieuDo: 'duong', giaTri: nho ? [60, 36, 20, 12, 10, 16, 30, 52] : [10, 34, 52, 62, 64, 58, 44, 22],
      diemNhan: 4, hienTuBuoc: 1, nhanManhOBuoc: [1, s3], hieuUngVao: 'draw'});
    pt.push({loai: 'label', id: 'nhip', x: 460, y: 40, nhan: 'Khảo sát hàm số', hienTuBuoc: 2});
    pt.push({loai: 'label', id: 'kq', x: 460, y: 470, nhan: nho ? 'Giá trị nhỏ nhất' : 'Giá trị lớn nhất', hienTuBuoc: s3, nhanManhOBuoc: [sL]});
  }
  return {viewBox: [0, 0, 920, 500], mo_ta: 'Tự cứu 0-API sanKhauDong: ' + dang, tu_cuu: true, dang: dang, phan_tu: pt};
}
// Gắn sanKhauDong tự cứu vào kb (đủ >= 3 bước). Trả true nếu gắn được (qua cổng kiểm định).
function tuCuuSanKhauDong_(kb, r) {
  if (!kb || typeof kb !== 'object') return false;
  if (!kb.khung4tang || typeof kb.khung4tang !== 'object') kb.khung4tang = {};
  var k4 = kb.khung4tang;
  if (!Array.isArray(k4.buoc) || k4.buoc.length < 3) {
    var dsCanh = Array.isArray(kb.canh) ? kb.canh : [], nhanMd = ['PHÂN TÍCH ĐỀ', 'THIẾT LẬP', 'TÍNH TOÁN', 'KẾT LUẬN'];
    var soB = Math.max(3, Math.min(4, dsCanh.length || 3));
    k4.buoc = [];
    for (var bi = 0; bi < soB; bi++) {
      var cc = dsCanh[Math.min(bi, Math.max(0, dsCanh.length - 1))] || {}, loi = String(cc.loi_thoai || '').trim();
      k4.buoc.push({nhan: nhanMd[bi], tieu_de: String(cc.tieu_de_canh || nhanMd[bi]).trim().slice(0, 40), khi_noi: loi.split(/\s+/).slice(0, 4).join(' '),
        canh: Math.min(bi + 1, Math.max(1, dsCanh.length)), the: []});
    }
  }
  var sk = dungSanKhauDongDuPhong_(kb);
  var loiSk = kiemSanKhauDong_(sk, soBuocKb_(kb) || null, deBaiKbSkd_(kb, r));
  if (loiSk.length) { if (typeof nhatKy_ === 'function') nhatKy_('SAN_KHAU_DONG', ((r && r.id) || '') + ': tự cứu 0-API trượt cổng (' + loiSk.slice(0, 3).join('; ') + ')'); return false; }
  kb.sanKhauDong = sk;
  kb.tuyen_t2 = 'san_khau_dong';
  kb.tu_cuu_t2 = true;
  delete kb.tu_sinh_hong;
  delete k4.canh_3d_vector;
  delete k4.tu_sinh;
  if (k4.san_khau && typeof k4.san_khau === 'object') delete k4.san_khau;
  if (kb.san_khau_dich === 'tu_sinh_svg') delete kb.san_khau_dich;
  if (typeof nhatKy_ === 'function') nhatKy_('SAN_KHAU_DONG', ((r && r.id) || '') + ': tự cứu 0-API sanKhauDong (' + sk.dang + ', ' + sk.phan_tu.length + ' phần tử) — không người que, không sân khấu cũ');
  return true;
}

/* ---------- v103 khóa toán hiển thị T3 (bản đôi khung4tang/toan_hien_thi.py) ---------- */
var SS_XS_ = {'>=': '\\ge', '≥': '\\ge', '\\geq': '\\ge', '\\ge': '\\ge', '<=': '\\le', '≤': '\\le', '\\leq': '\\le', '\\le': '\\le', '>': '>', '<': '<'};
var RE_SS_XS_ = '(>=|<=|≥|≤|\\\\geq|\\\\leq|\\\\ge|\\\\le|>|<)';
function chuanKyHieuXacSuat_(s) {
  if (typeof s !== 'string' || s.indexOf('P') < 0) return s;
  var t = s;
  t = t.replace(new RegExp('\\bP\\s*\\(\\s*' + RE_SS_XS_ + '\\s*(\\d+)\\s*\\)', 'g'), function (m, a, n) { return 'P(X ' + SS_XS_[a] + ' ' + n + ')'; });
  t = t.replace(new RegExp('\\bP\\s*' + RE_SS_XS_ + '(?![=])\\s*(\\d+)(?![\\d.,(])', 'g'), function (m, a, n) { return 'P(X ' + SS_XS_[a] + ' ' + n + ')'; });
  t = t.replace(/\bP\s*\(\s*(\d+)\s*\)/g, 'P(X = $1)');
  t = t.replace(/\bP\s*\(\s*\\(?:bar|overline)\s*\{?\s*([A-Z])\s*\}?\s*\)/g, 'P(\\overline{$1})');
  t = t.replace(/\bP\s*\\(?:bar|overline)\s*\{?\s*([A-Z])\s*\}?/g, 'P(\\overline{$1})');
  t = t.replace(/\bP\s*\(\s*([A-Z])\s*(?:'|’)\s*\)/g, 'P(\\overline{$1})');
  return t;
}
function tachVeDangThuc_(dong) {
  var s = String(dong), ra = [], buf = '', sau = 0, qh = '', i = 0;
  while (i < s.length) {
    var c = s[i];
    if ('({['.indexOf(c) >= 0) sau++;
    else if (')}]'.indexOf(c) >= 0) sau = Math.max(0, sau - 1);
    if (sau === 0) {
      if (s.substr(i, 7) === '\\approx') { ra.push([buf, qh]); buf = ''; qh = '≈'; i += 7; continue; }
      if (c === '≈') { ra.push([buf, qh]); buf = ''; qh = '≈'; i++; continue; }
      if (c === '=' && (i === 0 || '<>!:=≤≥'.indexOf(s[i - 1]) < 0) && (i + 1 >= s.length || s[i + 1] !== '=')) { ra.push([buf, qh]); buf = ''; qh = '='; i++; continue; }
    }
    buf += c;
    i++;
  }
  ra.push([buf, qh]);
  return ra;
}
function chuanBieuThucSo_(ve) {
  var s = String(ve || '').trim();
  if (!s || s.indexOf('?') >= 0) return null;
  s = s.replace(/\\(?:left|right|displaystyle|,|;|!|quad|qquad)/g, ' ').split('\\ ').join(' ');
  s = s.replace(/\\(?:text|mathrm|textrm|operatorname)\s*\{[^{}]*\}\s*(?:\^\s*\{?\s*[23]\s*\}?)?/g, ' ');
  s = s.replace(/(?<=[\d)}])\s*(?:dm|cm|mm|km|m|kg|g|ha|l|ml|s|h)\s*(?:\^\s*\{?\s*[23]\s*\}?|²|³)?(?![A-Za-zÀ-ỹ])/g, ' ');
  s = s.replace(/(?<=[\d)}])\s*(?:đồng|triệu|nghìn|người|viên|bi|thẻ|cách|lần|giờ|phút|giây|lít|năm|tháng)(?![A-Za-zÀ-ỹ])/g, ' ');
  s = s.split('\\%').join('%').replace(/%/g, '/100');
  for (var k = 0; k < 6; k++) {
    var s2 = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))').replace(/\\sqrt\s*\{([^{}]*)\}/g, '(($1)**0.5)');
    if (s2 === s) break;
    s = s2;
  }
  s = s.replace(/\\(?:cdot|times)|[×·∙]/g, '*').replace(/\\div|÷|:/g, '/').replace(/\\pi|π/g, '(3.141592653589793)');
  s = s.replace(/−/g, '-').replace(/–/g, '-').split('{,}').join('.');
  s = s.replace(/\^\s*\{([^{}]*)\}/g, '**($1)').replace(/\^\s*(\d+)/g, '**$1').replace(/²/g, '**2').replace(/³/g, '**3');
  s = s.replace(/\{/g, '(').replace(/\}/g, ')').replace(/\[/g, '(').replace(/\]/g, ')');
  s = s.replace(/(?<![\d.,])\d{1,3}(?:\.\d{3})+(?![\d,])/g, function (m) { return m.split('.').join(''); });
  s = s.replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, '');
  if (!s || /[^0-9.+\-*/()]/.test(s)) return null;
  return s.replace(/(\d|\))(\()/g, '$1*$2').replace(/(\))(\d)/g, '$1*$2');
}
// Bộ tính an toàn (chỉ số, + - * / ** ngoặc; ** kết hợp phải, dấu trừ một ngôi yếu hơn ** như Python)
function tinhBieuThucSo_(bt) {
  var i = 0;
  var so = function () { var m = /^(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/.exec(bt.slice(i)); if (!m) throw new Error('so'); i += m[0].length; return Number(m[0]); };
  var nguyenTo = function () { if (bt[i] === '(') { i++; var v = cong(); if (bt[i] !== ')') throw new Error(')'); i++; return v; } return so(); };
  var mu = function () {
    var a = nguyenTo();
    if (bt.substr(i, 2) === '**') { i += 2; var b = motNgoi(); if (Math.abs(b) > 12 || Math.abs(a) > 1e9) throw new Error('mu'); return Math.pow(a, b); }
    return a;
  };
  var motNgoi = function () { if (bt[i] === '-') { i++; return -motNgoi(); } if (bt[i] === '+') { i++; return motNgoi(); } return mu(); };
  var nhan = function () {
    var v = motNgoi();
    while (bt[i] === '*' && bt[i + 1] !== '*' || bt[i] === '/') { var op = bt[i++]; var w = motNgoi(); if (op === '/') { if (w === 0) throw new Error('0'); v /= w; } else v *= w; }
    return v;
  };
  var cong = function () { var v = nhan(); while (bt[i] === '+' || bt[i] === '-') { var op = bt[i++]; var w = nhan(); v = op === '+' ? v + w : v - w; } return v; };
  var v = cong();
  if (i !== bt.length) throw new Error('du');
  return v;
}
function giaTriVeSo_(ve) {
  var bt = chuanBieuThucSo_(ve);
  if (bt === null) return null;
  try { var v = tinhBieuThucSo_(bt); return isFinite(v) ? v : null; } catch (e) { return null; }
}
function dungSaiVe_(ve) {
  var re = /\d[.,](\d+)/g, m, mx = -1, s = String(ve).split('{,}').join(',');
  while ((m = re.exec(s))) mx = Math.max(mx, m[1].length);
  return mx >= 0 ? 0.5 * Math.pow(10, -mx) * 1.001 : 0;
}
function khopVeSo_(a, va, b, vb, qh) {
  var tol = Math.max(dungSaiVe_(a), dungSaiVe_(b), 1e-9 * Math.max(1, Math.abs(va), Math.abs(vb)));
  if (qh === '≈') tol = Math.max(tol, 0.011 * Math.max(Math.abs(va), Math.abs(vb)), 0.0051);
  return Math.abs(va - vb) <= tol;
}
function kiemChuoiDangThuc_(dong) {
  if (typeof dong !== 'string' || (dong.indexOf('=') < 0 && dong.indexOf('≈') < 0 && dong.indexOf('\\approx') < 0)) return [];
  var ve = tachVeDangThuc_(dong);
  if (ve.length < 2) return [];
  var so = ve.map(function (x) { return [x[0].trim(), giaTriVeSo_(x[0]), x[1]]; });
  var co = [];
  so.forEach(function (x, i) { if (x[1] !== null) co.push(i); });
  var loi = [];
  for (var k = 0; k + 1 < co.length; k++) {
    var i = co[k], j = co[k + 1], qh = '=';
    for (var x = i + 1; x <= j; x++) if (so[x][2] === '≈') qh = '≈';
    if (!khopVeSo_(so[i][0], so[i][1], so[j][0], so[j][1], qh)) {
      loi.push("TOAN_DANG_THUC_SAI: '" + so[i][0] + "' (= " + Number(so[i][1].toPrecision(6)) + ') ' + qh + " '" + so[j][0] + "' (= " + Number(so[j][1].toPrecision(6)) + ') lệch giá trị trong dòng "' + dong.slice(0, 80) + '"');
    }
  }
  return loi;
}
// BP2: chuẩn ký hiệu xác suất tại chỗ + gom lỗi đẳng thức trên thẻ T3 / màn hình cảnh (TT / VD) -> 1 lượt AI sửa, sau đó chỉ cảnh báo
function loiDangThucKb_(kb) {
  if (!kb || typeof kb !== 'object' || kb.luong === 'hinh_hoc_thuan' || kb.hinh_phang_chuan || kb.hinh_khong_gian) return [];
  var loi = [];
  (((kb.khung4tang || {}).buoc) || []).forEach(function (b, j) {
    ((b && b.the) || []).forEach(function (th) {
      if (!th || typeof th !== 'object') return;
      if (Array.isArray(th.dong)) th.dong = th.dong.map(function (d) { return typeof d === 'string' ? chuanKyHieuXacSuat_(d) : d; });
      if (typeof th.noi_dung === 'string') th.noi_dung = chuanKyHieuXacSuat_(th.noi_dung);
      (Array.isArray(th.dong) ? th.dong : []).concat(typeof th.noi_dung === 'string' ? [th.noi_dung] : []).forEach(function (d) {
        kiemChuoiDangThuc_(String(d)).forEach(function (x) { loi.push(x.replace(': ', ': bước ' + (j + 1) + ' ')); });
      });
    });
  });
  (kb.canh || []).forEach(function (c, i) {
    if (!c || !Array.isArray(c.noi_dung_man_hinh)) return;
    c.noi_dung_man_hinh = c.noi_dung_man_hinh.map(function (d) { return typeof d === 'string' ? chuanKyHieuXacSuat_(d) : d; });
    c.noi_dung_man_hinh.forEach(function (d) { kiemChuoiDangThuc_(String(d)).forEach(function (x) { loi.push(x.replace(': ', ': cảnh ' + (i + 1) + ' ')); }); });
  });
  return loi;
}
