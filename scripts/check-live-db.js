const { Client } = require('ssh2');

const conn = new Client();
conn.on('ready', () => {
  console.log('✔ Connected to VPS');

  const cmd = `
    echo "=== NHOM DICH VU IN ACTIVE DB ==="
    sqlite3 /root/beauty/db/database.db "SELECT id, ten_nhom, da_xoa FROM nhom_dich_vu;"
    echo "=== DICH VU IN ACTIVE DB ==="
    sqlite3 /root/beauty/db/database.db "SELECT id, nhom_dich_vu_id, ten_dich_vu, gia_niem_yet, da_xoa FROM dich_vu LIMIT 10;"
  `;

  conn.exec(cmd, (err, stream) => {
    if (err) throw err;
    stream.on('close', (code) => {
      conn.end();
      process.exit(0);
    }).on('data', d => process.stdout.write(d))
    .stderr.on('data', d => process.stderr.write(d));
  });
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@'
});
