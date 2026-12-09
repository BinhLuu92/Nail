-- Migration 00005: Shifts and Cash Register (EPIC 6)
-- Specifications: THS-060, THS-061, THS-062

CREATE TABLE IF NOT EXISTS ca_lam_viec (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thoi_gian_mo TIMESTAMPTZ NOT NULL DEFAULT now(),
    nguoi_mo UUID REFERENCES auth.users(id),
    ton_dau INTEGER NOT NULL DEFAULT 0, -- VND integer
    thoi_gian_dong TIMESTAMPTZ,
    nguoi_dong UUID REFERENCES auth.users(id),
    ton_ly_thuyet INTEGER NOT NULL DEFAULT 0,
    ton_thuc_te INTEGER,
    chenh_lech INTEGER NOT NULL DEFAULT 0,
    ly_do_chenh_lech TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS phieu_thu_chi (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ca_lam_viec_id UUID NOT NULL REFERENCES ca_lam_viec(id) ON DELETE CASCADE,
    loai TEXT NOT NULL, -- 'thu', 'chi'
    so_tien INTEGER NOT NULL DEFAULT 0,
    hang_muc TEXT NOT NULL, -- 'vua_vat_tu', 'tam_ung_luong', 'tra_tip', 'chi_vat'
    ghi_chu TEXT,
    nhan_vien_id UUID REFERENCES nhan_vien(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Audit triggers
CREATE TRIGGER trg_audit_ca_lam_viec AFTER INSERT OR UPDATE OR DELETE ON ca_lam_viec FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();
CREATE TRIGGER trg_audit_phieu_thu_chi AFTER INSERT OR UPDATE OR DELETE ON phieu_thu_chi FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

-- RLS
ALTER TABLE ca_lam_viec ENABLE ROW LEVEL SECURITY;
ALTER TABLE phieu_thu_chi ENABLE ROW LEVEL SECURITY;

-- Policies for ca_lam_viec
CREATE POLICY policy_chu_tiem_all_ca_lam_viec ON ca_lam_viec FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_ca_lam_viec ON ca_lam_viec FOR ALL USING (current_user_role() = 'le_tan');

-- Policies for phieu_thu_chi
CREATE POLICY policy_chu_tiem_all_phieu_thu_chi ON phieu_thu_chi FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_phieu_thu_chi ON phieu_thu_chi FOR ALL USING (current_user_role() = 'le_tan');

-- DOWN
-- DROP TRIGGER IF EXISTS trg_audit_ca_lam_viec ON ca_lam_viec;
-- DROP TRIGGER IF EXISTS trg_audit_phieu_thu_chi ON phieu_thu_chi;
-- DROP TABLE IF EXISTS phieu_thu_chi;
-- DROP TABLE IF EXISTS ca_lam_viec;
