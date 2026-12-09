-- DOWN
ALTER TABLE vouchers DROP CONSTRAINT IF EXISTS chk_phan_tram;
ALTER TABLE vouchers
  DROP COLUMN IF EXISTS loai_giam_gia,
  DROP COLUMN IF EXISTS ngay_het_han,
  DROP COLUMN IF EXISTS don_toi_thieu,
  DROP COLUMN IF EXISTS so_lan_toi_da,
  DROP COLUMN IF EXISTS so_lan_da_dung,
  DROP COLUMN IF EXISTS mo_ta;
DROP TYPE IF EXISTS loai_giam_gia_enum;
