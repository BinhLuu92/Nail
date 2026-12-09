-- Migration 00010: P2 Missing Features (THS-022, THS-063, THS-080, THS-081, THS-103)

-- 1. Alter khach_hang for visit count & created date
ALTER TABLE khach_hang ADD COLUMN IF NOT EXISTS so_lan_ghe INTEGER NOT NULL DEFAULT 0;
ALTER TABLE khach_hang ADD COLUMN IF NOT EXISTS ngay_tao TIMESTAMPTZ NOT NULL DEFAULT now();

-- 2. Alter bill for product images & note
ALTER TABLE bill ADD COLUMN IF NOT EXISTS images TEXT[];
ALTER TABLE bill ADD COLUMN IF NOT EXISTS image_note TEXT;

-- 3. Bank Statement Reconciliation Tables
CREATE TABLE IF NOT EXISTS phien_doi_chieu (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ten_file TEXT NOT NULL,
    ngay_import TIMESTAMPTZ NOT NULL DEFAULT now(),
    tong_giao_dich INTEGER NOT NULL DEFAULT 0,
    da_khop INTEGER NOT NULL DEFAULT 0,
    cho_xu_ly INTEGER NOT NULL DEFAULT 0,
    bo_qua INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS giao_dich_ngan_hang (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phien_doi_chieu_id UUID REFERENCES phien_doi_chieu(id) ON DELETE CASCADE,
    ngay DATE NOT NULL,
    so_tien INTEGER NOT NULL DEFAULT 0,
    noi_dung TEXT,
    nguon TEXT,
    bill_id UUID REFERENCES bill(id) ON DELETE SET NULL,
    trang_thai TEXT NOT NULL DEFAULT 'cho_xu_ly', -- 'da_khop', 'cho_xu_ly', 'bo_qua'
    khop_tu_dong BOOLEAN NOT NULL DEFAULT false,
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE phien_doi_chieu ENABLE ROW LEVEL SECURITY;
ALTER TABLE giao_dich_ngan_hang ENABLE ROW LEVEL SECURITY;

CREATE POLICY policy_chu_tiem_all_phien_doi_chieu ON phien_doi_chieu FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_chu_tiem_all_giao_dich_ngan_hang ON giao_dich_ngan_hang FOR ALL USING (current_user_role() = 'chu_tiem');

-- DOWN
-- DROP TABLE IF EXISTS giao_dich_ngan_hang;
-- DROP TABLE IF EXISTS phien_doi_chieu;
-- ALTER TABLE bill DROP COLUMN IF EXISTS image_note;
-- ALTER TABLE bill DROP COLUMN IF EXISTS images;
-- ALTER TABLE khach_hang DROP COLUMN IF EXISTS ngay_tao;
-- ALTER TABLE khach_hang DROP COLUMN IF EXISTS so_lan_ghe;
