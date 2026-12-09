import { z } from 'zod'

export const permissionSchema = z.object({
  vai_tro: z.enum(['chu_tiem', 'le_tan', 'ky_thuat_vien']),
  xem_bao_cao_tong: z.number().int().min(0).max(1),
  xem_doanh_so_ca_nhan: z.number().int().min(0).max(1),
  tao_su_bill: z.number().int().min(0).max(1),
  dien_thong_tin_hoan_tien: z.number().int().min(0).max(1),
  xoa_bill: z.number().int().min(0).max(1),
  xem_log_he_thong: z.number().int().min(0).max(1),
})

export const voucherSchema = z.object({
  ma: z.string().min(1).max(50),
  gia_tri: z.number().int().positive(),
  loai_giam_gia: z.enum(['phan_tram', 'vnd']).default('vnd'),
  ngay_phat_hanh: z.string().optional(),
  ngay_het_han: z.string().nullable().optional(),
  don_toi_thieu: z.number().int().min(0).optional().default(0),
  so_lan_toi_da: z.number().int().min(1).optional().default(1),
  so_lan_da_dung: z.number().int().min(0).optional().default(0),
  mo_ta: z.string().max(500).nullable().optional(),
  ngay_su_dung: z.string().nullable().optional(),
  bill_id: z.string().nullable().optional(),
}).refine(
  (data) => data.loai_giam_gia !== 'phan_tram' || (data.gia_tri >= 1 && data.gia_tri <= 100),
  { message: 'Phần trăm phải từ 1-100' }
)

export const thanhToanItemSchema = z.object({
  id: z.string().optional(),
  phuong_thuc: z.enum(['tien_mat', 'chuyen_khoan', 'the', 'tru_so_du_the', 'ghi_no']),
  so_tien: z.number().int().positive(),
  tham_chieu: z.string().max(200).nullable().optional(),
})

export const accountSchema = z.object({
  id: z.string(),
  ten_dang_nhap: z.string().min(1),
  mat_khau: z.string().min(1),
  ho_ten: z.string().min(1),
  vai_tro: z.enum(['chu_tiem', 'le_tan', 'ky_thuat_vien']),
  nhan_vien_id: z.string().nullable().optional(),
  is_active: z.number().int().min(0).max(1),
})

export const lineItemSchema = z.object({
  id: z.string(),
  dich_vu_id: z.string().nullable().optional(),
  ten_dich_vu: z.string(),
  nv_ghi_de_id: z.string().nullable().optional(),
  so_luong: z.number().int().positive(),
  gia_niem_yet: z.number().int().nonnegative(),
  gia_thuc_thu: z.number().int().nonnegative(),
  ty_le_hh_dich_vu: z.number().nullable().optional(),
})

export const serviceGroupSchema = z.object({
  id: z.string(),
  nhan_vien_id: z.string(),
  nhom_dich_vu_id: z.string(),
  ten_nhom: z.string(),
  tong_phu: z.number().int().nonnegative(),
  giam_gia_phan_bo: z.number().int().nonnegative().optional(),
  hoa_hong: z.number().int().nonnegative().optional(),
  ty_le_hh_snapshot: z.number().optional(),
  tip: z.number().int().nonnegative().optional(),
  tip_phuong_thuc: z.enum(['tien_mat', 'chuyen_khoan']).optional(),
  line_items: z.array(lineItemSchema),
}
)

export const billSchema = z.object({
  id: z.string(),
  customer_name: z.string(),
  customer_phone: z.string(),
  customer_deposit: z.number().int().nonnegative(),
  customer_vip_balance: z.number().int().nonnegative(),
  groups: z.array(serviceGroupSchema),
  discount_amount: z.number().int().nonnegative(),
  discount_type: z.enum(['percent', 'amount', 'VND', 'PERCENT']),
  use_deposit: z.boolean(),
  status: z.enum(['dang_phuc_vu', 'cho_thanh_toan', 'da_thanh_toan', 'da_huy', 'da_hoan_tien']),
  created_at: z.string(),
  updated_at: z.string(),
  last_service_added_at: z.string().nullable().optional(),
  estimated_end_time: z.string().nullable().optional(),
  created_by: z.string(),
  note: z.string().nullable().optional(),
  refund_amount: z.number().int().nonnegative().nullable().optional(),
  refund_reason: z.string().nullable().optional(),
  refunded_at: z.string().nullable().optional(),
  is_deleted: z.boolean(),
  deleted_reason: z.string().nullable().optional(),
  voucher_code: z.string().nullable().optional(),
  discount_voucher: z.number().int().nonnegative().nullable().optional(),
  bill_dieu_chinh_cho_id: z.string().nullable().optional(),
  payments: z.array(thanhToanItemSchema).optional(),
})

export const kiemKeDongSchema = z.object({
  vat_tu_id: z.string(),
  ten_vat_tu: z.string(),
  ton_ly_thuyet: z.number().int(),
  ton_thuc_te: z.number().int().nonnegative(),
  chenh_lech: z.number().int(),
  ly_do: z.string().optional()
})

export const kiemKeSchema = z.object({
  id: z.string().optional(),
  ngay_kiem_ke: z.string().optional(),
  nhan_vien_id: z.string(),
  nhan_vien_ten: z.string(),
  dong: z.array(kiemKeDongSchema),
  trang_thai: z.enum(['dang_kiem', 'da_xac_nhan'])
})

export const lichCaSchema = z.object({
  id: z.string().optional(),
  nhan_vien_id: z.string(),
  ngay: z.string(),
  ca: z.enum(['sang', 'chieu', 'ca_dai', 'nghi']),
  gio_bat_dau: z.string(),
  gio_ket_thuc: z.string(),
  ghi_chu: z.string().nullable().optional()
})

export const donNghiPhepSchema = z.object({
  id: z.string().optional(),
  nhan_vien_id: z.string(),
  nhan_vien_ten: z.string(),
  loai: z.enum(['nghi_phep', 'doi_ca']),
  ngay_ap_dung: z.string(),
  ly_do: z.string().min(1),
  doi_voi_nv_id: z.string().nullable().optional(),
  doi_voi_nv_ten: z.string().nullable().optional(),
  trang_thai: z.enum(['cho_duyet', 'da_duyet', 'tu_choi']).optional(),
  nguoi_duyet_id: z.string().nullable().optional(),
  nguoi_duyet_ten: z.string().nullable().optional(),
  ly_do_tu_choi: z.string().nullable().optional()
})

export const serviceCatalogSchema = z.object({
  id: z.string().optional(),
  nhom_dich_vu_id: z.string().nullable().optional().default('nhom-khac'),
  ten_dich_vu: z.string().min(1),
  gia_niem_yet: z.number().nonnegative(),
  ty_le_hh: z.number().nullable().optional(),
  thoi_luong_phut: z.number().optional(),
  da_xoa: z.boolean().optional(),
  tags: z.union([z.array(z.string()), z.string()]).nullable().optional(),
})

export const staffSchema = z.object({
  id: z.string().optional(),
  ho_ten: z.string().min(1),
  ten_hien_thi: z.string().nullable().optional(),
  sdt: z.string().nullable().optional(),
  bac_tho: z.string().nullable().optional(),
  cap_bac_id: z.string().nullable().optional(),
  luong_theo_gio: z.number().int().nonnegative().optional(),
  ty_le_hh_mac_dinh: z.number().nonnegative().optional(),
  luong_cung: z.number().int().nonnegative().optional(),
  ngay_vao_lam: z.string().nullable().optional(),
  dang_lam_viec: z.boolean().optional(),
  da_xoa: z.boolean().optional(),
})

export const skillMatrixSchema = z.object({
  id: z.string().optional(),
  nhan_vien_id: z.string(),
  nhom_dich_vu_id: z.string(),
  cap_do: z.union([z.string(), z.number()]).optional(),
  ty_le_hh_rieng: z.number().nullable().optional()
})

export const customerSchema = z.object({
  id: z.string().optional(),
  ho_ten: z.string().min(1),
  sdt: z.string(),
  sinh_nhat: z.string().nullable().optional(),
  ghi_chu: z.string().nullable().optional(),
  nguon_biet_den: z.string().nullable().optional(),
  tong_chi_tieu: z.number().int().nonnegative().optional(),
  so_du_the: z.number().int().nonnegative().optional(),
  hang: z.string().optional(),
  lan_den_cuoi: z.string().optional(),
  so_lan_ghe: z.number().int().nonnegative().optional(),
  ngay_tao: z.string().optional()
})

export const costSchema = z.object({
  id: z.string().optional(),
  ten: z.string().min(1),
  so_tien: z.number().int().nonnegative(),
  ky_phan_bo: z.enum(['thang', 'quy']).optional(),
  thang: z.number().int().min(1).max(12),
  nam: z.number().int().min(2020),
  ghi_chu: z.string().nullable().optional()
})

// Mã nhân viên / khách trong SQLite có dạng 'nv-1', 'kh-...' (không phải UUID)
export const lichHenSchema = z
  .object({
    khach_hang_id: z.string().min(1).nullable().optional(),
    ten_khach: z.string().max(200).nullable().optional(),
    sdt_khach: z.string().max(20).nullable().optional(),
    nhan_vien_id: z.string().min(1),
    ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    gio_bat_dau: z.string().regex(/^\d{2}:\d{2}$/),
    gio_ket_thuc: z.string().regex(/^\d{2}:\d{2}$/),
    dich_vu: z.string().nullable().optional(),
    ghi_chu: z.string().nullable().optional(),
    dat_coc_id: z.string().min(1).nullable().optional(),
  })
  .refine((d) => d.gio_ket_thuc > d.gio_bat_dau, { message: 'Giờ kết thúc phải sau giờ bắt đầu' })

export const billImageUploadSchema = z.object({
  bill_id: z.string().min(1),
  nhan_vien_id: z.string().nullable().optional(),
  ghi_chu: z.string().max(500).nullable().optional(),
  thu_tu: z.number().int().min(0).optional().default(0),
})

export const billImageDeleteSchema = z.object({
  image_id: z.string().min(1),
})

export const thongKeAnhQuerySchema = z.object({
  ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Mã ngày phải có dạng YYYY-MM-DD'),
  nhan_vien_id: z.string().optional(),
})

// --- Các phân hệ lưu SQLite qua /api/collections/[name] ---

export const caLamViecSchema = z.object({
  id: z.string().min(1),
  ngay: z.string(),
  ten_ca: z.string().min(1),
  nhan_vien_mo_ca: z.string(),
  nhan_vien_dong_ca: z.string().nullable().optional(),
  ton_dau: z.number(),
  ton_cuoi: z.number().nullable().optional(),
  trang_thai: z.string(),
  mo_ca_luc: z.string(),
  dong_ca_luc: z.string().nullable().optional(),
  ly_do_chenh_lech: z.string().nullable().optional(),
})

export const phieuThuChiSchema = z.object({
  id: z.string().min(1),
  ca_id: z.string().nullable().optional(),
  loai: z.enum(['thu', 'chi']),
  so_tien: z.number().nonnegative(),
  ly_do: z.string().min(1),
  nguoi_tao: z.string().nullable().optional(),
  created_at: z.string(),
})

export const doiChieuResultSchema = z.object({
  id: z.string(),
  giao_dich_id: z.string(),
  bill_id: z.string().nullable().optional(),
  so_tien_ngan_hang: z.number(),
  so_tien_bill: z.number().nullable().optional(),
  trang_thai: z.string(),
  khop_tu_dong: z.boolean().optional(),
  ghi_chu: z.string().nullable().optional(),
  created_at: z.string().optional(),
})

export const phienDoiChieuSchema = z.object({
  id: z.string().min(1),
  ten_file: z.string(),
  ngay_import: z.string(),
  tong_giao_dich: z.number().nonnegative(),
  da_khop: z.number().nonnegative(),
  cho_xu_ly: z.number().nonnegative(),
  bo_qua: z.number().nonnegative(),
  chi_tiet: z.array(doiChieuResultSchema),
})

export const chamCongSchema = z.object({
  id: z.string().min(1),
  nhan_vien_id: z.string().min(1),
  nhan_vien_ten: z.string().nullable().optional(),
  ngay: z.string(),
  ca: z.enum(['sang', 'chieu', 'ca_dai', 'nghi']).nullable().optional(),
  check_in: z.string().nullable().optional(),
  check_out: z.string().nullable().optional(),
  anh_check_in: z.string().nullable().optional(),
  anh_check_out: z.string().nullable().optional(),
  so_gio_cong: z.number().optional().default(0),
  trang_thai: z.string(),
  di_muon: z.boolean().optional(),
  ghi_chu: z.string().nullable().optional(),
})

export const capBacSchema = z.object({
  id: z.string().min(1),
  ma_cap_bac: z.string().min(1),
  ten_cap_bac: z.string().min(1),
  luong_theo_gio: z.number().nonnegative().default(0),
  ty_le_hoa_hong: z.number().min(0).max(1).default(0.1),
  mo_ta: z.string().nullable().optional(),
  thu_tu: z.number().int().optional().default(0),
  is_active: z.union([z.boolean(), z.number()]).optional().default(1),
})

export const quyTacKpiSchema = z.object({
  id: z.string().min(1),
  ten_quy_tac: z.string().min(1),
  loai_tieu_chi: z.string().min(1),
  gia_tri_dieu_kien: z.number().nonnegative().default(0),
  tien_thuong: z.number().nonnegative().default(0),
  ap_dung_cap_bac_id: z.string().nullable().optional(),
  mo_ta: z.string().nullable().optional(),
  thu_tu: z.number().int().optional().default(0),
  is_active: z.union([z.boolean(), z.number()]).optional().default(1),
})

export const baoCaoVeSinhSchema = z.object({
  id: z.string().min(1),
  ngay: z.string(),
  nhan_vien_id: z.string().nullable().optional(),
  nhan_vien_ten: z.string().nullable().optional(),
  items: z.array(z.object({ ten: z.string(), da_lam: z.boolean() })),
  ghi_chu: z.string().nullable().optional(),
  created_at: z.string(),
})

export const nhatKyHoatDongSchema = z.object({
  id: z.string().min(1),
  action: z.string().min(1),
  mo_ta: z.string(),
  nguoi_thuc_hien: z.string(),
  vai_tro: z.string(),
  doi_tuong_id: z.string().nullable().optional(),
  created_at: z.string(),
})

export const thongBaoSchema = z.object({
  id: z.string().min(1),
  nhan_vien_id: z.string().nullable().optional(),
  type: z.string(),
  bill_id: z.string().nullable().optional(),
  customer_name: z.string().nullable().optional(),
  message: z.string(),
  created_at: z.string(),
  is_read: z.boolean().optional().default(false),
})

export const baoCaoDonHangQuerySchema = z.object({
  tu_ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Từ ngày phải có dạng YYYY-MM-DD').optional(),
  den_ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Đến ngày phải có dạng YYYY-MM-DD').optional(),
  nhan_vien_id: z.string().optional(),
  trang_thai: z.string().optional(),
  search: z.string().optional(),
  page: z.preprocess((val) => (val ? Number(val) : 1), z.number().int().min(1).default(1)),
  per_page: z.preprocess((val) => (val ? Number(val) : 20), z.number().int().min(1).max(100).default(20)),
})




