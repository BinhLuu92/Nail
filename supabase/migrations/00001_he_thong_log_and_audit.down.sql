-- DOWN Migration: 00001_he_thong_log_and_audit
DROP TRIGGER IF EXISTS trg_audit_nguoi_dung ON nguoi_dung;
DROP FUNCTION IF EXISTS fn_audit_log();
DROP TABLE IF EXISTS nhat_ky_thay_doi;
DROP TABLE IF EXISTS he_thong_log;
