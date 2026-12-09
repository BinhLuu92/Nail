export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type VaiTroEnum = 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'

export type TrangThaiBillEnum =
  | 'dang_phuc_vu'
  | 'cho_thanh_toan'
  | 'da_thanh_toan'
  | 'da_huy'
  | 'da_hoan_tien'

export type PhuongThucThanhToanEnum =
  | 'tien_mat'
  | 'chuyen_khoan'
  | 'the'
  | 'tru_so_du_the'
  | 'ghi_no'

export interface Database {
  public: {
    Tables: {
      nguoi_dung: {

        Row: {
          id: string
          email: string | null
          sdt: string | null
          nhan_vien_id: string | null
          vai_tro: VaiTroEnum
          created_at: string
        }
        Insert: {
          id: string
          email?: string | null
          sdt?: string | null
          nhan_vien_id?: string | null
          vai_tro: VaiTroEnum
          created_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          sdt?: string | null
          nhan_vien_id?: string | null
          vai_tro?: VaiTroEnum
          created_at?: string
        }
      }
      nhan_vien: {
        Row: {
          id: string
          ho_ten: string
          sdt: string | null
          bac_tho: string | null
          ty_le_hh_mac_dinh: number
          luong_cung: number
          ngay_vao_lam: string | null
          dang_lam_viec: boolean
          created_at: string
        }
        Insert: {
          id?: string
          ho_ten: string
          sdt?: string | null
          bac_tho?: string | null
          ty_le_hh_mac_dinh?: number
          luong_cung?: number
          ngay_vao_lam?: string | null
          dang_lam_viec?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          ho_ten?: string
          sdt?: string | null
          bac_tho?: string | null
          ty_le_hh_mac_dinh?: number
          luong_cung?: number
          ngay_vao_lam?: string | null
          dang_lam_viec?: boolean
          created_at?: string
        }
      }
      nhom_dich_vu: {
        Row: {
          id: string
          ten_nhom: string
          thu_tu: number
          da_xoa: boolean
          created_at: string
        }
        Insert: {
          id?: string
          ten_nhom: string
          thu_tu?: number
          da_xoa?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          ten_nhom?: string
          thu_tu?: number
          da_xoa?: boolean
          created_at?: string
        }
      }
      dich_vu: {
        Row: {
          id: string
          nhom_dich_vu_id: string
          ten_dich_vu: string
          gia_niem_yet: number
          ty_le_hh: number | null
          thoi_luong_phut: number
          da_xoa: boolean
          tags?: string | null
          created_at: string
        }
        Insert: {
          id?: string
          nhom_dich_vu_id: string
          ten_dich_vu: string
          gia_niem_yet: number
          ty_le_hh?: number | null
          thoi_luong_phut?: number
          da_xoa?: boolean
          tags?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          nhom_dich_vu_id?: string
          ten_dich_vu?: string
          gia_niem_yet?: number
          ty_le_hh?: number | null
          thoi_luong_phut?: number
          da_xoa?: boolean
          tags?: string | null
          created_at?: string
        }
      }
      nv_dich_vu: {
        Row: {
          id: string
          nhan_vien_id: string
          nhom_dich_vu_id: string
          ty_le_hh_rieng: number | null
          created_at: string
        }
        Insert: {
          id?: string
          nhan_vien_id: string
          nhom_dich_vu_id: string
          ty_le_hh_rieng?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          nhan_vien_id?: string
          nhom_dich_vu_id?: string
          ty_le_hh_rieng?: number | null
          created_at?: string
        }
      }
      he_thong_log: {
        Row: {
          id: string
          timestamp: string
          request_id: string
          user_id: string | null
          route: string
          action: string
          status: string
          duration_ms: number
          error: string | null
          meta: Json | null
        }
        Insert: {
          id?: string
          timestamp?: string
          request_id: string
          user_id?: string | null
          route: string
          action: string
          status: string
          duration_ms: number
          error?: string | null
          meta?: Json | null
        }
        Update: {
          id?: string
          timestamp?: string
          request_id?: string
          user_id?: string | null
          route?: string
          action?: string
          status?: string
          duration_ms?: number
          error?: string | null
          meta?: Json | null
        }
      }
      nhat_ky_thay_doi: {
        Row: {
          id: string
          bang: string
          ban_ghi_id: string
          hanh_dong: string
          du_lieu_cu: Json | null
          du_lieu_moi: Json | null
          nguoi_thuc_hien: string | null
          thoi_gian: string
        }
        Insert: {
          id?: string
          bang: string
          ban_ghi_id: string
          hanh_dong: string
          du_lieu_cu?: Json | null
          du_lieu_moi?: Json | null
          nguoi_thuc_hien?: string | null
          thoi_gian?: string
        }
        Update: {
          id?: string
          bang?: string
          ban_ghi_id?: string
          hanh_dong?: string
          du_lieu_cu?: Json | null
          du_lieu_moi?: Json | null
          nguoi_thuc_hien?: string | null
          thoi_gian?: string
        }
      }
      hang_khach_hang: {
        Row: {
          id: string
          ten: string
          nguong_doanh_so: number
          loai_uu_dai: string
          gia_tri_uu_dai: number
          ai_chiu_uu_dai: string
          created_at: string
        }
        Insert: {
          id?: string
          ten: string
          nguong_doanh_so?: number
          loai_uu_dai?: string
          gia_tri_uu_dai?: number
          ai_chiu_uu_dai?: string
          created_at?: string
        }
        Update: {
          id?: string
          ten?: string
          nguong_doanh_so?: number
          loai_uu_dai?: string
          gia_tri_uu_dai?: number
          ai_chiu_uu_dai?: string
          created_at?: string
        }
      }
      khach_hang: {
        Row: {
          id: string
          ho_ten: string
          sdt: string
          sinh_nhat: string | null
          ghi_chu: string | null
          nguon_biet_den: string | null
          hang_khach_hang_id: string | null
          so_lan_ghe: number
          ngay_tao: string
          created_at: string
        }
        Insert: {
          id?: string
          ho_ten: string
          sdt: string
          sinh_nhat?: string | null
          ghi_chu?: string | null
          nguon_biet_den?: string | null
          hang_khach_hang_id?: string | null
          so_lan_ghe?: number
          ngay_tao?: string
          created_at?: string
        }
        Update: {
          id?: string
          ho_ten?: string
          sdt?: string
          sinh_nhat?: string | null
          ghi_chu?: string | null
          nguon_biet_den?: string | null
          hang_khach_hang_id?: string | null
          so_lan_ghe?: number
          ngay_tao?: string
          created_at?: string
        }
      }
      the_lieu_trinh: {
        Row: {
          id: string
          khach_hang_id: string
          so_du: number
          created_at: string
        }
        Insert: {
          id?: string
          khach_hang_id: string
          so_du?: number
          created_at?: string
        }
        Update: {
          id?: string
          khach_hang_id?: string
          so_du?: number
          created_at?: string
        }
      }
      giao_dich_the: {
        Row: {
          id: string
          the_lieu_trinh_id: string
          loai_giao_dich: string
          so_tien: number
          so_du_sau_gd: number
          bill_id: string | null
          thoi_gian: string
        }
        Insert: {
          id?: string
          the_lieu_trinh_id: string
          loai_giao_dich: string
          so_tien: number
          so_du_sau_gd: number
          bill_id?: string | null
          thoi_gian?: string
        }
        Update: {
          id?: string
          the_lieu_trinh_id?: string
          loai_giao_dich?: string
          so_tien?: number
          so_du_sau_gd?: number
          bill_id?: string | null
          thoi_gian?: string
        }
      }
      bill: {
        Row: {
          id: string
          khach_hang_id: string | null
          ca_lam_viec_id: string | null
          thoi_gian_mo: string
          thoi_gian_dong: string | null
          trang_thai: TrangThaiBillEnum
          giam_gia_bill: number
          da_coc: number
          tong_bill: number
          ghi_chu: string | null
          bill_dieu_chinh_cho_id: string | null
          nguoi_tao: string | null
          created_at: string
        }
        Insert: {
          id?: string
          khach_hang_id?: string | null
          ca_lam_viec_id?: string | null
          thoi_gian_mo?: string
          thoi_gian_dong?: string | null
          trang_thai?: TrangThaiBillEnum
          giam_gia_bill?: number
          da_coc?: number
          tong_bill?: number
          ghi_chu?: string | null
          bill_dieu_chinh_cho_id?: string | null
          nguoi_tao?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          khach_hang_id?: string | null
          ca_lam_viec_id?: string | null
          thoi_gian_mo?: string
          thoi_gian_dong?: string | null
          trang_thai?: TrangThaiBillEnum
          giam_gia_bill?: number
          da_coc?: number
          tong_bill?: number
          ghi_chu?: string | null
          bill_dieu_chinh_cho_id?: string | null
          nguoi_tao?: string | null
          created_at?: string
        }
      }
      bill_nhom: {
        Row: {
          id: string
          bill_id: string
          nhan_vien_id: string
          nhom_dich_vu_id: string
          ten_nhom_snapshot: string
          tong_phu: number
          giam_gia_phan_bo: number
          hoa_hong: number
          ty_le_hh_snapshot: number
          tip: number
          tip_phuong_thuc?: string | null
          thu_tu: number
          created_at: string
        }
        Insert: {
          id?: string
          bill_id: string
          nhan_vien_id: string
          nhom_dich_vu_id: string
          ten_nhom_snapshot: string
          tong_phu?: number
          giam_gia_phan_bo?: number
          hoa_hong?: number
          ty_le_hh_snapshot?: number
          tip?: number
          tip_phuong_thuc?: string | null
          thu_tu?: number
          created_at?: string
        }
        Update: {
          id?: string
          bill_id?: string
          nhan_vien_id?: string
          nhom_dich_vu_id?: string
          ten_nhom_snapshot?: string
          tong_phu?: number
          giam_gia_phan_bo?: number
          hoa_hong?: number
          ty_le_hh_snapshot?: number
          tip?: number
          tip_phuong_thuc?: string | null
          thu_tu?: number
          created_at?: string
        }
      }
      bill_dong: {
        Row: {
          id: string
          bill_nhom_id: string
          dich_vu_id: string | null
          ten_dich_vu_snapshot: string
          nv_ghi_de_id: string | null
          so_luong: number
          gia_niem_yet: number
          gia_thuc_thu: number
          created_at?: string
        }
        Insert: {
          id?: string
          bill_nhom_id: string
          dich_vu_id?: string | null
          ten_dich_vu_snapshot: string
          nv_ghi_de_id?: string | null
          so_luong?: number
          gia_niem_yet?: number
          gia_thuc_thu?: number
          created_at?: string
        }
        Update: {
          id?: string
          bill_nhom_id?: string
          dich_vu_id?: string | null
          ten_dich_vu_snapshot?: string
          nv_ghi_de_id?: string | null
          so_luong?: number
          gia_niem_yet?: number
          gia_thuc_thu?: number
          created_at?: string
        }
      }
      thanh_toan: {
        Row: {
          id: string
          bill_id: string
          phuong_thuc: PhuongThucThanhToanEnum
          so_tien: number
          tham_chieu: string | null
          created_at: string
        }
        Insert: {
          id?: string
          bill_id: string
          phuong_thuc: PhuongThucThanhToanEnum
          so_tien?: number
          tham_chieu?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          bill_id?: string
          phuong_thuc?: PhuongThucThanhToanEnum
          so_tien?: number
          tham_chieu?: string | null
          created_at?: string
        }
      }
      ca_lam_viec: {
        Row: {
          id: string
          thoi_gian_mo: string
          nguoi_mo: string | null
          ton_dau: number
          thoi_gian_dong: string | null
          nguoi_dong: string | null
          ton_ly_thuyet: number
          ton_thuc_te: number | null
          chenh_lech: number
          ly_do_chenh_lech: string | null
          created_at: string
        }
        Insert: {
          id?: string
          thoi_gian_mo?: string
          nguoi_mo?: string | null
          ton_dau?: number
          thoi_gian_dong?: string | null
          nguoi_dong?: string | null
          ton_ly_thuyet?: number
          ton_thuc_te?: number | null
          chenh_lech?: number
          ly_do_chenh_lech?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          thoi_gian_mo?: string
          nguoi_mo?: string | null
          ton_dau?: number
          thoi_gian_dong?: string | null
          nguoi_dong?: string | null
          ton_ly_thuyet?: number
          ton_thuc_te?: number | null
          chenh_lech?: number
          ly_do_chenh_lech?: string | null
          created_at?: string
        }
      }
      phieu_thu_chi: {
        Row: {
          id: string
          ca_lam_viec_id: string
          loai: string
          so_tien: number
          hang_muc: string
          ghi_chu: string | null
          nhan_vien_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ca_lam_viec_id: string
          loai: string
          so_tien?: number
          hang_muc: string
          ghi_chu?: string | null
          nhan_vien_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          ca_lam_viec_id?: string
          loai?: string
          so_tien?: number
          hang_muc?: string
          ghi_chu?: string | null
          nhan_vien_id?: string | null
          created_at?: string
        }
      }
      vat_tu: {
        Row: {
          id: string
          ten: string
          don_vi_tinh: string
          ton_toi_thieu: number
          gia_nhap_gan_nhat: number
          created_at: string
        }
        Insert: {
          id?: string
          ten: string
          don_vi_tinh?: string
          ton_toi_thieu?: number
          gia_nhap_gan_nhat?: number
          created_at?: string
        }
        Update: {
          id?: string
          ten?: string
          don_vi_tinh?: string
          ton_toi_thieu?: number
          gia_nhap_gan_nhat?: number
          created_at?: string
        }
      }
      phieu_kho: {
        Row: {
          id: string
          loai: string
          nhan_vien_id: string
          thoi_gian: string
          ghi_chu: string | null
        }
        Insert: {
          id?: string
          loai: string
          nhan_vien_id: string
          thoi_gian?: string
          ghi_chu?: string | null
        }
        Update: {
          id?: string
          loai?: string
          nhan_vien_id?: string
          thoi_gian?: string
          ghi_chu?: string | null
        }
      }
      phieu_kho_dong: {
        Row: {
          id: string
          phieu_kho_id: string
          vat_tu_id: string
          so_luong: number
          don_gia: number
        }
        Insert: {
          id?: string
          phieu_kho_id: string
          vat_tu_id: string
          so_luong?: number
          don_gia?: number
        }
        Update: {
          id?: string
          phieu_kho_id?: string
          vat_tu_id?: string
          so_luong?: number
          don_gia?: number
        }
      }
      cham_cong: {
        Row: {
          id: string
          nhan_vien_id: string
          ngay: string
          gio_check_in: string | null
          gio_check_out: string | null
          trang_thai: string
          created_at: string
        }
        Insert: {
          id?: string
          nhan_vien_id: string
          ngay?: string
          gio_check_in?: string | null
          gio_check_out?: string | null
          trang_thai?: string
          created_at?: string
        }
        Update: {
          id?: string
          nhan_vien_id?: string
          ngay?: string
          gio_check_in?: string | null
          gio_check_out?: string | null
          trang_thai?: string
          created_at?: string
        }
      }
      permissions: {
        Row: {
          id: string
          vai_tro: VaiTroEnum
          xem_bao_cao_tong: number
          xem_doanh_so_ca_nhan: number
          tao_su_bill: number
          dien_thong_tin_hoan_tien: number
          xoa_bill: number
          xem_log_he_thong: number
        }
        Insert: {
          id?: string
          vai_tro: VaiTroEnum
          xem_bao_cao_tong?: number
          xem_doanh_so_ca_nhan?: number
          tao_su_bill?: number
          dien_thong_tin_hoan_tien?: number
          xoa_bill?: number
          xem_log_he_thong?: number
        }
        Update: {
          id?: string
          vai_tro?: VaiTroEnum
          xem_bao_cao_tong?: number
          xem_doanh_so_ca_nhan?: number
          tao_su_bill?: number
          dien_thong_tin_hoan_tien?: number
          xoa_bill?: number
          xem_log_he_thong?: number
        }
      }
      vouchers: {
        Row: {
          id: string
          ma: string
          gia_tri: number
          ngay_phat_hanh: string
          ngay_su_dung: string | null
          bill_id: string | null
        }
        Insert: {
          id?: string
          ma: string
          gia_tri: number
          ngay_phat_hanh?: string
          ngay_su_dung?: string | null
          bill_id?: string | null
        }
        Update: {
          id?: string
          ma?: string
          gia_tri?: number
          ngay_phat_hanh?: string
          ngay_su_dung?: string | null
          bill_id?: string | null
        }
      }
      phieu_kiem_ke: {
        Row: {
          id: string
          ngay_kiem_ke: string
          nhan_vien_id: string
          trang_thai: string
          created_at: string
        }
        Insert: {
          id?: string
          ngay_kiem_ke?: string
          nhan_vien_id: string
          trang_thai?: string
          created_at?: string
        }
        Update: {
          id?: string
          ngay_kiem_ke?: string
          nhan_vien_id?: string
          trang_thai?: string
          created_at?: string
        }
      }
      phieu_kiem_ke_dong: {
        Row: {
          id: string
          phieu_kiem_ke_id: string
          vat_tu_id: string
          ton_ly_thuyet: number
          ton_thuc_te: number
          chenh_lech: number
          ly_do: string | null
        }
        Insert: {
          id?: string
          phieu_kiem_ke_id: string
          vat_tu_id: string
          ton_ly_thuyet: number
          ton_thuc_te: number
          chenh_lech: number
          ly_do?: string | null
        }
        Update: {
          id?: string
          phieu_kiem_ke_id?: string
          vat_tu_id?: string
          ton_ly_thuyet?: number
          ton_thuc_te?: number
          chenh_lech?: number
          ly_do?: string | null
        }
      }
      lich_ca: {
        Row: {
          id: string
          nhan_vien_id: string
          ngay: string
          ca: string
          gio_bat_dau: string
          gio_ket_thuc: string
          ghi_chu: string | null
          created_at: string
        }
        Insert: {
          id?: string
          nhan_vien_id: string
          ngay: string
          ca?: string
          gio_bat_dau?: string
          gio_ket_thuc?: string
          ghi_chu?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          nhan_vien_id?: string
          ngay?: string
          ca?: string
          gio_bat_dau?: string
          gio_ket_thuc?: string
          ghi_chu?: string | null
          created_at?: string
        }
      }
      don_nghi_phep: {
        Row: {
          id: string
          nhan_vien_id: string
          loai: string
          ngay_ap_dung: string
          ly_do: string
          doi_voi_nv_id: string | null
          trang_thai: string
          nguoi_duyet_id: string | null
          ly_do_tu_choi: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          nhan_vien_id: string
          loai: string
          ngay_ap_dung: string
          ly_do: string
          doi_voi_nv_id?: string | null
          trang_thai?: string
          nguoi_duyet_id?: string | null
          ly_do_tu_choi?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          nhan_vien_id?: string
          loai?: string
          ngay_ap_dung?: string
          ly_do?: string
          doi_voi_nv_id?: string | null
          trang_thai?: string
          nguoi_duyet_id?: string | null
          ly_do_tu_choi?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      phien_doi_chieu: {
        Row: {
          id: string
          ten_file: string
          ngay_import: string
          tong_giao_dich: number
          da_khop: number
          cho_xu_ly: number
          bo_qua: number
          created_at: string
        }
        Insert: {
          id?: string
          ten_file: string
          ngay_import?: string
          tong_giao_dich?: number
          da_khop?: number
          cho_xu_ly?: number
          bo_qua?: number
          created_at?: string
        }
        Update: {
          id?: string
          ten_file?: string
          ngay_import?: string
          tong_giao_dich?: number
          da_khop?: number
          cho_xu_ly?: number
          bo_qua?: number
          created_at?: string
        }
      }
      giao_dich_ngan_hang: {
        Row: {
          id: string
          phien_doi_chieu_id: string | null
          ngay: string
          so_tien: number
          noi_dung: string | null
          nguon: string | null
          bill_id: string | null
          trang_thai: string
          khop_tu_dong: boolean
          ghi_chu: string | null
          created_at: string
        }
        Insert: {
          id?: string
          phien_doi_chieu_id?: string | null
          ngay: string
          so_tien: number
          noi_dung?: string | null
          nguon?: string | null
          bill_id?: string | null
          trang_thai?: string
          khop_tu_dong?: boolean
          ghi_chu?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          phien_doi_chieu_id?: string | null
          ngay?: string
          so_tien?: number
          noi_dung?: string | null
          nguon?: string | null
          bill_id?: string | null
          trang_thai?: string
          khop_tu_dong?: boolean
          ghi_chu?: string | null
          created_at?: string
        }
      }
      chi_phi: {
        Row: {
          id: string
          ten: string
          so_tien: number
          ky_phan_bo: string
          thang: number
          nam: number
          ghi_chu: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ten: string
          so_tien: number
          ky_phan_bo?: string
          thang: number
          nam: number
          ghi_chu?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          ten?: string
          so_tien?: number
          ky_phan_bo?: string
          thang?: number
          nam?: number
          ghi_chu?: string | null
          created_at?: string
        }
      }
      dat_coc: {
        Row: {
          id: string
          khach_hang_id: string
          so_tien: number
          trang_thai: string
          bill_id: string | null
          ca_lam_viec_id: string | null
          ghi_chu: string | null
          created_at: string
        }
        Insert: {
          id?: string
          khach_hang_id: string
          so_tien: number
          trang_thai?: string
          bill_id?: string | null
          ca_lam_viec_id?: string | null
          ghi_chu?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          khach_hang_id?: string
          so_tien?: number
          trang_thai?: string
          bill_id?: string | null
          ca_lam_viec_id?: string | null
          ghi_chu?: string | null
          created_at?: string
        }
      }
      lich_hen: {
        Row: {
          id: string
          khach_hang_id: string | null
          nhan_vien_id: string
          ngay: string
          gio_bat_dau: string
          gio_ket_thuc: string
          dich_vu: string | null
          ghi_chu: string | null
          trang_thai: string
          dat_coc_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          khach_hang_id?: string | null
          nhan_vien_id: string
          ngay: string
          gio_bat_dau: string
          gio_ket_thuc: string
          dich_vu?: string | null
          ghi_chu?: string | null
          trang_thai?: string
          dat_coc_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          khach_hang_id?: string | null
          nhan_vien_id?: string
          ngay?: string
          gio_bat_dau?: string
          gio_ket_thuc?: string
          dich_vu?: string | null
          ghi_chu?: string | null
          trang_thai?: string
          dat_coc_id?: string | null
          created_at?: string
        }
      }
    }
  }
}
