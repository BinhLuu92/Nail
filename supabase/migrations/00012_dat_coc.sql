-- Migration 00012: dat_coc (deposits)
CREATE TABLE IF NOT EXISTS dat_coc (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    khach_hang_id UUID NOT NULL REFERENCES khach_hang(id),
    so_tien INTEGER NOT NULL,
    trang_thai TEXT NOT NULL DEFAULT 'chua_dung', -- 'chua_dung', 'da_dung', 'da_hoan'
    bill_id UUID REFERENCES bill(id),
    ca_lam_viec_id UUID REFERENCES ca_lam_viec(id),
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE dat_coc ENABLE ROW LEVEL SECURITY;
CREATE POLICY policy_dat_coc_all ON dat_coc FOR ALL USING (true);
