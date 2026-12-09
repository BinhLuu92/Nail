-- DOWN Migration: 00010_p2_missing_features
DROP TABLE IF EXISTS giao_dich_ngan_hang;
DROP TABLE IF EXISTS phien_doi_chieu;
ALTER TABLE bill DROP COLUMN IF EXISTS image_note;
ALTER TABLE bill DROP COLUMN IF EXISTS images;
ALTER TABLE khach_hang DROP COLUMN IF EXISTS ngay_tao;
ALTER TABLE khach_hang DROP COLUMN IF EXISTS so_lan_ghe;
