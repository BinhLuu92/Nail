const { Client } = require('ssh2')

const conn = new Client()
conn.on('ready', () => {
  console.log('=== SEARCHING FOR DATABASE IN VPS BACKUPS ===')
  conn.exec(`
    for f in /root/beauty_backups/source_*.tar.gz; do
      echo "Checking $f..."
      tar -ztvf "$f" | grep "database.db" || true
    done
  `, (err, stream) => {
    if (err) throw err
    let out = ''
    stream.on('close', (code, signal) => {
      console.log('BACKUP SEARCH RESULT:')
      console.log(out)
      conn.end()
    }).on('data', (data) => {
      out += data.toString()
    }).stderr.on('data', (data) => {
      console.error('STDERR:', data.toString())
    })
  })
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@'
})
