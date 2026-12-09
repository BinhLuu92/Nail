-- Migration 00003: Customers and VIP Cards (EPIC 2 & EPIC 4)
-- Specifications: THS-020, THS-021, THS-041, THS-042

-- Hạng khách hàng table (THS-070)
CREATE TABLE IF NOT EXISTS hang_khach_hang (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ten TEXT NOT NULL,
    nguong_doanh_so INTEGER NOT NULL DEFAULT 0, -- VND
    loai_uu_dai TEXT NOT NULL DEFAULT 'phan_tram', -- 'phan_tram', 'so_tien'
    gia_tri_uu_dai NUMERIC(10,2) NOT NULL DEFAULT 0,
    ai_chiu_uu_dai TEXT NOT NULL DEFAULT 'tiem', -- 'tiem', 'nhan_vien'
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Khách hàng table (THS-020)
CREATE TABLE IF NOT EXISTS khach_hang (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ho_ten TEXT NOT NULL,
    sdt TEXT UNIQUE NOT NULL, -- Standardized VN phone format
    sinh_nhat DATE,
    ghi_chu TEXT, -- e.g. "Thường book KTV Lan, nối mi Katun"
    nguon_biet_den TEXT,
    hang_khach_hang_id UUID REFERENCES hang_khach_hang(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_khach_hang_sdt ON khach_hang(sdt);
CREATE INDEX IF NOT EXISTS idx_khach_hang_ho_ten ON khach_hang(ho_ten);

-- Thẻ liệu trình / VIP Card table (THS-042 - Công nợ)
CREATE TABLE IF NOT EXISTS the_lieu_trinh (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    khach_hang_id UUID NOT NULL REFERENCES khach_hang(id) ON DELETE CASCADE,
    so_du INTEGER NOT NULL DEFAULT 0, -- Balance in VND integer
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_so_du_non_negative CHECK (so_du >= 0) -- Block negative balance
);

-- Thẻ giao dịch sổ phụ (THS-042)
CREATE TABLE IF NOT EXISTS giao_dich_the (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    the_lieu_trinh_id UUID NOT NULL REFERENCES the_lieu_trinh(id) ON DELETE CASCADE,
    loai_giao_dich TEXT NOT NULL, -- 'nap_tien', 'tru_thanh_toan'
    so_tien INTEGER NOT NULL, -- VND
    so_du_sau_gd INTEGER NOT NULL,
    bill_id UUID,
    thoi_gian TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Audit triggers
CREATE TRIGGER trg_audit_khach_hang
    AFTER INSERT OR UPDATE OR DELETE ON khach_hang
    FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

CREATE TRIGGER trg_audit_the_lieu_trinh
    AFTER INSERT OR UPDATE OR DELETE ON the_lieu_trinh
    FOR EACH ROW EXECUTE FUNCTION fn_ghi_nhat_ky_thay_doi();

-- RLS
ALTER TABLE hang_khach_hang ENABLE ROW LEVEL SECURITY;
ALTER TABLE khach_hang ENABLE ROW LEVEL SECURITY;
ALTER TABLE the_lieu_trinh ENABLE ROW LEVEL SECURITY;
ALTER TABLE giao_dich_the ENABLE ROW LEVEL SECURITY;

-- Policies for hang_khach_hang
CREATE POLICY policy_chu_tiem_all_hang_khach_hang ON hang_khach_hang FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_read_hang_khach_hang ON hang_khach_hang FOR SELECT USING (current_user_role() = 'le_tan');
CREATE POLICY policy_ktv_read_hang_khach_hang ON hang_khach_hang FOR SELECT USING (current_user_role() = 'ky_thuat_vien');

-- Policies for khach_hang
CREATE POLICY policy_chu_tiem_all_khach_hang ON khach_hang FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_khach_hang ON khach_hang FOR ALL USING (current_user_role() = 'le_tan');

-- Policies for the_lieu_trinh
CREATE POLICY policy_chu_tiem_all_the_lieu_trinh ON the_lieu_trinh FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_the_lieu_trinh ON the_lieu_trinh FOR ALL USING (current_user_role() = 'le_tan');

-- Policies for giao_dich_the
CREATE POLICY policy_chu_tiem_all_giao_dich_the ON giao_dich_the FOR ALL USING (current_user_role() = 'chu_tiem');
CREATE POLICY policy_le_tan_all_giao_dich_the ON giao_dich_the FOR ALL USING (current_user_role() = 'le_tan');

-- DOWN
-- DROP TRIGGER IF EXISTS trg_audit_khach_hang ON khach_hang;
-- DROP TRIGGER IF EXISTS trg_audit_the_lieu_trinh ON the_lieu_trinh;
-- DROP TABLE IF EXISTS giao_dich_the;
-- DROP TABLE IF EXISTS the_lieu_trinh;
-- DROP TABLE IF EXISTS khach_hang;
-- DROP TABLE IF EXISTS hang_khach_hang;
