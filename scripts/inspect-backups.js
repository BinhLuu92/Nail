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

  console.log('=== LIST BACKUP DB FILES ===');
  const ls = await execCmd('ls -la /root/beauty_backups/*.db /root/beauty/db/*.db /root/beauty/*.db 2>/dev/null');
  console.log(ls.out || ls.err);

  console.log('\n=== CHECK ACTIVE DB SERVICE TABLES ===');
  const checkActive = await execCmd('sqlite3 /root/beauty/db/database.db "SELECT count(*) FROM dich_vu; SELECT count(*) FROM nhom_dich_vu;" 2>&1');
  console.log('Active DB Services count:', checkActive.out || checkActive.err);

  console.log('\n=== CHECK BACKUP DBs SERVICE COUNTS ===');
  const checkBackups = await execCmd(`
    for f in /root/beauty_backups/*.db; do
      if [ -f "$f" ]; then
        c_dv=$(sqlite3 "$f" "SELECT count(*) FROM dich_vu;" 2>/dev/null || echo "error")
        c_nhom=$(sqlite3 "$f" "SELECT count(*) FROM nhom_dich_vu;" 2>/dev/null || echo "error")
        echo "$f -> dich_vu: $c_dv, nhom_dich_vu: $c_nhom"
      fi
    done
  `);
  console.log(checkBackups.out || checkBackups.err);

  conn.end();
  process.exit(0);
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@'
});
