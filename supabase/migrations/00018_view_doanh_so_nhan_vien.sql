-- UP
CREATE OR REPLACE VIEW v_doanh_so_nhan_vien AS
SELECT
  bn.nhan_vien_id,
  DATE_TRUNC('month', b.thoi_gian_dong) AS thang,
  COUNT(DISTINCT b.id)                  AS so_bill,
  SUM(bn.tong_phu)                      AS tong_doanh_thu,
  SUM(bn.hoa_hong)                      AS tong_hoa_hong,
  SUM(bn.tip)                           AS tong_tip,
  SUM(bn.giam_gia_phan_bo)             AS tong_giam_gia
FROM bill_nhom bn
JOIN bill b ON b.id = bn.bill_id
WHERE b.trang_thai = 'da_thanh_toan'
GROUP BY bn.nhan_vien_id,
         DATE_TRUNC('month', b.thoi_gian_dong);
