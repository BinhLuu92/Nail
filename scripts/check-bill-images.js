const { Client } = require('ssh2')

const conn = new Client()
conn.on('ready', () => {
  console.log('Testing image URL curl after deployment...')
  conn.exec(
    'curl -i "http://localhost:9080/uploads/BILL-0984/485d9b10-ef61-4e26-9bda-5c9301364fe9.jpg"',
    (err, stream) => {
      if (err) throw err
      let out = ''
      stream.on('data', (d) => (out += d.toString()))
      stream.stderr.on('data', (d) => (out += d.toString()))
      stream.on('close', () => {
        console.log('=== CURL TEST RESULT ===\n', out.substring(0, 400))
        conn.end()
      })
    }
  )
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@',
})
