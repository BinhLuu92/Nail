const { Client } = require('ssh2')

const conn = new Client()
conn.on('ready', () => {
  console.log('Connected to VPS...')
  conn.exec('docker ps --filter "publish=9080" --format "{{.Names}}"', (err, stream) => {
    if (err) throw err
    let container = ''
    stream.on('data', (d) => (container += d.toString()))
    stream.on('close', () => {
      container = container.trim() || 'beauty-app'
      console.log('Container name:', container)
      conn.exec(`docker logs ${container} --tail 100`, (err2, stream2) => {
        if (err2) throw err2
        let logs = ''
        stream2.on('data', (d) => (logs += d.toString()))
        stream2.stderr.on('data', (d) => (logs += d.toString()))
        stream2.on('close', () => {
          console.log('=== DOCKER LOGS (TAIL 100) ===\n', logs)
          conn.end()
        })
      })
    })
  })
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@',
})
