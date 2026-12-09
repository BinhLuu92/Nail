-- Migration 00013: lich_hen (appointments)
CREATE TABLE IF NOT EXISTS lich_hen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    khach_hang_id UUID REFERENCES khach_hang(id),
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id),
    ngay DATE NOT NULL,
    gio_bat_dau TIME NOT NULL,
    gio_ket_thuc TIME NOT NULL,
    dich_vu TEXT,
    ghi_chu TEXT,
    trang_thai TEXT NOT NULL DEFAULT 'cho_xac_nhan', -- 'cho_xac_nhan', 'da_xac_nhan', 'dang_phuc_vu', 'da_hoan_than', 'da_huy'
    dat_coc_id UUID REFERENCES dat_coc(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE lich_hen ENABLE ROW LEVEL SECURITY;
CREATE POLICY policy_lich_hen_all ON lich_hen FOR ALL USING (true);
