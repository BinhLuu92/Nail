const { Client } = require('ssh2');

const conn = new Client();
conn.on('ready', () => {
  console.log('✔ Connected to VPS');

  const srcDb = '/root/beauty_backups/database_20261003_162323.db';
  const targetDb = '/root/beauty/db/database.db';

  const cmd = `
    sqlite3 "${srcDb}" ".dump nhom_dich_vu" > /tmp/nhom.sql
    sqlite3 "${srcDb}" ".dump dich_vu" > /tmp/dv.sql

    sqlite3 "${targetDb}" "DELETE FROM nhom_dich_vu; DELETE FROM dich_vu;"
    sqlite3 "${targetDb}" < /tmp/nhom.sql
    sqlite3 "${targetDb}" < /tmp/dv.sql

    rm -f /tmp/nhom.sql /tmp/dv.sql
    echo "=== RESTORE COMPLETE ==="
    sqlite3 "${targetDb}" "SELECT count(*) FROM nhom_dich_vu; SELECT count(*) FROM dich_vu;"
  `;

  conn.exec(cmd, (err, stream) => {
    if (err) {
      console.error(err);
      conn.end();
      return;
    }
    stream.on('close', (code) => {
      console.log('Exit code:', code);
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
