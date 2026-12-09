-- Migration 00001: System Logging & Audit Trail
-- Specification: THS-003 & THS-004

CREATE TABLE IF NOT EXISTS he_thong_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    request_id TEXT NOT NULL,
    user_id UUID,
    route TEXT NOT NULL,
    action TEXT NOT NULL,
    status TEXT NOT NULL,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    meta JSONB
);

CREATE INDEX IF NOT EXISTS idx_he_thong_log_timestamp ON he_thong_log(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_he_thong_log_request_id ON he_thong_log(request_id);
CREATE INDEX IF NOT EXISTS idx_he_thong_log_user_id ON he_thong_log(user_id);

-- Audit log table (THS-004)
CREATE TABLE IF NOT EXISTS nhat_ky_thay_doi (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bang TEXT NOT NULL,
    ban_ghi_id TEXT NOT NULL,
    hanh_dong TEXT NOT NULL, -- 'INSERT', 'UPDATE', 'DELETE'
    du_lieu_cu JSONB,
    du_lieu_moi JSONB,
    nguoi_thuc_hien UUID,
    thoi_gian TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nhat_ky_thay_doi_bang_ban_ghi ON nhat_ky_thay_doi(bang, ban_ghi_id);
CREATE INDEX IF NOT EXISTS idx_nhat_ky_thay_doi_thoi_gian ON nhat_ky_thay_doi(thoi_gian DESC);

-- Postgres trigger function for automatic audit trail logging
CREATE OR REPLACE FUNCTION fn_ghi_nhat_ky_thay_doi()
RETURNS TRIGGER AS $$
DECLARE
    v_user_id UUID;
    v_ban_ghi_id TEXT;
    v_du_lieu_cu JSONB := NULL;
    v_du_lieu_moi JSONB := NULL;
BEGIN
    BEGIN
        v_user_id := auth.uid();
    EXCEPTION WHEN OTHERS THEN
        v_user_id := NULL;
    END;

    IF (TG_OP = 'DELETE') THEN
        v_ban_ghi_id := OLD.id::text;
        v_du_lieu_cu := to_jsonb(OLD);
    ELSIF (TG_OP = 'UPDATE') THEN
        v_ban_ghi_id := NEW.id::text;
        v_du_lieu_cu := to_jsonb(OLD);
        v_du_lieu_moi := to_jsonb(NEW);
    ELSIF (TG_OP = 'INSERT') THEN
        v_ban_ghi_id := NEW.id::text;
        v_du_lieu_moi := to_jsonb(NEW);
    END IF;

    INSERT INTO nhat_ky_thay_doi (
        bang,
        ban_ghi_id,
        hanh_dong,
        du_lieu_cu,
        du_lieu_moi,
        nguoi_thuc_hien
    ) VALUES (
        TG_TABLE_NAME,
        v_ban_ghi_id,
        TG_OP,
        v_du_lieu_cu,
        v_du_lieu_moi,
        v_user_id
    );

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- DOWN
-- DROP TRIGGER IF EXISTS trg_audit_nhan_vien ON nhan_vien;
-- DROP TRIGGER IF EXISTS trg_audit_nhom_dich_vu ON nhom_dich_vu;
-- DROP TRIGGER IF EXISTS trg_audit_dich_vu ON dich_vu;
-- DROP TRIGGER IF EXISTS trg_audit_bill ON bill;
-- DROP TRIGGER IF EXISTS trg_audit_bill_nhom ON bill_nhom;
-- DROP TRIGGER IF EXISTS trg_audit_bill_dong ON bill_dong;
-- DROP TRIGGER IF EXISTS trg_audit_thanh_toan ON thanh_toan;
-- DROP TRIGGER IF EXISTS trg_audit_ca_lam_viec ON ca_lam_viec;
-- DROP TRIGGER IF EXISTS trg_audit_phieu_thu_chi ON phieu_thu_chi;
-- DROP FUNCTION IF EXISTS fn_ghi_nhat_ky_thay_doi();
-- DROP TABLE IF EXISTS nhat_ky_thay_doi;
-- DROP TABLE IF EXISTS he_thong_log;
