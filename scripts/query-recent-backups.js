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

  const backups = await execCmd('ls -1t /root/beauty_backups/database_*.db | head -n 10');
  const fileList = backups.out.split('\n').filter(Boolean);

  for (const f of fileList) {
    console.log(`\n==========================================`);
    console.log(`FILE: ${f}`);
    const groups = await execCmd(`sqlite3 "${f}" "SELECT id, ten_nhom, da_xoa FROM nhom_dich_vu;" 2>&1`);
    console.log('--- NHOM DICH VU ---');
    console.log(groups.out || groups.err);

    const services = await execCmd(`sqlite3 "${f}" "SELECT id, nhom_dich_vu_id, ten_dich_vu, gia_niem_yet, ty_le_hh, da_xoa FROM dich_vu;" 2>&1`);
    console.log('--- DICH VU ---');
    console.log(services.out || services.err);
  }

  conn.end();
  process.exit(0);
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@'
});
