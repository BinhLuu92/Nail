const { Client } = require('ssh2')

const conn = new Client()
conn.on('ready', () => {
  console.log('=== SEARCHING FOR BILL-0981 IN NEWEST BACKUPS ===')
  conn.exec(`
    for f in $(ls -r /root/beauty_backups/source_20260906_*.tar.gz); do
      rm -rf /tmp/check_db
      mkdir -p /tmp/check_db
      tar -zxf "$f" -C /tmp/check_db 2>/dev/null || true
      
      TARGET_FILE=""
      if [ -f "/tmp/check_db/db/database.db" ]; then
        TARGET_FILE="/tmp/check_db/db/database.db"
      elif [ -f "/tmp/check_db/./db/database.db" ]; then
        TARGET_FILE="/tmp/check_db/./db/database.db"
      fi

      if [ -n "$TARGET_FILE" ]; then
        cp "$TARGET_FILE" /root/beauty/db/database.db
        BILLS_INFO=$(docker exec beauty_app_9080 node -e "const sqlite3 = require('sqlite3'); const db = new sqlite3.Database('/app/db/database.db'); db.all('SELECT id, customer_name, created_at FROM bills', (e, r) => console.log(JSON.stringify(r)));" 2>/dev/null || echo "[]")
        echo "$f -> $BILLS_INFO"
        if [ "$BILLS_INFO" != "[]" ] && [ "$BILLS_INFO" != "" ]; then
          echo "SUCCESS! RESTORED WORKING DB FROM: $f"
          break
        fi
      fi
    done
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
