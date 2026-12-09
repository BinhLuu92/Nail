const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

async function safeExec(db, sql) {
  try {
    await db.exec(sql);
  } catch (err) {
    // ignore if table or column doesn't exist
  }
}

async function cleanDb(dbPath) {
  console.log(`Cleaning database at: ${dbPath}`);
  const db = await open({ filename: dbPath, driver: sqlite3.Database });
  await db.exec('BEGIN TRANSACTION;');

  // 1. Delete all bills
  await safeExec(db, 'DELETE FROM bills;');

  // 2. Delete bill images metadata
  await safeExec(db, 'DELETE FROM bill_hinh_anh;');

  // 3. Delete change history for bills
  await safeExec(db, "DELETE FROM nhat_ky_thay_doi WHERE bang = 'bills';");

  // 4. Delete activity logs for bills
  await safeExec(db, "DELETE FROM nhat_ky_hoat_dong WHERE action IN ('TAO_BILL', 'SUA_BILL', 'XOA_BILL', 'HOAN_TIEN');");

  // 5. Delete bill-related notifications
  await safeExec(db, "DELETE FROM thong_bao WHERE bill_id IS NOT NULL OR message LIKE '%bill%' OR message LIKE '%hóa đơn%';");

  // 6. Reset vouchers used in bills
  await safeExec(db, 'UPDATE vouchers SET ngay_su_dung = NULL, bill_id = NULL WHERE bill_id IS NOT NULL;');

  // 7. Reset customer spending & visit count accumulated from test bills
  await safeExec(db, "UPDATE customers SET tong_chi_tieu = 0, so_lan_ghe = 1, hang_khach_hang = 'Đồng', lan_den_cuoi = NULL;");

  // 8. Delete test tip receipts
  await safeExec(db, "DELETE FROM phieu_thu_chi WHERE id = 'ptc-1791190686177' OR id = 'phieu-1' OR id = 'phieu-2' OR ly_do LIKE '%tip%';");

  // 9. Reset shift stats
  await safeExec(db, 'UPDATE ca_lam_viec SET tong_thu_tien_mat = 0, tong_chi_tien_mat = 0, tong_chuyen_khoan = 0, tong_the_vip = 0, so_bill = 0;');
  await safeExec(db, 'DELETE FROM cash_vouchers;');
  await safeExec(db, 'UPDATE shifts SET thu_tien_mat = 0, chi_tien_mat = 0, ton_thuc_te = ton_dau;');

  // 10. Reset bookings test status
  await safeExec(db, "UPDATE bookings SET status = 'AVAILABLE', current_customer_json = NULL, upcoming_booking_json = NULL;");

  await db.exec('COMMIT;');
  try {
    await db.run('VACUUM;');
  } catch {}

  const billCount = await db.get('SELECT count(*) as count FROM bills;');
  const imgCount = await db.get('SELECT count(*) as count FROM bill_hinh_anh;');
  const custCount = await db.get('SELECT count(*) as count FROM customers WHERE tong_chi_tieu > 0;');
  console.log(`Clean completed: bills=${billCount.count}, bill_images=${imgCount.count}, customers_with_spending=${custCount.count}`);
}

(async () => {
  const localDb = path.join(__dirname, '../db/database.db');
  await cleanDb(localDb);
})();
