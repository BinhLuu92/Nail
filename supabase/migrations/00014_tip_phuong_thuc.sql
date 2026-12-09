-- Migration 00014: tip_phuong_thuc in bill_nhom
ALTER TABLE bill_nhom ADD COLUMN IF NOT EXISTS tip_phuong_thuc TEXT DEFAULT 'tien_mat';
