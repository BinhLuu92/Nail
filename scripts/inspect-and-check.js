const { Client } = require('ssh2');

const conn = new Client();
conn.on('ready', async () => {
  console.log('✔ Connected to VPS');

  const execCmd = (cmd) => new Promise((resolve) => {
    conn.exec(cmd, (err, stream) => {
      if (err) return resolve({ err: err.message });
      let out = '', errOut = '';
      stream.on('close', (code) => resolve({ code, out: out.trim(), err: errOut.trim() }))
            .on('data', data => out += data.toString())
            .stderr.on('data', data => errOut += data.toString());
    });
  });

  console.log('=== CHECK ALL DB BACKUPS IN /root/beauty_backups ===');
  const backups = await execCmd('ls -1t /root/beauty_backups/*.db 2>/dev/null');
  console.log(backups.out);

  const fileList = backups.out.split('\n').filter(Boolean);
  for (const f of fileList) {
    const res = await execCmd(`sqlite3 "${f}" "SELECT count(*) FROM nhom_dich_vu; SELECT count(*) FROM dich_vu; SELECT id, ten_nhom FROM nhom_dich_vu LIMIT 5; SELECT id, ten_dich_vu FROM dich_vu LIMIT 5;" 2>&1`);
    console.log(`\n--- Backup: ${f} ---`);
    console.log(res.out || res.err);
  }

  console.log('\n=== CHECK CURRENT DB IN CONTAINER & HOST ===');
  const currentDb = await execCmd('docker exec beauty_app_9080 sqlite3 /app/db/database.db "SELECT count(*) FROM nhom_dich_vu; SELECT count(*) FROM dich_vu; SELECT id, ten_nhom FROM nhom_dich_vu; SELECT id, ten_dich_vu FROM dich_vu;" 2>&1');
  console.log(currentDb.out || currentDb.err);

  conn.end();
  process.exit(0);
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@'
});
