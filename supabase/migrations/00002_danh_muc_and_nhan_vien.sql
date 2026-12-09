-- Migration 00002: Catalog & Staff Schema
-- Specifications: THS-002, THS-010, THS-011, THS-012

DO $$ BEGIN
    CREATE TYPE vai_tro_enum AS ENUM ('chu_tiem', 'le_tan', 'ky_thuat_vien');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Staff table (THS-011)
CREATE TABLE IF NOT EXISTS nhan_vien (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ho_ten TEXT NOT NULL,
    sdt TEXT,
    bac_tho TEXT,
    ty_le_hh_mac_dinh NUMERIC(5,4) NOT NULL DEFAULT 0.0000, -- e.g. 0.4000 = 40%
    luong_cung INTEGER NOT NULL DEFAULT 0, -- VND integer
    ngay_vao_lam DATE,
    dang_lam_viec BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- User mapping table (THS-002)
CREATE TABLE IF NOT EXISTS nguoi_dung (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    sdt TEXT,
    nhan_vien_id UUID REFERENCES nhan_vien(id) ON DELETE SET NULL,
    vai_tro vai_tro_enum NOT NULL DEFAULT 'ky_thuat_vien',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Service Categories (2-level hierarchy) (THS-010)
CREATE TABLE IF NOT EXISTS nhom_dich_vu (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ten_nhom TEXT NOT NULL,
    thu_tu INTEGER NOT NULL DEFAULT 0,
    da_xoa BOOLEAN NOT NULL DEFAULT false, -- Soft delete requirement
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Services (THS-010)
CREATE TABLE IF NOT EXISTS dich_vu (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nhom_dich_vu_id UUID NOT NULL REFERENCES nhom_dich_vu(id) ON DELETE RESTRICT,
    ten_dich_vu TEXT NOT NULL,
    gia_niem_yet INTEGER NOT NULL DEFAULT 0, -- VND integer, NO float
    ty_le_hh NUMERIC(5,4), -- Nullable override for service level
    thoi_luong_phut INTEGER NOT NULL DEFAULT 30,
    da_xoa BOOLEAN NOT NULL DEFAULT false, -- Soft delete requirement
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_gia_niem_yet_non_negative CHECK (gia_niem_yet >= 0),
    CONSTRAINT chk_thoi_luong_positive CHECK (thoi_luong_phut > 0)
);

-- Staff x Service Skill & Commission Matrix (THS-012)
CREATE TABLE IF NOT EXISTS nv_dich_vu (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id) ON DELETE CASCADE,
    nhom_dich_vu_id UUID NOT NULL REFERENCES nhom_dich_vu(id) ON DELETE CASCADE,
    ty_le_hh_rieng NUMERIC(5,4), -- Nullable override for staff x service group
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_nv_dich_vu UNIQUE (nhan_vien_id, nhom_dich_vu_id)
);

-- Audit triggers on catalog tables
CREATE TRIGGER trg_audit_nhan_vien
    AFTER INSERT OR UPDATE OR DELETE ON nhan_vien
    FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

CREATE TRIGGER trg_audit_nhom_dich_vu
    AFTER INSERT OR UPDATE OR DELETE ON nhom_dich_vu
    FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

CREATE TRIGGER trg_audit_dich_vu
    AFTER INSERT OR UPDATE OR DELETE ON dich_vu
    FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

-- Enable Row Level Security (RLS)
ALTER TABLE nhan_vien ENABLE ROW LEVEL SECURITY;
ALTER TABLE nguoi_dung ENABLE ROW LEVEL SECURITY;
ALTER TABLE nhom_dich_vu ENABLE ROW LEVEL SECURITY;
ALTER TABLE dich_vu ENABLE ROW LEVEL SECURITY;
ALTER TABLE nv_dich_vu ENABLE ROW LEVEL SECURITY;
ALTER TABLE he_thong_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE nhat_ky_thay_doi ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user role
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS vai_tro_enum AS $$
DECLARE
    v_role vai_tro_enum;
BEGIN
    SELECT vai_tro INTO v_role FROM nguoi_dung WHERE id = auth.uid();
    RETURN COALESCE(v_role, 'ky_thuat_vien'::vai_tro_enum);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS POLICIES:
-- 1. chu_tiem: All permissions
CREATE POLICY policy_chu_tiem_all_nhan_vien ON nhan_vien FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_chu_tiem_all_nguoi_dung ON nguoi_dung FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_chu_tiem_all_nhom_dich_vu ON nhom_dich_vu FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_chu_tiem_all_dich_vu ON dich_vu FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_chu_tiem_all_nv_dich_vu ON nv_dich_vu FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_chu_tiem_all_he_thong_log ON he_thong_log FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_chu_tiem_all_nhat_ky_thay_doi ON nhat_ky_thay_doi FOR ALL USING (current_user_role() = 'chu_tiem');

-- 2. le_tan: Manage catalog & read staff
CREATE POLICY policy_le_tan_read_nhan_vien ON nhan_vien FOR SELECT USING (current_user_role() = 'le_tan');
CREATE POLICY policy_le_tan_crud_nhom_dich_vu ON nhom_dich_vu FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_le_tan_crud_dich_vu ON dich_vu FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_le_tan_read_nv_dich_vu ON nv_dich_vu FOR SELECT USING (current_user_role() = 'le_tan');
CREATE POLICY policy_le_tan_read_nguoi_dung ON nguoi_dung FOR SELECT USING (auth.uid() = id);

-- 3. ky_thuat_vien: Read active services & own data only
CREATE POLICY policy_ktv_read_active_nhom ON nhom_dich_vu FOR SELECT USING (da_xoa = false);
CREATE POLICY policy_ktv_read_active_dich_vu ON dich_vu FOR SELECT USING (da_xoa = false);
CREATE POLICY policy_ktv_read_own_nv_dich_vu ON nv_dich_vu FOR SELECT USING (
    nhan_vien_id IN (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
);
CREATE POLICY policy_ktv_read_own_user ON nguoi_dung FOR SELECT USING (auth.uid() = id);

-- DOWN
-- DROP POLICY IF EXISTS policy_chu_tiem_all_nhan_vien ON nhan_vien;
-- DROP POLICY IF EXISTS policy_chu_tiem_all_nguoi_dung ON nguoi_dung;
-- DROP POLICY IF EXISTS policy_chu_tiem_all_nhom_dich_vu ON nhom_dich_vu;
-- DROP POLICY IF EXISTS policy_chu_tiem_all_dich_vu ON dich_vu;
-- DROP POLICY IF EXISTS policy_chu_tiem_all_nv_dich_vu ON nv_dich_vu;
-- DROP POLICY IF EXISTS policy_chu_tiem_all_he_thong_log ON he_thong_log;
-- DROP POLICY IF EXISTS policy_chu_tiem_all_nhat_ky_thay_doi ON nhat_ky_thay_doi;
-- DROP POLICY IF EXISTS policy_le_tan_read_nhan_vien ON nhan_vien;
-- DROP POLICY IF EXISTS policy_le_tan_crud_nhom_dich_vu ON nhom_dich_vu;
-- DROP POLICY IF EXISTS policy_le_tan_crud_dich_vu ON dich_vu;
-- DROP POLICY IF EXISTS policy_le_tan_read_nv_dich_vu ON nv_dich_vu;
-- DROP POLICY IF EXISTS policy_le_tan_read_nguoi_dung ON nguoi_dung;
-- DROP POLICY IF EXISTS policy_ktv_read_active_nhom ON nhom_dich_vu;
-- DROP POLICY IF EXISTS policy_ktv_read_active_dich_vu ON dich_vu;
-- DROP POLICY IF EXISTS policy_ktv_read_own_nv_dich_vu ON nv_dich_vu;
-- DROP POLICY IF EXISTS policy_ktv_read_own_user ON nguoi_dung;
-- DROP FUNCTION IF EXISTS current_user_role();
-- DROP TRIGGER IF EXISTS trg_audit_nhan_vien ON nhan_vien;
-- DROP TRIGGER IF EXISTS trg_audit_nhom_dich_vu ON nhom_dich_vu;
-- DROP TRIGGER IF EXISTS trg_audit_dich_vu ON dich_vu;
-- DROP TABLE IF EXISTS nv_dich_vu;
-- DROP TABLE IF EXISTS dich_vu;
-- DROP TABLE IF EXISTS nhom_dich_vu;
-- DROP TABLE IF EXISTS nguoi_dung;
-- DROP TABLE IF EXISTS nhan_vien;
-- DROP TYPE IF EXISTS vai_tro_enum;
