-- UP
DO $$ BEGIN
  CREATE TYPE loai_giam_gia_enum AS ENUM ('phan_tram', 'vnd');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

ALTER TABLE vouchers
  ADD COLUMN IF NOT EXISTS loai_giam_gia loai_giam_gia_enum NOT NULL DEFAULT 'vnd',
  ADD COLUMN IF NOT EXISTS ngay_het_han TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS don_toi_thieu INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS so_lan_toi_da INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS so_lan_da_dung INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mo_ta TEXT;

-- Constraint: nếu loại = phan_tram thì gia_tri phải từ 1-100
DO $$ BEGIN
  ALTER TABLE vouchers ADD CONSTRAINT chk_phan_tram
    CHECK (loai_giam_gia != 'phan_tram' OR (gia_tri >= 1 AND gia_tri <= 100));
EXCEPTION WHEN duplicate_object THEN null;
END $$;
