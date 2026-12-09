const { Client } = require('ssh2')

const conn = new Client()
conn.on('ready', () => {
  console.log('=== CHECKING RECENT BILLS IN VPS SQLITE ===')
  conn.exec(`docker exec beauty_app_9080 node -e "const sqlite3 = require('sqlite3'); const db = new sqlite3.Database('/app/db/database.db'); db.all('SELECT * FROM bills', (err, rows) => { console.log('BILLS IN DB:', JSON.stringify(rows, null, 2)); });"`, (err, stream) => {
    if (err) throw err
    let out = ''
    stream.on('close', (code, signal) => {
      console.log('QUERY RESULT:')
      console.log(out || '(No bills found)')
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
