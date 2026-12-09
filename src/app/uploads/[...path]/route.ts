import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const resolvedParams = await params
    const pathSegments = resolvedParams.path || []

    // Prevent directory traversal attacks
    const sanitizedSegments = pathSegments.map((s) => path.basename(s))
    if (sanitizedSegments.length === 0) {
      return new NextResponse('File Not Found', { status: 404 })
    }

    const filePath = path.join(process.cwd(), 'public', 'uploads', ...sanitizedSegments)

    if (!fs.existsSync(filePath)) {
      const altPath = path.join(process.cwd(), 'uploads', ...sanitizedSegments)
      if (fs.existsSync(altPath)) {
        const fileBuffer = fs.readFileSync(altPath)
        const ext = path.extname(altPath).toLowerCase()
        const contentType = MIME_MAP[ext] || 'application/octet-stream'
        return new NextResponse(fileBuffer, {
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        })
      }
      return new NextResponse('File Not Found', { status: 404 })
    }

    const fileBuffer = fs.readFileSync(filePath)
    const ext = path.extname(filePath).toLowerCase()
    const contentType = MIME_MAP[ext] || 'application/octet-stream'

    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch (err) {
    console.error('Error serving upload file:', err)
    return new NextResponse('Internal Error', { status: 500 })
  }
}
