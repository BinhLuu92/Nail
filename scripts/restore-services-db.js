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

  console.log('--- FINDING BACKUP WITH HIGHEST SERVICE COUNT ---');
  const findBackup = await execCmd(`
    best_file=""
    max_count=0
    for f in /root/beauty_backups/*.db; do
      if [ -f "$f" ]; then
        c=$(sqlite3 "$f" "SELECT count(*) FROM dich_vu;" 2>/dev/null || echo 0)
        if [ "$c" -gt "$max_count" ]; then
          max_count=$c
          best_file=$f
        fi
      fi
    done
    echo "BEST_FILE=$best_file"
    echo "MAX_COUNT=$max_count"
  `);
  console.log(findBackup.out);

  const match = findBackup.out.match(/BEST_FILE=(.+)/);
  const bestFile = match ? match[1].trim() : '';

  if (bestFile) {
    console.log(`\n--- RESTORING SERVICES AND GROUPS FROM ${bestFile} ---`);
    
    // Dump nhom_dich_vu and dich_vu from bestFile and import into current active DB /root/beauty/db/database.db
    const restoreCmd = await execCmd(`
      sqlite3 "${bestFile}" ".dump nhom_dich_vu" > /tmp/nhom.sql
      sqlite3 "${bestFile}" ".dump dich_vu" > /tmp/dv.sql

      sqlite3 /root/beauty/db/database.db "DELETE FROM nhom_dich_vu; DELETE FROM dich_vu;"
      sqlite3 /root/beauty/db/database.db < /tmp/nhom.sql
      sqlite3 /root/beauty/db/database.db < /tmp/dv.sql

      rm -f /tmp/nhom.sql /tmp/dv.sql
      echo "Restored successfully into /root/beauty/db/database.db"
    `);
    console.log(restoreCmd.out || restoreCmd.err);

    // Verify current count in /root/beauty/db/database.db
    const verify = await execCmd('sqlite3 /root/beauty/db/database.db "SELECT count(*) FROM nhom_dich_vu; SELECT count(*) FROM dich_vu;"');
    console.log('\n--- VERIFICATION IN ACTIVE DB ---');
    console.log('Groups count & Services count:\n' + verify.out);
  } else {
    console.error('No backup file with services found!');
  }

  conn.end();
  process.exit(0);
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@'
});
