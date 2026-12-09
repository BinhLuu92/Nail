const { Client } = require('ssh2');

const conn = new Client();
console.log('Connecting to VPS...');

conn.on('ready', () => {
  console.log('✔ Connected to VPS successfully');

  conn.exec('docker ps -a', (err, stream) => {
    if (err) {
      console.error('Exec error:', err);
      conn.end();
      return;
    }
    let out = '';
    stream.on('close', (code) => {
      console.log('=== DOCKER PS OUTPUT ===');
      console.log(out);
      
      // Now check curl 9080
      conn.exec('curl -sI http://localhost:9080 || true', (err2, stream2) => {
        let out2 = '';
        stream2.on('close', () => {
          console.log('=== CURL PORT 9080 ===');
          console.log(out2);

          // Get container logs for running container on port 9080 or any docker container
          conn.exec('docker ps -q | xargs -r docker logs --tail 50 2>&1', (err3, stream3) => {
            let out3 = '';
            stream3.on('close', () => {
              console.log('=== CONTAINER LOGS ===');
              console.log(out3);
              conn.end();
              process.exit(0);
            }).on('data', d => out3 += d.toString());
          });
        }).on('data', d => out2 += d.toString());
      });
    }).on('data', d => out += d.toString());
  });
}).on('error', (err) => {
  console.error('SSH Connection Error:', err);
  process.exit(1);
}).connect({
  host: '43.228.215.11',
  port: 22,
  username: 'root',
  password: 'Nganha98@',
  readyTimeout: 10000
});
