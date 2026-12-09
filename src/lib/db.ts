import sqlite3 from 'sqlite3'
import { open, Database } from 'sqlite'
import path from 'path'
import fs from 'fs'
import { dongBoSoDuDauKy } from '@/lib/kho'

// We will save the database in a folder named 'db' inside the workspace
// (THS_DB_DIR cho phép test dùng DB tạm, không đụng dữ liệu thật)
const DB_DIR = process.env.THS_DB_DIR || path.join(process.cwd(), 'db')
const DB_PATH = path.join(DB_DIR, 'database.db')

// Ensure directory exists
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true })
}

let dbPromise: Promise<Database> | null = null

export function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await open({
        filename: DB_PATH,
        driver: sqlite3.Database,
      })

      // Enable foreign keys
      await db.run('PRAGMA foreign_keys = ON;')
      // Enable WAL mode & 10s busy timeout to prevent SQLITE_BUSY lock issues
      await db.run('PRAGMA busy_timeout = 10000;')
      try {
        await db.run('PRAGMA journal_mode = WAL;')
      } catch {}

      // Initialize tables if they do not exist
      await initDatabase(db)

      return db
    })().catch((err) => {
      dbPromise = null
      throw err
    })
  }
  return dbPromise
}

// Mọi request dùng chung 1 kết nối, nên các transaction phải chạy lần lượt
// (SQLite không cho BEGIN lồng nhau trên cùng kết nối).
let txQueue: Promise<unknown> = Promise.resolve()

export function withTransaction<T>(fn: (db: Database) => Promise<T>): Promise<T> {
  const run = txQueue.then(async () => {
    const db = await getDb()
    await db.exec('BEGIN IMMEDIATE')
    try {
      const result = await fn(db)
      await db.exec('COMMIT')
      return result
    } catch (err) {
      await db.exec('ROLLBACK')
      throw err
    }
  })
  txQueue = run.catch(() => undefined)
  return run
}

async function initDatabase(db: Database) {
  // 1. Accounts Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      ten_dang_nhap TEXT UNIQUE NOT NULL,
      mat_khau TEXT NOT NULL,
      ho_ten TEXT NOT NULL,
      vai_tro TEXT NOT NULL,
      nhan_vien_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1
    );
  `)

  // Seed default accounts if empty
  const accountCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM accounts')
  if (accountCount && accountCount.count === 0) {
    const initialMockAccounts = [
      {
        id: 'acc-admin',
        ten_dang_nhap: 'admin',
        mat_khau: '123456',
        ho_ten: 'Phan Minh Khuê',
        vai_tro: 'chu_tiem',
        nhan_vien_id: 'nv-1',
        is_active: 1,
      },
      {
        id: 'acc-letan',
        ten_dang_nhap: 'letan',
        mat_khau: '123456',
        ho_ten: 'Lê Ngọc Ánh',
        vai_tro: 'le_tan',
        nhan_vien_id: 'nv-3',
        is_active: 1,
      },
      {
        id: 'acc-ktv1',
        ten_dang_nhap: 'ktv1',
        mat_khau: '123456',
        ho_ten: 'Phan Minh Khuê',
        vai_tro: 'ky_thuat_vien',
        nhan_vien_id: 'nv-1',
        is_active: 1,
      },
      {
        id: 'acc-ktv2',
        ten_dang_nhap: 'ktv2',
        mat_khau: '123456',
        ho_ten: 'Trần Thu Thủy',
        vai_tro: 'ky_thuat_vien',
        nhan_vien_id: 'nv-2',
        is_active: 1,
      },
      {
        id: 'acc-ktv3',
        ten_dang_nhap: 'ktv3',
        mat_khau: '123456',
        ho_ten: 'Lê Ngọc Ánh',
        vai_tro: 'ky_thuat_vien',
        nhan_vien_id: 'nv-3',
        is_active: 1,
      },
    ]

    const stmt = await db.prepare(
      'INSERT INTO accounts (id, ten_dang_nhap, mat_khau, ho_ten, vai_tro, nhan_vien_id, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    for (const acc of initialMockAccounts) {
      await stmt.run(acc.id, acc.ten_dang_nhap, acc.mat_khau, acc.ho_ten, acc.vai_tro, acc.nhan_vien_id, acc.is_active)
    }
    await stmt.finalize()
  }

  // 2. Permissions Table (Danh mục Vai trò & Ma trận phân quyền)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS permissions (
      vai_tro TEXT PRIMARY KEY,
      ten_vai_tro TEXT NOT NULL DEFAULT '',
      mo_ta TEXT DEFAULT '',
      is_system INTEGER NOT NULL DEFAULT 0,
      xem_bao_cao_tong INTEGER NOT NULL DEFAULT 0,
      xem_doanh_so_ca_nhan INTEGER NOT NULL DEFAULT 0,
      tao_su_bill INTEGER NOT NULL DEFAULT 0,
      dien_thong_tin_hoan_tien INTEGER NOT NULL DEFAULT 0,
      xoa_bill INTEGER NOT NULL DEFAULT 0,
      quan_ly_ca INTEGER NOT NULL DEFAULT 0,
      quan_ly_khach_hang INTEGER NOT NULL DEFAULT 0,
      quan_ly_kho INTEGER NOT NULL DEFAULT 0,
      quan_ly_dich_vu INTEGER NOT NULL DEFAULT 0,
      quan_ly_nhan_vien INTEGER NOT NULL DEFAULT 0,
      quan_ly_tai_khoan INTEGER NOT NULL DEFAULT 0,
      xem_log_he_thong INTEGER NOT NULL DEFAULT 0,
      quan_ly_chi_tieu_chu INTEGER NOT NULL DEFAULT 0
    );
  `)

  try { await db.exec('ALTER TABLE permissions ADD COLUMN ten_vai_tro TEXT NOT NULL DEFAULT \'\';') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN mo_ta TEXT DEFAULT \'\';') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN is_system INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN quan_ly_ca INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN quan_ly_khach_hang INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN quan_ly_kho INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN quan_ly_dich_vu INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN quan_ly_nhan_vien INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN quan_ly_tai_khoan INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE permissions ADD COLUMN quan_ly_chi_tieu_chu INTEGER NOT NULL DEFAULT 0;') } catch {}

  // Đảm bảo Chủ tiệm luôn có quyền chi tiêu chủ
  try { await db.exec("UPDATE permissions SET quan_ly_chi_tieu_chu = 1 WHERE vai_tro = 'chu_tiem';") } catch {}

  // Seed default permissions if empty
  const permCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM permissions')
  if (permCount && permCount.count === 0) {
    await db.exec(`
      INSERT INTO permissions (
        vai_tro, ten_vai_tro, mo_ta, is_system,
        xem_bao_cao_tong, xem_doanh_so_ca_nhan, tao_su_bill, dien_thong_tin_hoan_tien, xoa_bill,
        quan_ly_ca, quan_ly_khach_hang, quan_ly_kho, quan_ly_dich_vu, quan_ly_nhan_vien, quan_ly_tai_khoan, xem_log_he_thong,
        quan_ly_chi_tieu_chu
      )
      VALUES 
        ('chu_tiem', 'Chủ Tiệm', 'Toàn quyền quản trị hệ thống, xem báo cáo tài chính và cấu hình cửa hàng', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1),
        ('le_tan', 'Lễ Tân', 'Đón tiếp khách hàng, tạo/sửa bill, quản lý ca làm việc, thu chi và kho', 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0),
        ('ky_thuat_vien', 'Kỹ Thuật Viên', 'Nhân viên trực tiếp làm dịch vụ, theo dõi hoa hồng & doanh số cá nhân', 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    `)
  } else {
    // Make sure standard system roles have title & description
    await db.exec(`
      UPDATE permissions SET ten_vai_tro = 'Chủ Tiệm', mo_ta = 'Toàn quyền quản trị hệ thống, xem báo cáo tài chính và cấu hình cửa hàng', is_system = 1, quan_ly_chi_tieu_chu = 1 WHERE vai_tro = 'chu_tiem' AND (ten_vai_tro = '' OR ten_vai_tro IS NULL);
      UPDATE permissions SET ten_vai_tro = 'Lễ Tân', mo_ta = 'Đón tiếp khách hàng, tạo/sửa bill, quản lý ca làm việc, thu chi và kho', is_system = 1 WHERE vai_tro = 'le_tan' AND (ten_vai_tro = '' OR ten_vai_tro IS NULL);
      UPDATE permissions SET ten_vai_tro = 'Kỹ Thuật Viên', mo_ta = 'Nhân viên trực tiếp làm dịch vụ, theo dõi hoa hồng & doanh số cá nhân', is_system = 1 WHERE vai_tro = 'ky_thuat_vien' AND (ten_vai_tro = '' OR ten_vai_tro IS NULL);
    `)
  }

  // 3. Vouchers Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS vouchers (
      ma TEXT PRIMARY KEY,
      gia_tri INTEGER NOT NULL,
      ngay_phat_hanh TEXT NOT NULL,
      ngay_su_dung TEXT,
      bill_id TEXT
    );
  `)

  // 4. Bills Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_deposit INTEGER NOT NULL DEFAULT 0,
      customer_vip_balance INTEGER NOT NULL DEFAULT 0,
      groups_json TEXT NOT NULL,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      discount_type TEXT NOT NULL,
      use_deposit INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_service_added_at TEXT,
      estimated_end_time TEXT,
      created_by TEXT NOT NULL,
      note TEXT,
      refund_amount INTEGER,
      refund_reason TEXT,
      refunded_at TEXT,
      is_deleted INTEGER NOT NULL DEFAULT 0,
      deleted_reason TEXT,
      voucher_code TEXT,
      discount_voucher INTEGER,
      images_json TEXT
    );
  `)

  try {
    await db.exec('ALTER TABLE bills ADD COLUMN images_json TEXT;')
  } catch {}

  try {
    await db.exec('ALTER TABLE bills ADD COLUMN payments_json TEXT;')
  } catch {}

  try {
    await db.exec('ALTER TABLE bills ADD COLUMN image_note TEXT;')
  } catch {}

  try {
    await db.exec('ALTER TABLE bills ADD COLUMN bill_dieu_chinh_cho_id TEXT;')
  } catch {}

  // Thời điểm thanh toán (server ghi 1 lần) — dùng để tính tiền thu theo ca
  try {
    await db.exec('ALTER TABLE bills ADD COLUMN thanh_toan_luc TEXT;')
  } catch {}

  // Danh sách ID nhân viên tham gia phục vụ bill (JSON mảng string)
  try {
    await db.exec('ALTER TABLE bills ADD COLUMN assigned_staff_ids_json TEXT;')
  } catch {}


  // 5. Cau Hinh Table (Store Profile, Settings, etc.)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS cau_hinh (
      khoa TEXT PRIMARY KEY,
      gia_tri TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)

  // 6. Customers Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      ho_ten TEXT NOT NULL,
      sdt TEXT NOT NULL,
      sinh_nhat TEXT,
      ghi_chu TEXT,
      nguon_biet_den TEXT,
      so_lan_ghe INTEGER NOT NULL DEFAULT 1,
      tong_chi_tieu INTEGER NOT NULL DEFAULT 0,
      so_du_the INTEGER NOT NULL DEFAULT 0,
      hang_khach_hang TEXT NOT NULL DEFAULT 'Đồng',
      ngay_tao TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `)

  try {
    await db.exec('ALTER TABLE customers ADD COLUMN lan_den_cuoi TEXT;')
  } catch {}

  // 7. Hang Khach Hang Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS hang_khach_hang (
      id TEXT PRIMARY KEY,
      ten TEXT NOT NULL,
      nguong_doanh_so INTEGER NOT NULL DEFAULT 0,
      loai_uu_dai TEXT NOT NULL DEFAULT 'giam_phantram',
      gia_tri_uu_dai INTEGER NOT NULL DEFAULT 0,
      ai_chiu_uu_dai TEXT NOT NULL DEFAULT 'tiem',
      created_at TEXT NOT NULL
    );
  `)

  // Seed default customer tiers if table is empty
  const tierCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM hang_khach_hang')
  if (!tierCount || tierCount.count === 0) {
    const now = new Date().toISOString()
    await db.run(
      `INSERT INTO hang_khach_hang (id, ten, nguong_doanh_so, loai_uu_dai, gia_tri_uu_dai, ai_chiu_uu_dai, created_at) VALUES
       (?, ?, ?, ?, ?, ?, ?),
       (?, ?, ?, ?, ?, ?, ?),
       (?, ?, ?, ?, ?, ?, ?),
       (?, ?, ?, ?, ?, ?, ?)`,
      [
        'tier-1', 'Đồng', 0, 'giam_phantram', 0, 'tiem', now,
        'tier-2', 'Bạc', 5000000, 'giam_phantram', 5, 'tiem', now,
        'tier-3', 'Vàng', 15000000, 'giam_phantram', 10, 'tiem', now,
        'tier-4', 'Vàng VIP', 30000000, 'giam_phantram', 15, 'tiem', now
      ]
    )
  }

  // 8. Nhan Vien Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS nhan_vien (
      id TEXT PRIMARY KEY,
      ho_ten TEXT NOT NULL,
      sdt TEXT,
      bac_tho TEXT,
      ty_le_hh_mac_dinh REAL NOT NULL DEFAULT 0.40,
      luong_cung INTEGER NOT NULL DEFAULT 0,
      ngay_vao_lam TEXT,
      dang_lam_viec INTEGER NOT NULL DEFAULT 1
    );
  `)

  // nhan_vien.da_xoa: xóa mềm — bill cũ & báo cáo vẫn tra được tên nhân viên
  try {
    await db.exec('ALTER TABLE nhan_vien ADD COLUMN da_xoa INTEGER NOT NULL DEFAULT 0;')
  } catch {}

  // nhan_vien.ten_hien_thi: Tên hiển thị / tên gọi tại tiệm (VD: Thố, Lan, Linh...)
  try {
    await db.exec('ALTER TABLE nhan_vien ADD COLUMN ten_hien_thi TEXT;')
  } catch {}

  try {
    await db.exec('ALTER TABLE nhan_vien ADD COLUMN cap_bac_id TEXT;')
  } catch {}

  try {
    await db.exec('ALTER TABLE nhan_vien ADD COLUMN luong_theo_gio INTEGER DEFAULT 0;')
  } catch {}

  // Seed default staff if table is empty
  const staffCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM nhan_vien')
  if (!staffCount || staffCount.count === 0) {
    const defaultStaff = [
      { id: 'nv-1', ho_ten: 'Phan Minh Khuê', sdt: '0912345678', bac_tho: 'Thợ Chính (Master)', ty_le_hh_mac_dinh: 0.45, luong_cung: 8000000, ngay_vao_lam: '2025-01-01', dang_lam_viec: 1 },
      { id: 'nv-2', ho_ten: 'Trần Thu Thủy', sdt: '0987654321', bac_tho: 'Thợ Lành nghề', ty_le_hh_mac_dinh: 0.40, luong_cung: 5000000, ngay_vao_lam: '2025-02-01', dang_lam_viec: 1 },
      { id: 'nv-3', ho_ten: 'Lê Ngọc Ánh', sdt: '0901234567', bac_tho: 'Thợ Phụ', ty_le_hh_mac_dinh: 0.35, luong_cung: 4000000, ngay_vao_lam: '2025-03-01', dang_lam_viec: 1 },
    ]

    const stmt = await db.prepare(`
      INSERT INTO nhan_vien (id, ho_ten, sdt, bac_tho, ty_le_hh_mac_dinh, luong_cung, ngay_vao_lam, dang_lam_viec)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    for (const nv of defaultStaff) {
      await stmt.run(nv.id, nv.ho_ten, nv.sdt, nv.bac_tho, nv.ty_le_hh_mac_dinh, nv.luong_cung, nv.ngay_vao_lam, nv.dang_lam_viec)
    }
    await stmt.finalize()
  }

  // Tự động làm sạch tên nhân viên & tài khoản (loại bỏ hoàn toàn ngoặc đơn)
  try {
    const staffWithParens = await db.all<{ id: string; ho_ten: string }[]>("SELECT id, ho_ten FROM nhan_vien WHERE ho_ten LIKE '%(%'")
    for (const s of staffWithParens) {
      const clean = s.ho_ten.replace(/\s*\([^)]*\)/g, '').trim()
      if (clean && clean !== s.ho_ten) {
        await db.run('UPDATE nhan_vien SET ho_ten = ? WHERE id = ?', [clean, s.id])
      }
    }
  } catch {}

  try {
    const accWithParens = await db.all<{ id: string; ho_ten: string }[]>("SELECT id, ho_ten FROM accounts WHERE ho_ten LIKE '%(%'")
    for (const a of accWithParens) {
      const clean = a.ho_ten.replace(/\s*\([^)]*\)/g, '').trim()
      if (clean && clean !== a.ho_ten) {
        await db.run('UPDATE accounts SET ho_ten = ? WHERE id = ?', [clean, a.id])
      }
    }
  } catch {}

  try {
    // Tự động remap tài khoản bạn Thúy sang nhân viên đang hoạt động nếu bị trỏ vào hồ sơ cũ/đã xóa
    const thuyStaff = await db.get<{ id: string }>(
      "SELECT id FROM nhan_vien WHERE da_xoa = 0 AND dang_lam_viec = 1 AND (ho_ten LIKE '%Thanh Thu%' OR ten_hien_thi LIKE '%Thanh Thu%') LIMIT 1"
    )
    if (thuyStaff) {
      await db.run(
        "UPDATE accounts SET nhan_vien_id = ? WHERE (ten_dang_nhap = 'thuyphan' OR ho_ten LIKE '%Thanh Thu%') AND (nhan_vien_id IS NULL OR nhan_vien_id != ?)",
        [thuyStaff.id, thuyStaff.id]
      )
      await db.run(
        "UPDATE bills SET groups_json = REPLACE(groups_json, 'nv-1793530139887', ?), assigned_staff_ids_json = REPLACE(assigned_staff_ids_json, 'nv-1793530139887', ?) WHERE groups_json LIKE '%nv-1793530139887%' OR assigned_staff_ids_json LIKE '%nv-1793530139887%'",
        [thuyStaff.id, thuyStaff.id]
      )
    }
  } catch {}

  // 9. Bill Hinh Anh Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS bill_hinh_anh (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL,
      nhan_vien_id TEXT,
      storage_path TEXT NOT NULL,
      thu_tu INTEGER NOT NULL DEFAULT 0,
      ghi_chu TEXT,
      created_at TEXT NOT NULL
    );
  `)

  // 10. Nhom Dich Vu Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS nhom_dich_vu (
      id TEXT PRIMARY KEY,
      ten_nhom TEXT NOT NULL,
      thu_tu INTEGER NOT NULL DEFAULT 0,
      da_xoa INTEGER NOT NULL DEFAULT 0
    );
  `)

  const groupCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM nhom_dich_vu')
  if (!groupCount || groupCount.count === 0) {
    const defaultGroups = [
      { id: 'nhom-charm', ten_nhom: 'Nail chân', thu_tu: 1, da_xoa: 0 },
      { id: 'nhom-nail', ten_nhom: 'Nail tay', thu_tu: 2, da_xoa: 0 },
      { id: 'nhom-lash', ten_nhom: 'Lash', thu_tu: 3, da_xoa: 0 },
      { id: 'nhom-spa', ten_nhom: 'Spa', thu_tu: 4, da_xoa: 0 },
    ]
    const stmtGroup = await db.prepare('INSERT INTO nhom_dich_vu (id, ten_nhom, thu_tu, da_xoa) VALUES (?, ?, ?, ?)')
    for (const g of defaultGroups) {
      await stmtGroup.run(g.id, g.ten_nhom, g.thu_tu, g.da_xoa)
    }
    await stmtGroup.finalize()
  }

  // Chuẩn hóa danh mục loại dịch vụ & sản phẩm: Nail chân, Nail tay, Lash, Spa, Sản phẩm
  try {
    await db.run("UPDATE nhom_dich_vu SET ten_nhom = 'Nail chân', thu_tu = 1, da_xoa = 0 WHERE id = 'nhom-charm' OR id = 'nhom-nail-chan' OR LOWER(ten_nhom) LIKE '%chân%'")
    await db.run("UPDATE nhom_dich_vu SET ten_nhom = 'Nail tay', thu_tu = 2, da_xoa = 0 WHERE id = 'nhom-nail' OR id = 'nhom-nail-tay' OR LOWER(ten_nhom) = 'nail' OR LOWER(ten_nhom) LIKE '%tay%'")
    await db.run("UPDATE nhom_dich_vu SET ten_nhom = 'Lash', thu_tu = 3, da_xoa = 0 WHERE id = 'nhom-lash' OR LOWER(ten_nhom) = 'lash'")
    await db.run("UPDATE nhom_dich_vu SET ten_nhom = 'Spa', thu_tu = 4, da_xoa = 0 WHERE id = 'nhom-spa' OR LOWER(ten_nhom) = 'spa'")
    const checkSp = await db.get<any>("SELECT id FROM nhom_dich_vu WHERE id = 'nhom-san-pham' OR LOWER(ten_nhom) LIKE '%sản phẩm%'")
    if (!checkSp) {
      await db.run("INSERT INTO nhom_dich_vu (id, ten_nhom, thu_tu, da_xoa) VALUES ('nhom-san-pham', 'Sản phẩm', 5, 0)")
    } else {
      await db.run("UPDATE nhom_dich_vu SET ten_nhom = 'Sản phẩm', thu_tu = 5, da_xoa = 0 WHERE id = ?", [checkSp.id])
    }
  } catch (err) {}

  // 11. Dich Vu Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS dich_vu (
      id TEXT PRIMARY KEY,
      nhom_dich_vu_id TEXT NOT NULL,
      ten_dich_vu TEXT NOT NULL,
      gia_niem_yet INTEGER NOT NULL DEFAULT 0,
      ty_le_hh REAL NOT NULL DEFAULT 0.10,
      thoi_luong_phut INTEGER NOT NULL DEFAULT 45,
      da_xoa INTEGER NOT NULL DEFAULT 0
    );
  `)

  try { await db.exec('ALTER TABLE dich_vu ADD COLUMN tags TEXT;') } catch {}

  const serviceCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM dich_vu')
  if (!serviceCount || serviceCount.count === 0) {
    const defaultServices = [
      { id: 'dv-1', nhom_dich_vu_id: 'nhom-nail', ten_dich_vu: 'Sơn Gel Mèo Mắt Kim Cương', gia_niem_yet: 180000, ty_le_hh: 0.10, thoi_luong_phut: 45, da_xoa: 0 },
      { id: 'dv-2', nhom_dich_vu_id: 'nhom-charm', ten_dich_vu: 'Đính Đá Art Mẫu Kim Cương', gia_niem_yet: 350000, ty_le_hh: 0.10, thoi_luong_phut: 30, da_xoa: 0 },
      { id: 'dv-3', nhom_dich_vu_id: 'nhom-lash', ten_dich_vu: 'Uốn Mi Collagen Hàn Quốc', gia_niem_yet: 250000, ty_le_hh: 0.10, thoi_luong_phut: 45, da_xoa: 0 },
      { id: 'dv-4', nhom_dich_vu_id: 'nhom-spa', ten_dich_vu: 'Chăm Sóc Móng Chân Spa', gia_niem_yet: 350000, ty_le_hh: 0.10, thoi_luong_phut: 45, da_xoa: 0 },
      { id: 'dv-5', nhom_dich_vu_id: 'nhom-nail', ten_dich_vu: 'Sơn Gel Cao Cấp', gia_niem_yet: 180000, ty_le_hh: 0.10, thoi_luong_phut: 45, da_xoa: 0 },
      { id: 'dv-6', nhom_dich_vu_id: 'nhom-khac', ten_dich_vu: 'Dịch Vụ Bổ Sung', gia_niem_yet: 150000, ty_le_hh: 0.10, thoi_luong_phut: 30, da_xoa: 0 },
      { id: 'dv-7', nhom_dich_vu_id: 'nhom-lash', ten_dich_vu: 'Nối Mi Tự Nhiên', gia_niem_yet: 300000, ty_le_hh: 0.10, thoi_luong_phut: 60, da_xoa: 0 },
      { id: 'dv-8', nhom_dich_vu_id: 'nhom-spa', ten_dich_vu: 'Phun Xăm Thẩm Mỹ Môi', gia_niem_yet: 1200000, ty_le_hh: 0.10, thoi_luong_phut: 90, da_xoa: 0 },
      { id: 'dv-9', nhom_dich_vu_id: 'nhom-may', ten_dich_vu: 'Hạ tone lông mày', gia_niem_yet: 250000, ty_le_hh: 0.10, thoi_luong_phut: 30, da_xoa: 0 },
      { id: 'dv-10', nhom_dich_vu_id: 'nhom-nail', ten_dich_vu: 'Dũa', gia_niem_yet: 15000, ty_le_hh: 0.10, thoi_luong_phut: 15, da_xoa: 0 },
      { id: 'dv-11', nhom_dich_vu_id: 'nhom-may', ten_dich_vu: 'Phủ màu mày cao cấp (Premium)', gia_niem_yet: 250000, ty_le_hh: 0.10, thoi_luong_phut: 40, da_xoa: 0 },
      { id: 'dv-12', nhom_dich_vu_id: 'nhom-may', ten_dich_vu: 'Định hình lông mày (Brow Lamination)', gia_niem_yet: 550000, ty_le_hh: 0.10, thoi_luong_phut: 50, da_xoa: 0 },
      { id: 'dv-13', nhom_dich_vu_id: 'nhom-may', ten_dich_vu: 'Định hình lông mày Cao Cấp (Premium)', gia_niem_yet: 700000, ty_le_hh: 0.10, thoi_luong_phut: 60, da_xoa: 0 },
      { id: 'dv-14', nhom_dich_vu_id: 'nhom-lash', ten_dich_vu: 'Premium Lash Lift', gia_niem_yet: 650000, ty_le_hh: 0.10, thoi_luong_phut: 45, da_xoa: 0 },
      { id: 'dv-15', nhom_dich_vu_id: 'nhom-lash', ten_dich_vu: 'Lash Lift', gia_niem_yet: 500000, ty_le_hh: 0.10, thoi_luong_phut: 40, da_xoa: 0 },
      { id: 'dv-16', nhom_dich_vu_id: 'nhom-lash', ten_dich_vu: 'Classic Plus', gia_niem_yet: 400000, ty_le_hh: 0.10, thoi_luong_phut: 50, da_xoa: 0 },
      { id: 'dv-17', nhom_dich_vu_id: 'nhom-lash', ten_dich_vu: 'Classic Extension', gia_niem_yet: 350000, ty_le_hh: 0.10, thoi_luong_phut: 60, da_xoa: 0 },
    ]
    const stmtService = await db.prepare('INSERT INTO dich_vu (id, nhom_dich_vu_id, ten_dich_vu, gia_niem_yet, ty_le_hh, thoi_luong_phut, da_xoa) VALUES (?, ?, ?, ?, ?, ?, ?)')
    for (const s of defaultServices) {
      await stmtService.run(s.id, s.nhom_dich_vu_id, s.ten_dich_vu, s.gia_niem_yet, s.ty_le_hh, s.thoi_luong_phut, s.da_xoa)
    }
    await stmtService.finalize()
  }

  // 11.1 Service Tags Table (Quản lý danh mục Tags phân loại dịch vụ & sản phẩm)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS service_tags (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      color TEXT,
      thu_tu INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `)

  const tagCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM service_tags')
  if (!tagCount || tagCount.count === 0) {
    const defaultTags = ['Sản phẩm', 'Bán chạy', 'Chăm sóc', 'Combo', 'Khuyến mãi', 'Mới']
    const stmtTag = await db.prepare('INSERT INTO service_tags (id, name, thu_tu, created_at) VALUES (?, ?, ?, ?)')
    const nowIso = new Date().toISOString()
    for (let i = 0; i < defaultTags.length; i++) {
      await stmtTag.run(`tag-${i + 1}`, defaultTags[i], i + 1, nowIso)
    }
    await stmtTag.finalize()
  }


  // 12. Vat Tu Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS vat_tu (
      id TEXT PRIMARY KEY,
      ten TEXT NOT NULL,
      don_vi_tinh TEXT NOT NULL,
      ton_kho INTEGER NOT NULL DEFAULT 0,
      ton_toi_thieu INTEGER NOT NULL DEFAULT 5,
      gia_nhap INTEGER NOT NULL DEFAULT 0
    );
  `)

  // vat_tu table ready for real user inventory

  // 12.1 Expand vat_tu columns for Item - Characteristic model
  try {
    await db.exec('ALTER TABLE vat_tu ADD COLUMN ma_vat_tu TEXT;')
  } catch {}
  try {
    await db.exec('ALTER TABLE vat_tu ADD COLUMN nhom_vat_tu TEXT;')
  } catch {}
  try {
    await db.exec('ALTER TABLE vat_tu ADD COLUMN co_bien_the INTEGER DEFAULT 0;')
  } catch {}
  try {
    await db.exec('ALTER TABLE vat_tu ADD COLUMN da_xoa INTEGER DEFAULT 0;')
  } catch {}
  try {
    await db.exec("ALTER TABLE vat_tu ADD COLUMN cac_dac_tinh TEXT DEFAULT '[]';")
  } catch {}

  // 12.2 Vat Tu Bien The (Item Variants / Characteristics)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS vat_tu_bien_the (
      id TEXT PRIMARY KEY,
      vat_tu_id TEXT NOT NULL,
      ma_sku TEXT UNIQUE NOT NULL,
      ten_bien_the TEXT NOT NULL,
      dac_tinh_json TEXT NOT NULL DEFAULT '{}',
      dac_tinh_tom_tat TEXT NOT NULL DEFAULT '',
      gia_nhap INTEGER NOT NULL DEFAULT 0,
      gia_ban INTEGER NOT NULL DEFAULT 0,
      ton_kho INTEGER NOT NULL DEFAULT 0,
      ton_toi_thieu INTEGER NOT NULL DEFAULT 5,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_vat_tu_bien_the_vat_tu_id ON vat_tu_bien_the (vat_tu_id);
  `)

  // vat_tu_bien_the table ready for real user inventory variants

  // 13. Phieu Kho Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS phieu_kho (
      id TEXT PRIMARY KEY,
      vat_tu_id TEXT NOT NULL,
      ten_vat_tu TEXT NOT NULL,
      loai TEXT NOT NULL,
      so_luong INTEGER NOT NULL DEFAULT 0,
      nhan_vien_id TEXT,
      nhan_vien_ten TEXT,
      ly_do TEXT,
      created_at TEXT NOT NULL
    );
  `)

  // Alter phieu_kho to support variant characteristics & unit price
  try {
    await db.exec('ALTER TABLE phieu_kho ADD COLUMN bien_the_id TEXT;')
  } catch {}
  try {
    await db.exec('ALTER TABLE phieu_kho ADD COLUMN ten_bien_the TEXT;')
  } catch {}
  try {
    await db.exec('ALTER TABLE phieu_kho ADD COLUMN dac_tinh_tom_tat TEXT;')
  } catch {}
  try {
    await db.exec('ALTER TABLE phieu_kho ADD COLUMN don_gia INTEGER DEFAULT 0;')
  } catch {}
  try {
    await db.exec('ALTER TABLE phieu_kho ADD COLUMN ma_phieu TEXT;')
  } catch {}

  // 14. Chi Phi Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS chi_phi (
      id TEXT PRIMARY KEY,
      ten TEXT NOT NULL,
      so_tien INTEGER NOT NULL DEFAULT 0,
      ky_phan_bo TEXT NOT NULL DEFAULT 'thang',
      thang INTEGER NOT NULL,
      nam INTEGER NOT NULL,
      ghi_chu TEXT,
      created_at TEXT NOT NULL
    );
  `)

  // 15. Lich Hen Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS lich_hen (
      id TEXT PRIMARY KEY,
      khach_hang_id TEXT,
      nhan_vien_id TEXT NOT NULL,
      ngay TEXT NOT NULL,
      gio_bat_dau TEXT NOT NULL,
      gio_ket_thuc TEXT NOT NULL,
      dich_vu TEXT,
      ghi_chu TEXT,
      dat_coc_id TEXT,
      trang_thai TEXT NOT NULL DEFAULT 'cho_xac_nhan',
      created_at TEXT NOT NULL
    );
  `)

  // Lưu tên + SĐT khách ngay trên lịch hẹn (khách mới chưa có trong bảng customers)
  try {
    await db.exec('ALTER TABLE lich_hen ADD COLUMN ten_khach TEXT;')
  } catch {}
  try {
    await db.exec('ALTER TABLE lich_hen ADD COLUMN sdt_khach TEXT;')
  } catch {}

  // 16. Lich Ca Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS lich_ca (
      id TEXT PRIMARY KEY,
      nhan_vien_id TEXT NOT NULL,
      ngay TEXT NOT NULL,
      ca TEXT NOT NULL,
      gio_bat_dau TEXT NOT NULL,
      gio_ket_thuc TEXT NOT NULL,
      ghi_chu TEXT,
      UNIQUE(nhan_vien_id, ngay)
    );
  `)

  // 17. Don Nghi Phep Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS don_nghi_phep (
      id TEXT PRIMARY KEY,
      nhan_vien_id TEXT NOT NULL,
      nhan_vien_ten TEXT,
      loai TEXT NOT NULL,
      ngay_ap_dung TEXT NOT NULL,
      ly_do TEXT,
      doi_voi_nv_id TEXT,
      doi_voi_nv_ten TEXT,
      trang_thai TEXT NOT NULL DEFAULT 'cho_duyet',
      nguoi_duyet_id TEXT,
      nguoi_duyet_ten TEXT,
      ly_do_tu_choi TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT
    );
  `)

  // 18. Skill Matrix Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS skill_matrix (
      id TEXT PRIMARY KEY,
      nhan_vien_id TEXT NOT NULL,
      nhom_dich_vu_id TEXT NOT NULL,
      cap_do INTEGER NOT NULL DEFAULT 1,
      ty_le_hh_rieng REAL,
      UNIQUE(nhan_vien_id, nhom_dich_vu_id)
    );
  `)

  // 19. Chot So Dinh Ky Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS chot_so_dinh_ky (
      id TEXT PRIMARY KEY,
      thang TEXT UNIQUE NOT NULL,
      ngay_cuoi_thang TEXT NOT NULL,
      ngay_chot TEXT NOT NULL,
      nguoi_chot_id TEXT NOT NULL,
      nguoi_chot_ten TEXT NOT NULL,
      trang_thai TEXT NOT NULL DEFAULT 'da_chot',
      tong_doanh_thu INTEGER NOT NULL DEFAULT 0,
      tong_chi_phi INTEGER NOT NULL DEFAULT 0,
      loi_nhuan_thuan INTEGER NOT NULL DEFAULT 0,
      ghi_chu TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)

  // 20. Ca Lam Viec (mở / kết ca)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS ca_lam_viec (
      id TEXT PRIMARY KEY,
      ngay TEXT NOT NULL,
      ten_ca TEXT NOT NULL,
      nhan_vien_mo_ca TEXT NOT NULL,
      nhan_vien_dong_ca TEXT,
      ton_dau INTEGER NOT NULL DEFAULT 0,
      ton_cuoi INTEGER NOT NULL DEFAULT 0,
      trang_thai TEXT NOT NULL DEFAULT 'dang_mo',
      mo_ca_luc TEXT NOT NULL,
      dong_ca_luc TEXT,
      ly_do_chenh_lech TEXT
    );
  `)

  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN nhan_vien_mo_ca_id TEXT;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN nhan_vien_dong_ca_id TEXT;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN ton_dau_goi_y INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN ly_do_lech_ban_giao TEXT;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN tong_thu_tien_mat INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN tong_chi_tien_mat INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN tong_chuyen_khoan INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN tong_quet_the INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN tong_the_vip INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN so_bill INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN ton_ly_thuyet INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN chenh_lech INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN tien_de_lai INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN tien_nop_chu INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN kiem_dem_json TEXT;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN duyet_boi_id TEXT;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN duyet_luc TEXT;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN ghi_chu_duyet TEXT;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN dieu_chinh_sau_ket_ca INTEGER NOT NULL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE ca_lam_viec ADD COLUMN danh_sach_nhan_vien TEXT;') } catch {}
  // Cập nhật tồn đầu sổ quỹ cho ca đang mở thành 617.000đ theo yêu cầu của Sếp
  try {
    await db.run("UPDATE ca_lam_viec SET ton_dau = 617000 WHERE trang_thai = 'dang_mo';")
  } catch {}

  // 21. Danh Muc Thu Chi
  await db.exec(`
    CREATE TABLE IF NOT EXISTS danh_muc_thu_chi (
      id TEXT PRIMARY KEY,
      loai TEXT NOT NULL,
      ten TEXT NOT NULL,
      nhom_bao_cao TEXT NOT NULL DEFAULT 'khac',
      thu_tu INTEGER NOT NULL DEFAULT 0,
      da_xoa INTEGER NOT NULL DEFAULT 0
    );
  `)

  const dmCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM danh_muc_thu_chi')
  if (!dmCount || dmCount.count === 0) {
    const defaultCategories = [
      { id: 'dm-chi-1', loai: 'chi', ten: 'Mua vật tư / nguyên liệu', nhom_bao_cao: 'chi_phi_van_hanh', thu_tu: 1 },
      { id: 'dm-chi-2', loai: 'chi', ten: 'Chi vặt (nước, ăn uống, gửi xe...)', nhom_bao_cao: 'chi_phi_van_hanh', thu_tu: 2 },
      { id: 'dm-chi-3', loai: 'chi', ten: 'Tạm ứng lương', nhom_bao_cao: 'tam_ung', thu_tu: 3 },
      { id: 'dm-chi-4', loai: 'chi', ten: 'Trả tip cho KTV', nhom_bao_cao: 'tip', thu_tu: 4 },
      { id: 'dm-chi-5', loai: 'chi', ten: 'Nộp tiền cho chủ tiệm (giữa ca)', nhom_bao_cao: 'chuyen_quy', thu_tu: 5 },
      { id: 'dm-chi-6', loai: 'chi', ten: 'Chi khác', nhom_bao_cao: 'khac', thu_tu: 6 },
      { id: 'dm-thu-1', loai: 'thu', ten: 'Chủ bổ sung quỹ / tiền lẻ', nhom_bao_cao: 'chuyen_quy', thu_tu: 1 },
      { id: 'dm-thu-2', loai: 'thu', ten: 'Hoàn tạm ứng', nhom_bao_cao: 'tam_ung', thu_tu: 2 },
      { id: 'dm-thu-3', loai: 'thu', ten: 'Thu nạp thẻ VIP', nhom_bao_cao: 'nap_the', thu_tu: 3 },
      { id: 'dm-thu-4', loai: 'thu', ten: 'Thu khác', nhom_bao_cao: 'khac', thu_tu: 4 },
    ]
    const stmtDm = await db.prepare('INSERT INTO danh_muc_thu_chi (id, loai, ten, nhom_bao_cao, thu_tu, da_xoa) VALUES (?, ?, ?, ?, ?, 0)')
    for (const d of defaultCategories) {
      await stmtDm.run(d.id, d.loai, d.ten, d.nhom_bao_cao, d.thu_tu)
    }
    await stmtDm.finalize()
  }

  // 22. Phieu Thu Chi (sổ quỹ tiền mặt theo ca)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS phieu_thu_chi (
      id TEXT PRIMARY KEY,
      ca_id TEXT NOT NULL,
      loai TEXT NOT NULL,
      so_tien INTEGER NOT NULL DEFAULT 0,
      ly_do TEXT NOT NULL,
      nguoi_tao TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `)

  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN danh_muc_id TEXT;') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN nguon TEXT NOT NULL DEFAULT \'thu_cong\';') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN doi_tuong_id TEXT;') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN nhan_vien_lien_quan_id TEXT;') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN nguoi_tao_id TEXT;') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN anh_chung_tu TEXT;') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN trang_thai TEXT NOT NULL DEFAULT \'hieu_luc\';') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN ly_do_huy TEXT;') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN huy_boi_id TEXT;') } catch {}
  try { await db.exec('ALTER TABLE phieu_thu_chi ADD COLUMN items_json TEXT;') } catch {}
  try { await db.exec('ALTER TABLE vat_tu_bien_the ADD COLUMN da_xoa INTEGER DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE bills ADD COLUMN ca_id TEXT;') } catch {}

  // 22. Phien Doi Chieu Ngan Hang
  await db.exec(`
    CREATE TABLE IF NOT EXISTS phien_doi_chieu (
      id TEXT PRIMARY KEY,
      ten_file TEXT NOT NULL,
      ngay_import TEXT NOT NULL,
      tong_giao_dich INTEGER NOT NULL DEFAULT 0,
      da_khop INTEGER NOT NULL DEFAULT 0,
      cho_xu_ly INTEGER NOT NULL DEFAULT 0,
      bo_qua INTEGER NOT NULL DEFAULT 0,
      chi_tiet_json TEXT NOT NULL DEFAULT '[]'
    );
  `)

  // 23. Cham Cong (check-in / check-out)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS cham_cong (
      id TEXT PRIMARY KEY,
      nhan_vien_id TEXT NOT NULL,
      nhan_vien_ten TEXT NOT NULL,
      ngay TEXT NOT NULL,
      check_in TEXT,
      check_out TEXT,
      trang_thai TEXT NOT NULL DEFAULT 'chua_cham',
      di_muon INTEGER NOT NULL DEFAULT 0,
      ghi_chu TEXT
    );
  `)

  try { await db.exec('ALTER TABLE cham_cong ADD COLUMN anh_check_in TEXT;') } catch {}
  try { await db.exec('ALTER TABLE cham_cong ADD COLUMN anh_check_out TEXT;') } catch {}
  try { await db.exec('ALTER TABLE cham_cong ADD COLUMN so_gio_cong REAL DEFAULT 0;') } catch {}
  try { await db.exec('ALTER TABLE cham_cong ADD COLUMN ca TEXT;') } catch {}

  // 23b. Cap Bac Nhan Vien (khai báo mức lương 1 giờ & hoa hồng chuẩn)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS cap_bac_nhan_vien (
      id TEXT PRIMARY KEY,
      ma_cap_bac TEXT UNIQUE NOT NULL,
      ten_cap_bac TEXT NOT NULL,
      luong_theo_gio INTEGER NOT NULL DEFAULT 0,
      ty_le_hoa_hong REAL NOT NULL DEFAULT 0.10,
      mo_ta TEXT,
      thu_tu INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );
  `)

  const capBacCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM cap_bac_nhan_vien')
  if (!capBacCount || capBacCount.count === 0) {
    const defaultRanks = [
      { id: 'cb-master', ma_cap_bac: 'MASTER', ten_cap_bac: 'Thợ Chính (Master)', luong_theo_gio: 45000, ty_le_hoa_hong: 0.45, mo_ta: 'Thợ chính kỹ thuật cao, xử lý mẫu khó và hướng dẫn thợ phụ', thu_tu: 1 },
      { id: 'cb-pro', ma_cap_bac: 'PRO', ten_cap_bac: 'Thợ Lành nghề', luong_theo_gio: 35000, ty_le_hoa_hong: 0.40, mo_ta: 'Thợ cứng làm độc lập các dịch vụ chính đạt tiêu chuẩn salon', thu_tu: 2 },
      { id: 'cb-junior', ma_cap_bac: 'JUNIOR', ten_cap_bac: 'Thợ Phụ', luong_theo_gio: 25000, ty_le_hoa_hong: 0.35, mo_ta: 'Hỗ trợ dịch vụ, phụ việc, làm sạch móng và chăm sóc khách', thu_tu: 3 },
      { id: 'cb-trainee', ma_cap_bac: 'TRAINEE', ten_cap_bac: 'Học việc / Thử việc', luong_theo_gio: 20000, ty_le_hoa_hong: 0.20, mo_ta: 'Đang trong thời gian đào tạo nghề hoặc thử việc', thu_tu: 4 },
      { id: 'cb-letan', ma_cap_bac: 'LETAN', ten_cap_bac: 'Lễ tân / Thu ngân', luong_theo_gio: 30000, ty_le_hoa_hong: 0.10, mo_ta: 'Đón tiếp, chốt bill, thu ngân và chăm sóc khách', thu_tu: 5 },
    ]
    const stmtRank = await db.prepare('INSERT INTO cap_bac_nhan_vien (id, ma_cap_bac, ten_cap_bac, luong_theo_gio, ty_le_hoa_hong, mo_ta, thu_tu, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
    for (const r of defaultRanks) {
      await stmtRank.run(r.id, r.ma_cap_bac, r.ten_cap_bac, r.luong_theo_gio, r.ty_le_hoa_hong, r.mo_ta, r.thu_tu)
    }
    await stmtRank.finalize()
  }

  // 23c. Quy Tac KPI (khai báo các quy tắc thưởng KPI nhân viên)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS quy_tac_kpi (
      id TEXT PRIMARY KEY,
      ten_quy_tac TEXT NOT NULL,
      loai_tieu_chi TEXT NOT NULL,
      gia_tri_dieu_kien REAL NOT NULL DEFAULT 0,
      tien_thuong INTEGER NOT NULL DEFAULT 0,
      ap_dung_cap_bac_id TEXT,
      mo_ta TEXT,
      thu_tu INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );
  `)

  const kpiCount = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM quy_tac_kpi')
  if (!kpiCount || kpiCount.count === 0) {
    const defaultKpis = [
      { id: 'kpi-ds-1', ten_quy_tac: 'KPI Doanh số Bạc (15 triệu)', loai_tieu_chi: 'doanh_so', gia_tri_dieu_kien: 15000000, tien_thuong: 500000, ap_dung_cap_bac_id: 'all', mo_ta: 'Đạt mốc doanh số cá nhân từ 15.000.000đ trong tháng', thu_tu: 1 },
      { id: 'kpi-ds-2', ten_quy_tac: 'KPI Doanh số Vàng (25 triệu)', loai_tieu_chi: 'doanh_so', gia_tri_dieu_kien: 25000000, tien_thuong: 1000000, ap_dung_cap_bac_id: 'all', mo_ta: 'Đạt mốc doanh số cá nhân từ 25.000.000đ trong tháng', thu_tu: 2 },
      { id: 'kpi-ds-3', ten_quy_tac: 'KPI Doanh số Kim Cương (35 triệu)', loai_tieu_chi: 'doanh_so', gia_tri_dieu_kien: 35000000, tien_thuong: 2000000, ap_dung_cap_bac_id: 'all', mo_ta: 'Xuất sắc đạt mốc doanh số từ 35.000.000đ trong tháng', thu_tu: 3 },
      { id: 'kpi-gc-1', ten_quy_tac: 'KPI Chuyên cần Giờ làm (200 giờ)', loai_tieu_chi: 'gio_cong', gia_tri_dieu_kien: 200, tien_thuong: 500000, ap_dung_cap_bac_id: 'all', mo_ta: 'Làm việc chuyên cần đủ từ 200 giờ công thực tế trong tháng', thu_tu: 4 },
      { id: 'kpi-kh-1', ten_quy_tac: 'KPI Lượt khách phục vụ (80 lượt)', loai_tieu_chi: 'so_luot_khach', gia_tri_dieu_kien: 80, tien_thuong: 500000, ap_dung_cap_bac_id: 'all', mo_ta: 'Phục vụ từ 80 lượt dịch vụ khách hàng trong tháng', thu_tu: 5 },
    ]
    const stmtKpi = await db.prepare('INSERT INTO quy_tac_kpi (id, ten_quy_tac, loai_tieu_chi, gia_tri_dieu_kien, tien_thuong, ap_dung_cap_bac_id, mo_ta, thu_tu, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)')
    for (const k of defaultKpis) {
      await stmtKpi.run(k.id, k.ten_quy_tac, k.loai_tieu_chi, k.gia_tri_dieu_kien, k.tien_thuong, k.ap_dung_cap_bac_id, k.mo_ta, k.thu_tu)
    }
    await stmtKpi.finalize()
  }

  // Tự động gắn cấp bậc mặc định và lương giờ cho nhân viên nếu chưa có
  try {
    await db.run(`UPDATE nhan_vien SET cap_bac_id = 'cb-master', luong_theo_gio = 45000 WHERE (cap_bac_id IS NULL OR cap_bac_id = '') AND (bac_tho LIKE '%Master%' OR bac_tho LIKE '%Chính%');`)
    await db.run(`UPDATE nhan_vien SET cap_bac_id = 'cb-junior', luong_theo_gio = 25000 WHERE (cap_bac_id IS NULL OR cap_bac_id = '') AND bac_tho LIKE '%Phụ%';`)
    await db.run(`UPDATE nhan_vien SET cap_bac_id = 'cb-pro', luong_theo_gio = 35000 WHERE cap_bac_id IS NULL OR cap_bac_id = '';`)
  } catch {}

  // 24. Bao Cao Ve Sinh
  await db.exec(`
    CREATE TABLE IF NOT EXISTS bao_cao_ve_sinh (
      id TEXT PRIMARY KEY,
      ngay TEXT NOT NULL,
      nhan_vien_id TEXT NOT NULL,
      nhan_vien_ten TEXT NOT NULL,
      items_json TEXT NOT NULL DEFAULT '[]',
      ghi_chu TEXT,
      created_at TEXT NOT NULL
    );
  `)

  // 25. Phieu Kiem Ke
  await db.exec(`
    CREATE TABLE IF NOT EXISTS phieu_kiem_ke (
      id TEXT PRIMARY KEY,
      ngay_kiem_ke TEXT NOT NULL,
      nhan_vien_id TEXT NOT NULL,
      nhan_vien_ten TEXT NOT NULL,
      dong_json TEXT NOT NULL DEFAULT '[]',
      trang_thai TEXT NOT NULL DEFAULT 'da_xac_nhan',
      phieu_dieu_chinh_ids_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );
  `)

  // 26. Nhat Ky Hoat Dong (log nghiệp vụ hiển thị ở /admin/log)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS nhat_ky_hoat_dong (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      mo_ta TEXT NOT NULL,
      nguoi_thuc_hien TEXT NOT NULL,
      vai_tro TEXT NOT NULL,
      doi_tuong_id TEXT,
      created_at TEXT NOT NULL
    );
  `)

  // 27. Thong Bao
  await db.exec(`
    CREATE TABLE IF NOT EXISTS thong_bao (
      id TEXT PRIMARY KEY,
      nhan_vien_id TEXT NOT NULL,
      type TEXT NOT NULL,
      bill_id TEXT,
      customer_name TEXT,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `)

  // 28. He Thong Log (log kỹ thuật của mọi API — withLogging)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS he_thong_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      request_id TEXT NOT NULL,
      user_id TEXT,
      route TEXT NOT NULL,
      action TEXT NOT NULL,
      status TEXT NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      meta_json TEXT
    );
  `)

  // 29. Nhat Ky Thay Doi (audit lịch sử sửa bill)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS nhat_ky_thay_doi (
      id TEXT PRIMARY KEY,
      bang TEXT NOT NULL,
      ban_ghi_id TEXT NOT NULL,
      hanh_dong TEXT NOT NULL,
      du_lieu_cu TEXT,
      du_lieu_moi TEXT,
      nguoi_thuc_hien TEXT,
      thoi_gian TEXT NOT NULL
    );
  `)

  // 30. Chi Tieu & Mua Sam Chu Tiem (Không trừ quỹ két thu ngân)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS chi_tieu_chu_tiem (
      id TEXT PRIMARY KEY,
      loai TEXT NOT NULL, -- 'mua_vat_tu' | 'cap_quy_tiem' | 'chi_phi'
      so_tien INTEGER NOT NULL DEFAULT 0,
      ghi_chu TEXT,
      danh_muc_ten TEXT,
      hinh_thuc_thanh_toan TEXT DEFAULT 'chuyen_khoan',
      nguoi_nhan TEXT,
      ca_id TEXT,
      nhan_vien_nhan TEXT,
      nhan_vien_nhan_id TEXT,
      nguoi_chi TEXT NOT NULL DEFAULT 'Chủ tiệm',
      nguoi_chi_id TEXT,
      items_json TEXT,
      created_at TEXT NOT NULL
    );
  `)
  try { await db.exec('ALTER TABLE chi_tieu_chu_tiem ADD COLUMN danh_muc_ten TEXT;') } catch {}
  try { await db.exec("ALTER TABLE chi_tieu_chu_tiem ADD COLUMN hinh_thuc_thanh_toan TEXT DEFAULT 'chuyen_khoan';") } catch {}
  try { await db.exec('ALTER TABLE chi_tieu_chu_tiem ADD COLUMN nguoi_nhan TEXT;') } catch {}

  await db.exec(`
    CREATE INDEX IF NOT EXISTS idx_phieu_thu_chi_ca ON phieu_thu_chi (ca_id);
    CREATE INDEX IF NOT EXISTS idx_cham_cong_ngay ON cham_cong (ngay, nhan_vien_id);
    CREATE INDEX IF NOT EXISTS idx_phieu_kho_vat_tu ON phieu_kho (vat_tu_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_thong_bao_nv ON thong_bao (nhan_vien_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_he_thong_log_time ON he_thong_log (timestamp);
    CREATE INDEX IF NOT EXISTS idx_nhat_ky_thay_doi_ban_ghi ON nhat_ky_thay_doi (ban_ghi_id, thoi_gian);
    CREATE INDEX IF NOT EXISTS idx_bill_hinh_anh_bill ON bill_hinh_anh (bill_id);
    CREATE INDEX IF NOT EXISTS idx_bills_dieu_chinh ON bills (bill_dieu_chinh_cho_id);
    CREATE INDEX IF NOT EXISTS idx_chi_tieu_chu_created ON chi_tieu_chu_tiem (created_at);
  `)

  // 31. Danh Muc Chi Phi (Tự khai báo danh mục chi phí salon)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS danh_muc_chi_phi (
      id TEXT PRIMARY KEY,
      ma TEXT,
      ten TEXT NOT NULL,
      nhom TEXT NOT NULL DEFAULT 'van_hanh',
      mo_ta TEXT,
      thu_tu INTEGER NOT NULL DEFAULT 0,
      kich_hoat INTEGER NOT NULL DEFAULT 1,
      da_xoa INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_dm_chi_phi_active ON danh_muc_chi_phi (da_xoa, kich_hoat, thu_tu);
  `)

  const countDmChiPhi = await db.get<{ count: number }>('SELECT COUNT(*) as count FROM danh_muc_chi_phi WHERE da_xoa = 0')
  if (!countDmChiPhi || countDmChiPhi.count === 0) {
    const defaultDmChiPhi = [
      { id: 'cp-mat-bang', ma: 'CP_MAT_BANG', ten: 'Thuê mặt bằng salon', nhom: 'co_dinh', mo_ta: 'Tiền thuê địa điểm, mặt bằng kinh doanh hàng tháng', thu_tu: 1 },
      { id: 'cp-dien-nuoc', ma: 'CP_TIEN_ICH', ten: 'Điện, nước, internet', nhom: 'co_dinh', mo_ta: 'Hóa đơn tiền điện, nước sinh hoạt, mạng viễn thông', thu_tu: 2 },
      { id: 'cp-marketing', ma: 'CP_MARKETING', ten: 'Marketing & Quảng cáo (FB, TikTok)', nhom: 'bien_doi', mo_ta: 'Ngân sách chạy ads Facebook, TikTok, chụp ảnh mẫu', thu_tu: 3 },
      { id: 'cp-bao-tri', ma: 'CP_BAO_TRI', ten: 'Sửa chữa & Bảo trì thiết bị', nhom: 'van_hanh', mo_ta: 'Bảo trì máy mài, máy hơ gel, ghế làm móng, máy lạnh', thu_tu: 4 },
      { id: 'cp-tiep-khach', ma: 'CP_TIEP_KHACH', ten: 'Tiếp khách & Ngoại giao', nhom: 'van_hanh', mo_ta: 'Trà bánh, nước suối mời khách, tiếp đối tác salon', thu_tu: 5 },
      { id: 'cp-vpp', ma: 'CP_VPP', ten: 'Văn phòng phẩm & Dụng cụ phụ trợ', nhom: 'van_hanh', mo_ta: 'Giấy in bill, bút, túi đựng quà, bao bì', thu_tu: 6 },
      { id: 'cp-phuc-loi', ma: 'CP_PHUC_LOI', ten: 'Phúc lợi & Sinh hoạt nhân sự', nhom: 'nhan_su', mo_ta: 'Liên hoan, sinh nhật nhân viên, trà sữa tiệm', thu_tu: 7 },
      { id: 'cp-dao-tao', ma: 'CP_DAO_TAO', ten: 'Đào tạo & Nâng cao tay nghề', nhom: 'nhan_su', mo_ta: 'Khóa học nâng cao kỹ thuật vẽ móng, nối mi', thu_tu: 8 },
      { id: 'cp-cong-nghe', ma: 'CP_CONG_NGHE', ten: 'Phần mềm & Hạ tầng công nghệ', nhom: 'co_dinh', mo_ta: 'Chi phí phần mềm quản lý, tên miền, máy chủ', thu_tu: 9 },
      { id: 'cp-khac', ma: 'CP_KHAC', ten: 'Chi phí vận hành khác', nhom: 'khac', mo_ta: 'Các khoản chi phí phát sinh đột xuất khác', thu_tu: 10 },
    ]
    const stmtCp = await db.prepare(
      'INSERT INTO danh_muc_chi_phi (id, ma, ten, nhom, mo_ta, thu_tu, kich_hoat, da_xoa) VALUES (?, ?, ?, ?, ?, ?, 1, 0)'
    )
    for (const cp of defaultDmChiPhi) {
      await stmtCp.run(cp.id, cp.ma, cp.ten, cp.nhom, cp.mo_ta, cp.thu_tu)
    }
    await stmtCp.finalize()
  }

  // Tồn kho tính từ phiếu: vật tư có tồn mà chưa có phiếu → tạo phiếu "Số dư đầu kỳ"
  await dongBoSoDuDauKy(db)
}



