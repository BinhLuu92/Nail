-- Migration 00011: chi_phi (fixed costs)
CREATE TABLE IF NOT EXISTS chi_phi (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ten TEXT NOT NULL,
    so_tien INTEGER NOT NULL DEFAULT 0,
    ky_phan_bo TEXT NOT NULL DEFAULT 'thang',
    thang INTEGER NOT NULL,
    nam INTEGER NOT NULL,
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE chi_phi ENABLE ROW LEVEL SECURITY;
CREATE POLICY policy_chu_tiem_all_chi_phi ON chi_phi FOR ALL
    USING (current_user_role() = 'chu_tiem');
