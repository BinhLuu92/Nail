-- Migration 00004: 3-Tier Bill Schema & Payments (EPIC 3 & EPIC 4)
-- Specifications: THS-030, THS-031, THS-032, THS-033, THS-034, THS-040

DO $$ BEGIN
    CREATE TYPE trang_thai_bill_enum AS ENUM ('dang_phuc_vu', 'cho_thanh_toan', 'da_thanh_toan', 'da_huy', 'da_hoan_tien');
    CREATE TYPE phuong_thuc_thanh_toan_enum AS ENUM ('tien_mat', 'chuyen_khoan', 'the', 'tru_so_du_the', 'ghi_no');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. Tier 1: Bill Header (THS-030)
CREATE TABLE IF NOT EXISTS bill (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    khach_hang_id UUID REFERENCES khach_hang(id) ON DELETE RESTRICT,
    ca_lam_viec_id UUID,
    thoi_gian_mo TIMESTAMPTZ NOT NULL DEFAULT now(),
    thoi_gian_dong TIMESTAMPTZ,
    trang_thai trang_thai_bill_enum NOT NULL DEFAULT 'dang_phuc_vu',
    giam_gia_bill INTEGER NOT NULL DEFAULT 0, -- VND integer
    da_coc INTEGER NOT NULL DEFAULT 0, -- VND integer (Deposit deducted)
    tong_bill INTEGER NOT NULL DEFAULT 0, -- VND integer
    ghi_chu TEXT,
    bill_dieu_chinh_cho_id UUID REFERENCES bill(id) ON DELETE SET NULL, -- Refund / Adjustment reference
    nguoi_tao UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Tier 2: Bill Service Group assigned to Staff (THS-030)
CREATE TABLE IF NOT EXISTS bill_nhom (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id UUID NOT NULL REFERENCES bill(id) ON DELETE CASCADE,
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id) ON DELETE RESTRICT,
    nhom_dich_vu_id UUID NOT NULL REFERENCES nhom_dich_vu(id) ON DELETE RESTRICT,
    ten_nhom_snapshot TEXT NOT NULL,
    tong_phu INTEGER NOT NULL DEFAULT 0, -- VND integer
    giam_gia_phan_bo INTEGER NOT NULL DEFAULT 0, -- Allocated bill discount (THS-032)
    hoa_hong INTEGER NOT NULL DEFAULT 0, -- Snapshot commission amount (THS-033)
    ty_le_hh_snapshot NUMERIC(5,4) NOT NULL DEFAULT 0, -- Snapshot commission rate
    tip INTEGER NOT NULL DEFAULT 0, -- Tip for staff (THS-062)
    thu_tu INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Tier 3: Bill Line Item (THS-030)
CREATE TABLE IF NOT EXISTS bill_dong (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_nhom_id UUID NOT NULL REFERENCES bill_nhom(id) ON DELETE CASCADE,
    dich_vu_id UUID REFERENCES dich_vu(id) ON DELETE RESTRICT,
    ten_dich_vu_snapshot TEXT NOT NULL,
    nv_ghi_de_id UUID REFERENCES nhan_vien(id) ON DELETE SET NULL, -- Optional staff override
    so_luong INTEGER NOT NULL DEFAULT 1,
    gia_niem_yet INTEGER NOT NULL DEFAULT 0,
    gia_thuc_thu INTEGER NOT NULL DEFAULT 0,
    thanh_tien INTEGER GENERATED ALWAYS AS (so_luong * gia_thuc_thu) STORED,
    thu_tu INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT chk_so_luong_positive CHECK (so_luong > 0),
    CONSTRAINT chk_gia_thuc_thu_non_negative CHECK (gia_thuc_thu >= 0)
);

-- Payments table (THS-040)
CREATE TABLE IF NOT EXISTS thanh_toan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_id UUID NOT NULL REFERENCES bill(id) ON DELETE CASCADE,
    phuong_thuc phuong_thuc_thanh_toan_enum NOT NULL,
    so_tien INTEGER NOT NULL DEFAULT 0,
    tham_chieu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_so_tien_positive CHECK (so_tien > 0)
);

-- Constraint & Trigger: Bill da_thanh_toan is IMMUTABLE (THS-030)
CREATE OR REPLACE FUNCTION fn_check_bill_immutability()
RETURNS TRIGGER AS $$
BEGIN
    IF (OLD.trang_thai = 'da_thanh_toan' AND NEW.trang_thai = 'da_thanh_toan') THEN
        RAISE EXCEPTION 'Bill da_thanh_toan is immutable. Use bill_dieu_chinh_cho_id to make adjustment bills.';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_bill_immutability
    BEFORE UPDATE ON bill
    FOR EACH ROW EXECUTE FUNCTION fn_check_bill_immutability();

-- Audit Triggers
CREATE TRIGGER trg_audit_bill AFTER INSERT OR UPDATE OR DELETE ON bill FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();
CREATE TRIGGER trg_audit_bill_nhom AFTER INSERT OR UPDATE OR DELETE ON bill_nhom FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();
CREATE TRIGGER trg_audit_bill_dong AFTER INSERT OR UPDATE OR DELETE ON bill_dong FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();
CREATE TRIGGER trg_audit_thanh_toan AFTER INSERT OR UPDATE OR DELETE ON thanh_toan FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

-- RLS
ALTER TABLE bill ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_nhom ENABLE ROW LEVEL SECURITY;
ALTER TABLE bill_dong ENABLE ROW LEVEL SECURITY;
ALTER TABLE thanh_toan ENABLE ROW LEVEL SECURITY;

-- Policies for bill
CREATE POLICY policy_chu_tiem_all_bill ON bill FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_bill ON bill FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_select_own_bill ON bill FOR SELECT USING (
    current_user_role() = 'ky_thuat_vien' AND (
        id IN (
            SELECT bill_id FROM bill_nhom WHERE nhan_vien_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
        ) OR id IN (
            SELECT bn.bill_id FROM bill_nhom bn JOIN bill_dong bd ON bn.id = bd.bill_nhom_id WHERE bd.nv_ghi_de_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
        )
    )
);

-- Policies for bill_nhom
CREATE POLICY policy_chu_tiem_all_bill_nhom ON bill_nhom FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_bill_nhom ON bill_nhom FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_select_own_bill_nhom ON bill_nhom FOR SELECT USING (
    current_user_role() = 'ky_thuat_vien' AND (
        nhan_vien_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid()) OR
        id IN (
            SELECT bill_nhom_id FROM bill_dong WHERE nv_ghi_de_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
        )
    )
);

-- Policies for bill_dong
CREATE POLICY policy_chu_tiem_all_bill_dong ON bill_dong FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_bill_dong ON bill_dong FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_select_own_bill_dong ON bill_dong FOR SELECT USING (
    current_user_role() = 'ky_thuat_vien' AND (
        nv_ghi_de_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid()) OR
        bill_nhom_id IN (
            SELECT id FROM bill_nhom WHERE nhan_vien_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
        )
    )
);

-- Policies for thanh_toan
CREATE POLICY policy_chu_tiem_all_thanh_toan ON thanh_toan FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_thanh_toan ON thanh_toan FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_select_own_thanh_toan ON thanh_toan FOR SELECT USING (
    current_user_role() = 'ky_thuat_vien' AND (
        bill_id IN (
            SELECT bill_id FROM bill_nhom WHERE nhan_vien_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
        ) OR bill_id IN (
            SELECT bn.bill_id FROM bill_nhom bn JOIN bill_dong bd ON bn.id = bd.bill_nhom_id WHERE bd.nv_ghi_de_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
        )
    )
);

-- DOWN
-- DROP TRIGGER IF EXISTS trg_bill_immutability ON bill;
-- DROP TRIGGER IF EXISTS trg_audit_bill ON bill;
-- DROP TRIGGER IF EXISTS trg_audit_bill_nhom ON bill_nhom;
-- DROP TRIGGER IF EXISTS trg_audit_bill_dong ON bill_dong;
-- DROP TRIGGER IF EXISTS trg_audit_thanh_toan ON thanh_toan;
-- DROP FUNCTION IF EXISTS fn_check_bill_immutability();
-- DROP TABLE IF EXISTS thanh_toan;
-- DROP TABLE IF EXISTS bill_dong;
-- DROP TABLE IF EXISTS bill_nhom;
-- DROP TABLE IF EXISTS bill;
-- DROP TYPE IF EXISTS trang_thai_bill_enum;
-- DROP TYPE IF EXISTS phuong_thuc_thanh_toan_enum;
