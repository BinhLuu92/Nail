import { getDb } from '@/lib/db'

export interface LogPayload {
  request_id: string
  user_id?: string | null
  route: string
  action: string
  status: 'SUCCESS' | 'ERROR' | 'WARN' | 'INFO'
  duration_ms: number
  error?: string | null
  meta?: Record<string, unknown> | null
}

// Giữ log kỹ thuật 30 ngày; dọn tối đa 1 lần/giờ
const LOG_RETENTION_DAYS = 30
const PRUNE_INTERVAL_MS = 60 * 60 * 1000
let lastPrunedAt = 0

export class Logger {
  private static formatJsonLog(payload: LogPayload & { timestamp: string }) {
    return JSON.stringify({
      timestamp: payload.timestamp,
      request_id: payload.request_id,
      user_id: payload.user_id || null,
      route: payload.route,
      action: payload.action,
      status: payload.status,
      duration_ms: payload.duration_ms,
      error: payload.error || null,
      meta: payload.meta || null,
    })
  }

  public static async log(payload: LogPayload) {
    const timestamp = new Date().toISOString()
    const logJson = this.formatJsonLog({ ...payload, timestamp })

    // 1. Console log for terminal / PM2
    console.log(logJson)

    // 2. Persist log entry into SQLite (he_thong_log)
    try {
      const db = await getDb()
      await db.run(
        `INSERT INTO he_thong_log (timestamp, request_id, user_id, route, action, status, duration_ms, error, meta_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          timestamp,
          payload.request_id,
          payload.user_id || null,
          payload.route,
          payload.action,
          payload.status,
          payload.duration_ms,
          payload.error || null,
          payload.meta ? JSON.stringify(payload.meta) : null,
        ]
      )

      if (Date.now() - lastPrunedAt > PRUNE_INTERVAL_MS) {
        lastPrunedAt = Date.now()
        const cutoff = new Date(Date.now() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString()
        await db.run('DELETE FROM he_thong_log WHERE timestamp < ?', [cutoff])
      }
    } catch (dbError) {
      console.error(
        JSON.stringify({
          timestamp,
          event: 'LOGGER_DB_FAIL',
          error: dbError instanceof Error ? dbError.stack : String(dbError),
        })
      )
    }
  }

  public static async info(payload: Omit<LogPayload, 'status'>) {
    await this.log({ ...payload, status: 'INFO' })
  }

  public static async warn(payload: Omit<LogPayload, 'status'>) {
    await this.log({ ...payload, status: 'WARN' })
  }

  public static async error(payload: Omit<LogPayload, 'status'>) {
    await this.log({ ...payload, status: 'ERROR' })
  }
}

/** Lấy id người dùng từ cookie phiên ths_current_user của request (nếu có) */
function getUserIdFromArgs(args: unknown[]): string | null {
  const req = args[0]
  if (!(req instanceof Request)) return null
  const cookieHeader = req.headers.get('cookie') || ''
  const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return null
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(match[1]))
    if (parsed && typeof parsed === 'object' && 'id' in parsed) {
      const id = (parsed as { id: unknown }).id
      return typeof id === 'string' ? id : null
    }
  } catch {}
  return null
}

/**
 * Higher-order helper wrapper to wrap Server Actions or API handlers with automatic logging & timing
 */
export function withLogging<TArgs extends unknown[], TResult>(
  route: string,
  actionName: string,
  handler: (requestId: string, ...args: TArgs) => Promise<TResult>
) {
  return async (...args: TArgs): Promise<TResult> => {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
    const startTime = performance.now()
    const userId = getUserIdFromArgs(args)

    try {
      const result = await handler(requestId, ...args)
      const durationMs = Math.round(performance.now() - startTime)

      await Logger.log({
        request_id: requestId,
        user_id: userId,
        route,
        action: actionName,
        status: 'SUCCESS',
        duration_ms: durationMs,
      })

      return result
    } catch (error) {
      const durationMs = Math.round(performance.now() - startTime)
      const stackError = error instanceof Error ? error.stack || error.message : String(error)

      await Logger.log({
        request_id: requestId,
        user_id: userId,
        route,
        action: actionName,
        status: 'ERROR',
        duration_ms: durationMs,
        error: stackError,
      })

      throw error
    }
  }
}
