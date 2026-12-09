-- UP: Create bill_hinh_anh table for product image tracking
CREATE TABLE IF NOT EXISTS bill_hinh_anh (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES bill(id) ON DELETE CASCADE,
  nhan_vien_id UUID REFERENCES nhan_vien(id),
  storage_path TEXT NOT NULL,
  thu_tu INT NOT NULL DEFAULT 0,
  ghi_chu TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bill_hinh_anh_bill ON bill_hinh_anh(bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_hinh_anh_nv ON bill_hinh_anh(nhan_vien_id);

-- RLS
ALTER TABLE bill_hinh_anh ENABLE ROW LEVEL SECURITY;

-- chu_tiem + le_tan: xem tất cả
CREATE POLICY "owner_receptionist_full_access" ON bill_hinh_anh
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM nguoi_dung
      WHERE nguoi_dung.id = auth.uid()
      AND nguoi_dung.vai_tro IN ('chu_tiem', 'le_tan')
    )
  );

-- KTV: chỉ xem ảnh bill có mình tham gia
CREATE POLICY "ktv_own_bills" ON bill_hinh_anh
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM bill_nhom
      WHERE bill_nhom.bill_id = bill_hinh_anh.bill_id
      AND bill_nhom.nhan_vien_id = auth.uid()
    )
  );

-- KTV: chỉ insert ảnh cho bill có mình
CREATE POLICY "ktv_insert_own" ON bill_hinh_anh
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM bill_nhom
      WHERE bill_nhom.bill_id = bill_hinh_anh.bill_id
      AND bill_nhom.nhan_vien_id = auth.uid()
    )
  );
