-- Migration 00009: P1 Missing Features (THS-093, THS-100, THS-102, THS-004)

-- 1. Tables for THS-093 (Kiểm kê định kỳ kho)
CREATE TABLE IF NOT EXISTS phieu_kiem_ke (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ngay_kiem_ke TIMESTAMPTZ NOT NULL DEFAULT now(),
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id) ON DELETE RESTRICT,
    trang_thai TEXT NOT NULL DEFAULT 'da_xac_nhan', -- 'dang_kiem', 'da_xac_nhan'
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS phieu_kiem_ke_dong (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phieu_kiem_ke_id UUID NOT NULL REFERENCES phieu_kiem_ke(id) ON DELETE CASCADE,
    vat_tu_id UUID NOT NULL REFERENCES vat_tu(id) ON DELETE RESTRICT,
    ton_ly_thuyet INTEGER NOT NULL DEFAULT 0,
    ton_thuc_te INTEGER NOT NULL DEFAULT 0,
    chenh_lech INTEGER NOT NULL DEFAULT 0,
    ly_do TEXT
);

-- 2. Table for THS-100 (Lịch ca làm việc theo tuần)
CREATE TABLE IF NOT EXISTS lich_ca (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id) ON DELETE CASCADE,
    ngay DATE NOT NULL,
    ca TEXT NOT NULL DEFAULT 'sang', -- 'sang', 'chieu', 'ca_dai', 'nghi'
    gio_bat_dau TEXT NOT NULL DEFAULT '08:30',
    gio_ket_thuc TEXT NOT NULL DEFAULT '17:30',
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(nhan_vien_id, ngay)
);

-- 3. Table for THS-102 (Đổi ca, báo nghỉ, đơn nghỉ phép)
CREATE TABLE IF NOT EXISTS don_nghi_phep (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id) ON DELETE CASCADE,
    loai TEXT NOT NULL, -- 'nghi_phep', 'doi_ca'
    ngay_ap_dung DATE NOT NULL,
    ly_do TEXT NOT NULL,
    doi_voi_nv_id UUID REFERENCES nhan_vien(id) ON DELETE SET NULL,
    trang_thai TEXT NOT NULL DEFAULT 'cho_duyet', -- 'cho_duyet', 'da_duyet', 'tu_choi'
    nguoi_duyet_id UUID REFERENCES nhan_vien(id) ON DELETE SET NULL,
    ly_do_tu_choi TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Enable RLS
ALTER TABLE phieu_kiem_ke ENABLE ROW LEVEL SECURITY;
ALTER TABLE phieu_kiem_ke_dong ENABLE ROW LEVEL SECURITY;
ALTER TABLE lich_ca ENABLE ROW LEVEL SECURITY;
ALTER TABLE don_nghi_phep ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
-- phieu_kiem_ke
CREATE POLICY policy_chu_tiem_all_phieu_kiem_ke ON phieu_kiem_ke FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_phieu_kiem_ke ON phieu_kiem_ke FOR ALL USING (current_user_role() = 'le_tan');

-- phieu_kiem_ke_dong
CREATE POLICY policy_chu_tiem_all_phieu_kiem_ke_dong ON phieu_kiem_ke_dong FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_phieu_kiem_ke_dong ON phieu_kiem_ke_dong FOR ALL USING (current_user_role() = 'le_tan');

-- lich_ca
CREATE POLICY policy_chu_tiem_all_lich_ca ON lich_ca FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_lich_ca ON lich_ca FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_select_own_lich_ca ON lich_ca FOR SELECT USING (
    current_user_role() = 'ky_thuat_vien' AND
    nhan_vien_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
);

-- don_nghi_phep
CREATE POLICY policy_chu_tiem_all_don_nghi_phep ON don_nghi_phep FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_don_nghi_phep ON don_nghi_phep FOR ALL USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_own_don_nghi_phep ON don_nghi_phep FOR ALL USING (
    current_user_role() = 'ky_thuat_vien' AND
    nhan_vien_id = (SELECT nhan_vien_id FROM nguoi_dung WHERE id = auth.uid())
);

-- DOWN
-- DROP TABLE IF EXISTS don_nghi_phep;
-- DROP TABLE IF EXISTS lich_ca;
-- DROP TABLE IF EXISTS phieu_kiem_ke_dong;
-- DROP TABLE IF EXISTS phieu_kiem_ke;
