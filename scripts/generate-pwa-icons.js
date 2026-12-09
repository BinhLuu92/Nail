const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

// Helper to generate minimal valid PNG buffer with brand color #0F172A & #D4AF37
function createBrandPng(width, height) {
  // We construct a valid PNG file
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  // IHDR chunk
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // color type: RGBA = 6, Truecolor = 2
  ihdr[10] = 0 // compression
  ihdr[11] = 0 // filter
  ihdr[12] = 0 // interlace

  const ihdrChunk = createChunk('IHDR', ihdr)

  // IDAT chunk with image data
  const rawData = []
  const cx = width / 2
  const cy = height / 2
  const rOuter = width * 0.42
  const rInner = width * 0.38

  for (let y = 0; y < height; y++) {
    rawData.push(0) // filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const dx = x - cx
      const dy = y - cy
      const dist = Math.sqrt(dx * dx + dy * dy)

      let r = 15, g = 23, b = 42 // Deep Slate #0F172A

      if (dist <= rOuter && dist >= rInner) {
        // Champagne Gold Ring #D4AF37
        r = 212; g = 175; b = 55
      } else if (dist < rInner) {
        // Inner Luxury Tint #1E293B
        r = 30; g = 41; b = 59
        // Add subtle gold 'L' logo pattern in center
        if ((x >= cx - width * 0.15 && x <= cx - width * 0.05 && y >= cy - height * 0.2 && y <= cy + height * 0.2) ||
            (x >= cx - width * 0.15 && x <= cx + width * 0.15 && y >= cy + height * 0.1 && y <= cy + height * 0.2)) {
          r = 212; g = 175; b = 55 // Gold #D4AF37
        }
      }

      rawData.push(r, g, b)
    }
  }

  const compressedData = zlib.deflateSync(Buffer.from(rawData), { level: 9 })
  const idatChunk = createChunk('IDAT', compressedData)

  // IEND chunk
  const iendChunk = createChunk('IEND', Buffer.alloc(0))

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk])
}

function createChunk(type, data) {
  const len = data.length
  const buf = Buffer.alloc(4 + 4 + len + 4)
  buf.writeUInt32BE(len, 0)
  buf.write(type, 4)
  data.copy(buf, 8)
  const crc = crc32(buf.subarray(4, 4 + 4 + len))
  buf.writeUInt32BE(crc >>> 0, 4 + 4 + len)
  return buf
}

// Standard CRC32 calculation for PNG chunks
function crc32(buf) {
  let crc = -1
  for (let i = 0; i < buf.length; i++) {
    let code = buf[i]
    for (let j = 0; j < 8; j++) {
      crc = (crc & 1) ? (0xEDB88320 ^ (crc >>> 1)) : (crc >>> 1)
      code >>= 1
    }
  }
  return crc ^ -1
}

const publicDir = path.join(__dirname, '../public')

// Generate icon-192.png (192x192)
const icon192 = createBrandPng(192, 192)
fs.writeFileSync(path.join(publicDir, 'icon-192.png'), icon192)
console.log(`✔ Generated icon-192.png (${(icon192.length / 1024).toFixed(1)} KB)`)

// Generate icon-512.png (512x512)
const icon512 = createBrandPng(512, 512)
fs.writeFileSync(path.join(publicDir, 'icon-512.png'), icon512)
console.log(`✔ Generated icon-512.png (${(icon512.length / 1024).toFixed(1)} KB)`)

// Generate favicon.ico (32x32)
const favicon = createBrandPng(32, 32)
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), favicon)
console.log(`✔ Generated favicon.ico (${(favicon.length / 1024).toFixed(1)} KB)`)
