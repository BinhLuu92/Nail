const { Client } = require('ssh2')
const fs = require('fs')
const path = require('path')
const os = require('os')
const { execSync } = require('child_process')

const VPS_HOST = '45.119.83.244'
const VPS_PORT = 22
const VPS_USER = 'root'
const VPS_PASS = 'Nganha98@'
const CONTAINER_PORT = 9080

// Generate timestamp YYYYMMDD_HHmmss
const now = new Date()
const pad = (n) => String(n).padStart(2, '0')
const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`

let baseVersion = 'v2.14.0'
try {
  const versionFilePath = path.join(__dirname, '../src/lib/version.ts')
  const content = fs.readFileSync(versionFilePath, 'utf-8')
  const match = content.match(/APP_VERSION\s*=\s*'([^'-]+)/)
  if (match && match[1]) {
    baseVersion = match[1]
  }
} catch (e) {}

const VERSION = `${baseVersion}-${timestamp}`

console.log(`=== LUMIÈRE BEAUTY VPS DEPLOYMENT ===`)
console.log(`Version: ${VERSION}`)
console.log(`Host: ${VPS_HOST}:${VPS_PORT} (Container Port: ${CONTAINER_PORT})`)

const conn = new Client()

function runCommand(conn, cmd) {
  return new Promise((resolve, reject) => {
    conn.exec(cmd, (err, stream) => {
      if (err) return reject(err)
      let output = ''
      let errorOutput = ''

      stream.on('close', (code, signal) => {
        if (code !== 0) {
          console.warn(`[WARN] Command "${cmd}" exited with code ${code}: ${errorOutput}`)
        }
        resolve({ code, output: output.trim(), error: errorOutput.trim() })
      })

      stream.on('data', (data) => {
        output += data.toString()
        process.stdout.write(data)
      })

      stream.stderr.on('data', (data) => {
        errorOutput += data.toString()
        process.stderr.write(data)
      })
    })
  })
}

function uploadFile(conn, localPath, remotePath) {
  return new Promise((resolve, reject) => {
    conn.sftp((err, sftp) => {
      if (err) return reject(err)
      console.log(`Uploading ${localPath} -> ${remotePath}...`)
      sftp.fastPut(localPath, remotePath, (fastPutErr) => {
        if (!fastPutErr) {
          console.log(`Upload complete!`)
          return resolve()
        }
        console.warn(`[WARN] fastPut failed (${fastPutErr.message}), trying stream upload...`)
        const readStream = fs.createReadStream(localPath)
        const writeStream = sftp.createWriteStream(remotePath)
        writeStream.on('close', () => {
          console.log(`Stream upload complete!`)
          resolve()
        })
        writeStream.on('error', (streamErr) => reject(streamErr))
        readStream.pipe(writeStream)
      })
    })
  })
}

conn.on('ready', async () => {
  console.log('✔ Connected to VPS successfully.')

  try {
    // 1. Locate project directory on VPS
    console.log('\n--- STEP 1: Finding project directory on VPS ---')
    const findRes = await runCommand(conn, 'docker ps --filter "publish=9080" --format "{{.Names}}" || true')
    const containerName = findRes.output.split('\n')[0] || 'beauty-app'
    console.log(`Active Container on port 9080: ${containerName}`)

    const inspectRes = await runCommand(conn, `docker inspect ${containerName} --format '{{range .Mounts}}{{.Source}}:{{.Destination}}{{"\\n"}}{{end}}' || true`)
    console.log(`Container mounts:\n${inspectRes.output}`)

    // Detect target directory on VPS from active container mount if available
    let targetDir = '/root/beauty'
    const firstMount = inspectRes.output.split('\n').find(l => l.includes(':'))
    if (firstMount) {
      const src = firstMount.split(':')[0]
      if (src.includes('/beauty')) {
        targetDir = src.substring(0, src.indexOf('/beauty') + '/beauty'.length)
      }
    }
    const backupDir = `${path.dirname(targetDir)}/beauty_backups`
    console.log(`Target directory on VPS: ${targetDir}`)
    console.log(`Backup directory on VPS: ${backupDir}`)

    await runCommand(conn, `mkdir -p ${targetDir} ${backupDir}`)

    // 2. Backup SQLite Database
    console.log('\n--- STEP 2: Backing up SQLite Database ---')
    const dbBackupFile = `${backupDir}/database_${timestamp}.db`
    await runCommand(conn, `
      if [ -f "${targetDir}/db/database.db" ]; then
        cp "${targetDir}/db/database.db" "${dbBackupFile}"
        echo "SQLite backup created at ${dbBackupFile}"
      elif [ -f "${targetDir}/db/beauty.db" ]; then
        cp "${targetDir}/db/beauty.db" "${dbBackupFile}"
        echo "SQLite backup created at ${dbBackupFile}"
      elif [ -f "${targetDir}/beauty.db" ]; then
        cp "${targetDir}/beauty.db" "${dbBackupFile}"
        echo "SQLite backup created at ${dbBackupFile}"
      elif [ -f "${targetDir}/prisma/dev.db" ]; then
        cp "${targetDir}/prisma/dev.db" "${dbBackupFile}"
        echo "SQLite backup created at ${dbBackupFile}"
      else
        echo "No existing SQLite database file found to back up."
      fi
    `)

    // 3. Backup Source Code on VPS
    console.log('\n--- STEP 3: Backing up current source code on VPS ---')
    const srcBackupFile = `${backupDir}/source_${timestamp}.tar.gz`
    await runCommand(conn, `
      if [ -d "${targetDir}" ] && [ "$(ls -A ${targetDir})" ]; then
        tar --exclude=node_modules --exclude=.next --exclude=.git --exclude=deploy.tar.gz -czf "${srcBackupFile}" -C "${targetDir}" . || true
        echo "Source backup created at ${srcBackupFile}"
      else
        echo "Project directory is empty, skipping source backup."
      fi
    `)

    // 4. Pack local workspace
    console.log('\n--- STEP 4: Syncing version file & docker-compose.yml & Packing local workspace ---')
    const versionFilePath = path.join(__dirname, '../src/lib/version.ts')
    const versionFileContent = `export const APP_VERSION = '${VERSION}'\n`
    fs.writeFileSync(versionFilePath, versionFileContent, 'utf-8')
    console.log(`✔ Updated src/lib/version.ts to ${VERSION}`)

    const composePath = path.join(__dirname, '../docker-compose.yml')
    if (fs.existsSync(composePath)) {
      let composeContent = fs.readFileSync(composePath, 'utf-8')
      composeContent = composeContent.replace(/NEXT_PUBLIC_APP_VERSION=v[^\s\n]+/g, `NEXT_PUBLIC_APP_VERSION=${VERSION}`)
      composeContent = composeContent.replace(/NEXT_PUBLIC_APP_TIMESTAMP=[^\s\n]+/g, `NEXT_PUBLIC_APP_TIMESTAMP=${timestamp}`)
      fs.writeFileSync(composePath, composeContent, 'utf-8')
      console.log(`✔ Updated docker-compose.yml build args to ${VERSION}`)
    }

    const localArchive = path.join(os.tmpdir(), `deploy_${timestamp}.tar.gz`)
    const rootDir = path.join(__dirname, '..')

    if (fs.existsSync(localArchive)) fs.unlinkSync(localArchive)
    console.log(`Creating ${localArchive}...`)
    execSync(`tar --exclude=node_modules --exclude=.next --exclude=.git --exclude=db --exclude=*.db --exclude=*.sqlite --exclude=.tmp.drivedownload --exclude=.tmp.driveupload --exclude=deploy.tar.gz --exclude=update.tar.gz -czf "${localArchive}" -C "${rootDir}" .`, { stdio: 'inherit', cwd: rootDir })
    await new Promise((r) => setTimeout(r, 1000))

    // 5. Upload local archive to VPS
    console.log('\n--- STEP 5: Uploading code package to VPS ---')
    const remoteArchive = `/tmp/deploy_${timestamp}.tar.gz`
    await uploadFile(conn, localArchive, remoteArchive)

    // 6. Unpack & Deploy on VPS
    console.log('\n--- STEP 6: Deploying code & restarting Docker container ---')
    await runCommand(conn, `
      tar --exclude=db -xzf "${remoteArchive}" -C "${targetDir}"
      rm -f "${remoteArchive}"
    `)

    // Check if Dockerfile / docker-compose.yml exists
    await runCommand(conn, `
      cd "${targetDir}"
      chmod -R 777 db || true
      chmod -R 777 public/uploads || true
      if [ -f "docker-compose.yml" ]; then
        echo "Building and restarting Docker Compose service on port ${CONTAINER_PORT}..."
        docker rm -f beauty_app_9080 || true
        docker compose down --remove-orphans || true
        if ! docker compose up -d --build; then
          echo "Docker build failed, clearing build cache and retrying with --no-cache..."
          docker builder prune -af || true
          docker compose build --no-cache
          docker compose up -d
        fi
      elif [ -f "Dockerfile" ]; then
        echo "Building Docker container..."
        if ! docker build -t beauty-app:latest .; then
          echo "Docker build failed, retrying with --no-cache..."
          docker builder prune -f || true
          docker build --no-cache -t beauty-app:latest .
        fi
        docker stop beauty-container || true
        docker rm beauty-container || true
        docker run -d --name beauty-container -p ${CONTAINER_PORT}:9080 beauty-app:latest
      else
        echo "No Dockerfile or docker-compose.yml found in root!"
      fi
    `)

    // 7. Verify deployment
    console.log('\n--- STEP 7: Verifying container health on port 9080 ---')
    await new Promise((r) => setTimeout(r, 3000))
    const verifyRes = await runCommand(conn, `curl -I -m 5 http://localhost:${CONTAINER_PORT} || docker ps`)
    console.log(`\nVerification Response:\n${verifyRes.output}`)

    if (!verifyRes.output.includes('HTTP/') && !verifyRes.output.includes('307') && !verifyRes.output.includes('200')) {
      throw new Error(`Health check failed on port ${CONTAINER_PORT}: container is not responding!`)
    }

    // Cleanup local archive
    if (fs.existsSync(localArchive)) fs.unlinkSync(localArchive)

    console.log(`\n==================================================`)
    console.log(`SUCCESS! Version ${VERSION} deployed to VPS port ${CONTAINER_PORT}`)
    console.log(`==================================================`)
    conn.end()
    process.exit(0)
  } catch (err) {
    console.error('\n❌ DEPLOYMENT FAILED:', err)
    conn.end()
    process.exit(1)
  }
}).connect({
  host: VPS_HOST,
  port: VPS_PORT,
  username: VPS_USER,
  password: VPS_PASS,
  readyTimeout: 60000,
  keepaliveInterval: 10000,
  keepaliveCountMax: 5
})
