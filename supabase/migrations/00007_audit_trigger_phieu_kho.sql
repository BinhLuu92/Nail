-- Migration 00007: Audit Triggers for Inventory
-- Specifications: THS-004 & THS-091

-- UP
CREATE TRIGGER trg_audit_phieu_kho
    AFTER INSERT OR UPDATE OR DELETE ON phieu_kho
    FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

CREATE TRIGGER trg_audit_phieu_kho_dong
    AFTER INSERT OR UPDATE OR DELETE ON phieu_kho_dong
    FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

-- DOWN
-- DROP TRIGGER IF EXISTS trg_audit_phieu_kho ON phieu_kho;
-- DROP TRIGGER IF EXISTS trg_audit_phieu_kho_dong ON phieu_kho_dong;
