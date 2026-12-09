-- DOWN Migration: 00002_danh_muc_and_nhan_vien
DROP TABLE IF EXISTS nv_dich_vu;
DROP TABLE IF EXISTS dich_vu;
DROP TABLE IF EXISTS nhom_dich_vu;
DROP TABLE IF EXISTS nhan_vien;
DROP TABLE IF EXISTS nguoi_dung;
DROP FUNCTION IF EXISTS current_user_role();
