const { Client } = require('ssh2');

const conn = new Client();
conn.on('ready', () => {
  console.log('✔ Connected to VPS');

  const cmd = `
    cp /root/beauty_backups/database_20261003_162323.db /root/beauty/db/database.db
    chmod 666 /root/beauty/db/database.db
    docker restart beauty_app_9080
    echo "=== RESTARTED CONTAINER WITH RESTORED DB ==="
  `;

  conn.exec(cmd, (err, stream) => {
    if (err) throw err;
    stream.on('close', (code) => {
      console.log('Done with code:', code);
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
