const { Client } = require('ssh2')

const conn = new Client()
conn.on('ready', () => {
  console.log('=== RESTORING DATABASE FROM BACKUP ===')
  conn.exec(`
    cd /tmp
    tar -zxf /root/beauty_backups/source_20260906_134013.tar.gz ./db/database.db
    cp /tmp/db/database.db /root/beauty/db/database.db
    docker restart beauty_app_9080
    echo "RESTORE SUCCESSFUL!"
  `, (err, stream) => {
    if (err) throw err
    let out = ''
    stream.on('close', (code, signal) => {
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
