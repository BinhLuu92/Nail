-- Migration 00006: Inventory and Attendance (EPIC 9 & EPIC 10)
-- Specifications: THS-090, THS-091, THS-101

CREATE TABLE IF NOT EXISTS vat_tu (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ten TEXT NOT NULL,
    don_vi_tinh TEXT NOT NULL DEFAULT 'chai',
    ton_toi_thieu INTEGER NOT NULL DEFAULT 5,
    gia_nhap_gan_nhat INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS phieu_kho (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loai TEXT NOT NULL, -- 'nhap', 'xuat', 'dieu_chinh'
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id) ON DELETE RESTRICT, -- Mandatory staff ID
    thoi_gian TIMESTAMPTZ NOT NULL DEFAULT now(),
    ghi_chu TEXT
);

CREATE TABLE IF NOT EXISTS phieu_kho_dong (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phieu_kho_id UUID NOT NULL REFERENCES phieu_kho(id) ON DELETE CASCADE,
    vat_tu_id UUID NOT NULL REFERENCES vat_tu(id) ON DELETE RESTRICT,
    so_luong INTEGER NOT NULL DEFAULT 1,
    don_gia INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cham_cong (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id) ON DELETE CASCADE,
    ngay DATE NOT NULL DEFAULT CURRENT_DATE,
    gio_check_in TIMESTAMPTZ,
    gio_check_out TIMESTAMPTZ,
    trang_thai TEXT NOT NULL DEFAULT 'dung_gio', -- 'dung_gio', 'di_muon', 've_som'
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE vat_tu ENABLE ROW LEVEL SECURITY;
ALTER TABLE phieu_kho ENABLE ROW LEVEL SECURITY;
ALTER TABLE phieu_kho_dong ENABLE ROW LEVEL SECURITY;
ALTER TABLE cham_cong ENABLE ROW LEVEL SECURITY;

-- Policies for vat_tu
CREATE POLICY policy_chu_tiem_all_vat_tu ON vat_tu FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_vat_tu ON vat_tu FOR ALL USING (current_user_role() = 'le_tan');

-- Policies for phieu_kho
CREATE POLICY policy_chu_tiem_all_phieu_kho ON phieu_kho FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_phieu_kho ON phieu_kho FOR ALL USING (current_user_role() = 'le_tan');

-- Policies for phieu_kho_dong
CREATE POLICY policy_chu_tiem_all_phieu_kho_dong ON phieu_kho_dong FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_phieu_kho_dong ON phieu_kho_dong FOR ALL USING (current_user_role() = 'le_tan');

-- Policies for cham_cong
CREATE POLICY policy_chu_tiem_all_cham_cong ON cham_cong FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_cham_cong ON cham_cong FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_all_own_cham_cong ON cham_cong FOR ALL USING (
    current_user_role() = 'ky_thuat_vien' AND
    nhan_vien_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
);

-- DOWN
-- DROP TABLE IF EXISTS cham_cong;
-- DROP TABLE IF EXISTS phieu_kho_dong;
-- DROP TABLE IF EXISTS phieu_kho;
-- DROP TABLE IF EXISTS vat_tu;
