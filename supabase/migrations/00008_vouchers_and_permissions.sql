-- Migration 00008: Vouchers and Permissions
-- Specifications: THS-001 & THS-010

-- UP
CREATE TABLE IF NOT EXISTS permissions (
  vai_tro TEXT PRIMARY KEY,
  xem_bao_cao_tong INTEGER NOT NULL DEFAULT 0,
  xem_doanh_so_ca_nhan INTEGER NOT NULL DEFAULT 1,
  tao_su_bill INTEGER NOT NULL DEFAULT 0,
  dien_thong_tin_hoan_tien INTEGER NOT NULL DEFAULT 0,
  xoa_bill INTEGER NOT NULL DEFAULT 0,
  xem_log_he_thong INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vouchers (
  ma TEXT PRIMARY KEY,
  gia_tri INTEGER NOT NULL,
  ngay_phat_hanh TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_su_dung TIMESTAMPTZ,
  bill_id UUID
);

-- Enable RLS
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE vouchers ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY policy_chu_tiem_all_permissions ON permissions FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_all_read_permissions ON permissions FOR SELECT USING (true);

CREATE POLICY policy_chu_tiem_all_vouchers ON vouchers FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_vouchers ON vouchers FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_read_vouchers ON vouchers FOR SELECT USING (current_user_role() = 'ky_thuat_vien');

-- DOWN
-- DROP TABLE IF EXISTS vouchers;
-- DROP TABLE IF EXISTS permissions;
