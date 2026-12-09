# Spec: Xử lý Blocking Issues & Vấn đề tồn đọng

> **TheStory CRM — Gửi Dev Antigravity**
> Ngày: 22/08/2026 | Ưu tiên: **BLOCKING — phải fix TRƯỚC khi deploy production**
> Các issue này vi phạm CLAUDE.md và gây rủi ro bảo mật / dữ liệu thật.

---

## Trạng thái re-audit (22/08/2026)

| # | Issue gốc (CLAUDE.md §14) | Trạng thái | Ghi chú |
|---|---------------------------|-----------|---------|
| 1 | Kết nối Supabase thật | ✅ Cấu trúc OK | client.ts/server.ts kiểm tra placeholder, middleware redirect /config-error. Chỉ cần set env vars |
| 2 | Chuyển auth sang Supabase Auth | ❌ **CHƯA LÀM** | Login vẫn dùng localStorage (`getStoredAccounts`) |
| 3 | Sửa RLS USING(true) | ✅ ĐÃ SỬA | Tất cả 10 migrations dùng `current_user_role()`, không còn USING(true) |
| 4 | withLogging() cho API routes | ✅ ĐÃ SỬA | 9/9 API routes đều có withLogging() |
| 5 | Zod validation | ✅ ĐÃ SỬA | 9/9 API routes đều có .parse() |
| 6 | Sửa `any` | ⚠️ **CÒN NHIỀU** | ~50+ chỗ trong .ts và .tsx |
| 7 | Sinh lại database.types.ts | ⚠️ **VIẾT TAY** | Có thêm bảng mới nhưng vẫn viết tay, chưa gen từ Supabase |
| 8 | Check quyền /bao-cao | ❌ **CHƯA LÀM** | Không có check vai_tro, currentUser nào trong bao-cao/page.tsx |

**Thêm vấn đề mới phát hiện:**

| # | Issue | Mức độ |
|---|-------|--------|
| 9 | Login page vẫn dùng hardcoded accounts từ localStorage, password plaintext | **BLOCKING** |
| 10 | `as any` tràn lan trong API routes do database.types.ts thiếu bảng | **HIGH** |
| 11 | Migration DOWN chỉ có dạng comment, chưa tách file riêng | **MEDIUM** |
| 12 | Middleware bypass auth cho tất cả /api/* routes | **HIGH** |

---

## TASK 1: Chuyển Auth sang Supabase Auth (BLOCKING)

### Vấn đề hiện tại
[login/page.tsx](src/app/login/page.tsx) dùng:
```typescript
const accounts = getStoredAccounts()  // đọc localStorage
const target = accounts.find(acc => acc.ten_dang_nhap === username && acc.mat_khau === password)
setCurrentUser(target)  // lưu localStorage
```
- Password lưu plaintext trong localStorage
- Bất kỳ ai mở DevTools → Application → localStorage → thấy hết password
- Không có session expiry, không có token refresh
- Middleware check Supabase Auth nhưng login page bypass hoàn toàn

### Cần làm

#### A. Tạo Supabase Auth users

Chạy script seed (1 lần) để tạo auth users trên Supabase tương ứng với accounts hiện tại:

**File:** `scripts/seed-auth-users.ts`

```typescript
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!  // service role, KHÔNG phải anon key
)

interface AccountSeed {
  email: string
  password: string
  ho_ten: string
  vai_tro: 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
  nhan_vien_id: string | null
}

const accounts: AccountSeed[] = [
  { email: 'admin@thestory.vn', password: '<<CHỦ_TIỆM_SET_PASSWORD>>', ho_ten: 'Admin', vai_tro: 'chu_tiem', nhan_vien_id: null },
  { email: 'letan@thestory.vn', password: '<<CHỦ_TIỆM_SET_PASSWORD>>', ho_ten: 'Lễ Tân', vai_tro: 'le_tan', nhan_vien_id: null },
  // Thêm KTV theo danh sách thực tế
]

async function seedAuthUsers() {
  const report = { success: 0, errors: 0, errorIds: [] as string[] }

  for (const acc of accounts) {
    // 1. Create Auth user
    const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
      email: acc.email,
      password: acc.password,
      email_confirm: true
    })

    if (authError || !authUser.user) {
      report.errors++
      report.errorIds.push(acc.email)
      console.error(`Failed: ${acc.email}`, authError?.message)
      continue
    }

    // 2. Insert/update nguoi_dung with auth user ID
    const { error: dbError } = await supabase.from('nguoi_dung').upsert({
      id: authUser.user.id,
      ten_dang_nhap: acc.email,
      ho_ten: acc.ho_ten,
      vai_tro: acc.vai_tro,
      nhan_vien_id: acc.nhan_vien_id,
      is_active: 1
    }, { onConflict: 'id' })

    if (dbError) {
      report.errors++
      report.errorIds.push(acc.email)
      console.error(`DB insert failed: ${acc.email}`, dbError.message)
    } else {
      report.success++
    }
  }

  // Rule 4.5: batch script phải xuất report JSON
  const reportJson = JSON.stringify(report, null, 2)
  console.log(reportJson)
  await Bun.write('seed-auth-report.json', reportJson)
}

seedAuthUsers()
```

#### B. Viết lại login page

**File:** `src/app/login/page.tsx`

```typescript
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg(null)

    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      })

      if (error) {
        setErrorMsg('Tên đăng nhập hoặc mật khẩu không chính xác!')
        setLoading(false)
        return
      }

      // Middleware sẽ handle redirect dựa trên role
      router.push('/')
      router.refresh()
    } catch {
      setErrorMsg('Lỗi kết nối. Vui lòng thử lại.')
      setLoading(false)
    }
  }

  // ... giữ nguyên phần JSX/UI, chỉ đổi input labels:
  // "Tên đăng nhập" → "Email"
  // Xóa default value 'admin' / '123456'
}
```

#### C. Xóa hàm auth cũ trong bill-store.ts

Xóa hoặc deprecate các hàm sau trong `src/lib/bill-store.ts`:
- `getStoredAccounts()`
- `saveStoredAccounts()`
- `getCurrentUser()` → thay bằng hook mới
- `setCurrentUser()` → không cần nữa

**File mới:** `src/hooks/useCurrentUser.ts`

```typescript
'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { VaiTroEnum } from '@/types/database.types'

interface CurrentUser {
  id: string
  email: string
  ho_ten: string
  vai_tro: VaiTroEnum
  nhan_vien_id: string | null
}

export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    async function fetchUser() {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) {
        setUser(null)
        setLoading(false)
        return
      }

      const { data: profile } = await supabase
        .from('nguoi_dung')
        .select('ho_ten, vai_tro, nhan_vien_id')
        .eq('id', authUser.id)
        .single()

      setUser({
        id: authUser.id,
        email: authUser.email || '',
        ho_ten: profile?.ho_ten || '',
        vai_tro: (profile?.vai_tro as VaiTroEnum) || 'ky_thuat_vien',
        nhan_vien_id: profile?.nhan_vien_id || null
      })
      setLoading(false)
    }

    fetchUser()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      fetchUser()
    })

    return () => subscription.unsubscribe()
  }, [])

  return { user, loading }
}
```

#### D. Thêm logout

```typescript
async function handleLogout() {
  const supabase = createClient()
  await supabase.auth.signOut()
  router.push('/login')
}
```

#### E. Cập nhật tất cả page dùng `getCurrentUser()`

Tìm và thay thế tất cả `getCurrentUser()` (từ bill-store) bằng `useCurrentUser()` hook:

```bash
# Tìm tất cả file dùng getCurrentUser
grep -r "getCurrentUser" src/ --include="*.tsx" --include="*.ts" -l
```

Mỗi file: import hook, thay `const currentUser = getCurrentUser()` bằng `const { user: currentUser, loading } = useCurrentUser()`.

#### F. Sửa middleware cho /api/* routes

**File:** `src/middleware.ts` line 54

Hiện tại: `/api/*` routes được bypass auth:
```typescript
if (!user && path !== '/login' && path !== '/api/accounts' && !path.startsWith('/api/')) {
```

Sửa thành: chỉ bypass `/api/auth/*` (callback routes):
```typescript
if (!user && path !== '/login' && !path.startsWith('/api/auth/')) {
  // redirect to login
}
```

### Test
- Đăng nhập bằng email + password → thành công → redirect về trang chủ
- Đăng nhập sai password → hiện lỗi, không vào được
- Mở DevTools → localStorage → KHÔNG CÒN password plaintext
- Refresh page → vẫn đăng nhập (session persist qua cookie)
- Logout → redirect về /login, không truy cập được trang khác
- KTV đăng nhập → chỉ vào được /doanh-so-ca-nhan, /bill/cua-toi, /cham-cong (của mình)
- Gọi trực tiếp /api/bills bằng fetch không có auth → bị chặn (401)

---

## TASK 2: Xóa `any` — 50+ chỗ vi phạm Rule 6.1

### Nguyên nhân gốc
Phần lớn `as any` trong API routes là do `database.types.ts` viết tay, thiếu bảng mới (`phieu_kiem_ke`, `lich_ca`, `don_nghi_phep`, `phien_doi_chieu`, `giao_dich_ngan_hang`, `vouchers`, `permissions`). Khi Supabase client không nhận type → dev ép `as any` để bypass.

### Cần làm

#### A. Sinh lại database.types.ts từ Supabase (khi đã có project thật)

```bash
npx supabase gen types typescript --project-id <PROJECT_ID> > src/types/database.types.ts
```

Nếu chưa có Supabase project: viết tay bổ sung các bảng thiếu vào `Database.public.Tables`:

```typescript
// Thêm vào src/types/database.types.ts → Database.public.Tables

phieu_kiem_ke: {
  Row: {
    id: string
    ngay_kiem_ke: string
    nhan_vien_id: string
    trang_thai: 'dang_kiem' | 'da_xac_nhan'
    created_at: string
  }
  Insert: {
    id?: string
    ngay_kiem_ke?: string
    nhan_vien_id: string
    trang_thai?: 'dang_kiem' | 'da_xac_nhan'
    created_at?: string
  }
  Update: {
    ngay_kiem_ke?: string
    nhan_vien_id?: string
    trang_thai?: 'dang_kiem' | 'da_xac_nhan'
  }
}

phieu_kiem_ke_dong: {
  Row: {
    id: string
    phieu_kiem_ke_id: string
    vat_tu_id: string
    ton_ly_thuyet: number
    ton_thuc_te: number
    chenh_lech: number
    ly_do: string | null
  }
  Insert: {
    id?: string
    phieu_kiem_ke_id: string
    vat_tu_id: string
    ton_ly_thuyet: number
    ton_thuc_te: number
    chenh_lech: number
    ly_do?: string | null
  }
  Update: {
    ton_thuc_te?: number
    chenh_lech?: number
    ly_do?: string | null
  }
}

lich_ca: {
  Row: {
    id: string
    nhan_vien_id: string
    ngay: string
    ca: 'sang' | 'chieu' | 'ca_dai' | 'nghi'
    gio_bat_dau: string
    gio_ket_thuc: string
    ghi_chu: string | null
    created_at: string
  }
  Insert: {
    id?: string
    nhan_vien_id: string
    ngay: string
    ca?: 'sang' | 'chieu' | 'ca_dai' | 'nghi'
    gio_bat_dau?: string
    gio_ket_thuc?: string
    ghi_chu?: string | null
  }
  Update: {
    ca?: 'sang' | 'chieu' | 'ca_dai' | 'nghi'
    gio_bat_dau?: string
    gio_ket_thuc?: string
    ghi_chu?: string | null
  }
}

don_nghi_phep: {
  Row: {
    id: string
    nhan_vien_id: string
    loai: 'nghi_phep' | 'doi_ca'
    ngay_ap_dung: string
    ly_do: string
    doi_voi_nv_id: string | null
    trang_thai: 'cho_duyet' | 'da_duyet' | 'tu_choi'
    nguoi_duyet_id: string | null
    ly_do_tu_choi: string | null
    created_at: string
    updated_at: string
  }
  Insert: {
    id?: string
    nhan_vien_id: string
    loai: 'nghi_phep' | 'doi_ca'
    ngay_ap_dung: string
    ly_do: string
    doi_voi_nv_id?: string | null
    trang_thai?: 'cho_duyet' | 'da_duyet' | 'tu_choi'
    nguoi_duyet_id?: string | null
    ly_do_tu_choi?: string | null
  }
  Update: {
    trang_thai?: 'cho_duyet' | 'da_duyet' | 'tu_choi'
    nguoi_duyet_id?: string | null
    ly_do_tu_choi?: string | null
    updated_at?: string
  }
}

phien_doi_chieu: {
  Row: {
    id: string
    ten_file: string
    ngay_import: string
    tong_giao_dich: number
    da_khop: number
    cho_xu_ly: number
    bo_qua: number
    created_at: string
  }
  Insert: {
    id?: string
    ten_file: string
    tong_giao_dich?: number
    da_khop?: number
    cho_xu_ly?: number
    bo_qua?: number
  }
  Update: {
    da_khop?: number
    cho_xu_ly?: number
    bo_qua?: number
  }
}

giao_dich_ngan_hang: {
  Row: {
    id: string
    phien_doi_chieu_id: string | null
    ngay: string
    so_tien: number
    noi_dung: string | null
    nguon: string | null
    bill_id: string | null
    trang_thai: 'da_khop' | 'cho_xu_ly' | 'bo_qua'
    khop_tu_dong: boolean
    ghi_chu: string | null
    created_at: string
  }
  Insert: {
    id?: string
    phien_doi_chieu_id?: string | null
    ngay: string
    so_tien: number
    noi_dung?: string | null
    nguon?: string | null
    bill_id?: string | null
    trang_thai?: 'da_khop' | 'cho_xu_ly' | 'bo_qua'
    khop_tu_dong?: boolean
    ghi_chu?: string | null
  }
  Update: {
    bill_id?: string | null
    trang_thai?: 'da_khop' | 'cho_xu_ly' | 'bo_qua'
    ghi_chu?: string | null
  }
}

vouchers: {
  Row: {
    id: string
    ma: string
    gia_tri: number
    ngay_phat_hanh: string
    ngay_su_dung: string | null
    bill_id: string | null
    created_at: string
  }
  Insert: {
    id?: string
    ma: string
    gia_tri: number
    ngay_phat_hanh: string
    ngay_su_dung?: string | null
    bill_id?: string | null
  }
  Update: {
    ngay_su_dung?: string | null
    bill_id?: string | null
  }
}

permissions: {
  Row: {
    id: string
    vai_tro: 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
    xem_bao_cao_tong: number
    xem_doanh_so_ca_nhan: number
    tao_su_bill: number
    dien_thong_tin_hoan_tien: number
    xoa_bill: number
    xem_log_he_thong: number
  }
  Insert: {
    id?: string
    vai_tro: 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
    xem_bao_cao_tong?: number
    xem_doanh_so_ca_nhan?: number
    tao_su_bill?: number
    dien_thong_tin_hoan_tien?: number
    xoa_bill?: number
    xem_log_he_thong?: number
  }
  Update: {
    xem_bao_cao_tong?: number
    xem_doanh_so_ca_nhan?: number
    tao_su_bill?: number
    dien_thong_tin_hoan_tien?: number
    xoa_bill?: number
    xem_log_he_thong?: number
  }
}
```

#### B. Sau khi có types đầy đủ, xóa `as any`

Danh sách file cần sửa (ưu tiên API routes trước):

**API routes (.ts) — 40+ chỗ:**
- `api/bills/route.ts` — 8 chỗ `as any`
- `api/inventory/route.ts` — 12 chỗ `as any`
- `api/inventory/kiem-ke/route.ts` — 7 chỗ `as any`
- `api/leave/route.ts` — 8 chỗ `as any`
- `api/accounts/route.ts` — 1 chỗ `as any`
- `api/permissions/route.ts` — 2 chỗ `as any`
- `api/schedule/route.ts` — 1 chỗ `as any`
- `api/vouchers/route.ts` — 1 chỗ `as any`
- `lib/logger.ts` — 1 chỗ `as any`
- `lib/bill-store.ts` — 2 chỗ `as any`

Pattern sửa: khi database.types.ts có đủ bảng, Supabase client tự infer type:
```typescript
// TRƯỚC (sai):
const { data } = await (supabase.from('lich_ca') as any).upsert(...)
const id = (data as any).id

// SAU (đúng):
const { data } = await supabase.from('lich_ca').upsert(...)
const id = data?.id  // type-safe, không cần cast
```

**Frontend (.tsx) — 20+ chỗ:**

| File | Chỗ dùng `any` | Cách sửa |
|------|----------------|----------|
| `bill/page.tsx:223` | `useState<any[]>()` cho auditEntries | Tạo interface `AuditEntry` |
| `bill/page.tsx:303` | `localStorage.getItem('currentRole') as any` | Dùng `useCurrentUser()` hook (Task 1) |
| `bill/page.tsx:484` | `value: any` trong handler | Type cụ thể cho event value |
| `bill/page.tsx:590,699` | `{} as any` khi tạo bill object | Dùng `Partial<BillData>` hoặc builder |
| `bill/tao/page.tsx` | Tương tự bill/page.tsx | Sửa song song |
| `bao-cao/page.tsx:145,155,212` | `(g as any).hoa_hong` | Thêm `hoa_hong` vào ServiceGroup interface (đã có trong bill-store?) |
| `sidebar.tsx:126,144,156` | `icon: any` | Dùng `LucideIcon` type từ lucide-react |
| `bottom-nav.tsx:24` | `icon: any` | Tương tự sidebar |
| `doanh-so-ca-nhan/page.tsx:38,54,97,98,108` | Nhiều `as any` | Type đúng cho role, event, group fields |
| `admin/tai-khoan/page.tsx:228` | `e.target.value as any` | Cast thành `VaiTroEnum` |
| `cham-cong/page.tsx:817,1004` | `e.target.value as any` | Cast thành union type cụ thể |
| `app-shell.tsx:78,79,83,117` | `(window as any).deferredPrompt` | Declare global type cho BeforeInstallPromptEvent |

#### C. Interface AuditEntry cho audit log

```typescript
// Thêm vào bill-store.ts hoặc types riêng
export interface AuditEntry {
  id: string
  ten_bang: string
  ban_ghi_id: string
  hanh_dong: 'INSERT' | 'UPDATE' | 'DELETE'
  du_lieu_cu: Record<string, unknown> | null
  du_lieu_moi: Record<string, unknown> | null
  thoi_gian: string
  nhan_vien_id: string | null
  nhan_vien?: { ho_ten: string } | null
}
```

#### D. Type cho PWA install prompt

```typescript
// src/types/global.d.ts
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent
  }
  interface Window {
    deferredPrompt?: BeforeInstallPromptEvent
  }
}
```

### Test
```bash
npx tsc --noEmit
# PHẢI pass sạch, 0 errors
```

---

## TASK 3: Check quyền /bao-cao (BLOCKING)

### Vấn đề
`src/app/bao-cao/page.tsx` không check `vai_tro` — bất kỳ ai truy cập URL trực tiếp đều xem được báo cáo tài chính.

Middleware ĐÃ chặn KTV và Lễ tân truy cập `/bao-cao` (line 78, 90). Nhưng đây là SSR middleware — nếu user đã có session và gọi client-side navigation, cần double-check ở component level.

### Cần làm

Thêm check role ở đầu component (defense in depth):

```typescript
// src/app/bao-cao/page.tsx — thêm vào đầu component

// Sau khi có useCurrentUser() hook (Task 1):
const { user: currentUser, loading } = useCurrentUser()

if (loading) return <LoadingSpinner />

if (!currentUser || currentUser.vai_tro !== 'chu_tiem') {
  return (
    <div className="p-8 text-center">
      <h2 className="text-lg font-bold text-red-600">Không có quyền truy cập</h2>
      <p className="text-sm text-zinc-500 mt-2">Chỉ chủ tiệm mới xem được báo cáo tài chính.</p>
    </div>
  )
}
```

### Test
- Đăng nhập KTV → navigate trực tiếp đến `/bao-cao` → bị redirect (middleware) HOẶC hiện "Không có quyền"
- Đăng nhập Lễ tân → tương tự
- Đăng nhập Chủ tiệm → hiện báo cáo bình thường

---

## TASK 4: Middleware phải chặn API routes chưa auth

### Vấn đề
`src/middleware.ts` line 54:
```typescript
!path.startsWith('/api/')  // bypass TẤT CẢ api routes
```
Nghĩa là bất kỳ ai gọi `GET /api/bills` hoặc `POST /api/leave` mà không đăng nhập vẫn được phép. RLS ở DB sẽ chặn nếu Supabase client dùng token, nhưng hiện tại nhiều query dùng anon key → RLS function `current_user_role()` trả về NULL → có thể bị lọt.

### Cần làm

```typescript
// src/middleware.ts — line 54
// TRƯỚC:
if (!user && path !== '/login' && path !== '/api/accounts' && !path.startsWith('/api/')) {

// SAU:
const publicApiRoutes = ['/api/auth/callback']
const isPublicApi = publicApiRoutes.some(route => path.startsWith(route))

if (!user && path !== '/login' && !isPublicApi) {
  const url = request.nextUrl.clone()
  if (path.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  url.pathname = '/login'
  return NextResponse.redirect(url)
}
```

### Test
- Gọi `curl http://localhost:3000/api/bills` không có cookie → 401 JSON
- Gọi `curl http://localhost:3000/api/bills` có cookie hợp lệ → 200 data

---

## TASK 5: Sinh lại database.types.ts

### Vấn đề
File hiện tại viết tay, thiếu 7+ bảng mới. Đây là nguyên nhân gốc của ~40 chỗ `as any` trong API routes.

### Cần làm

**Option A (có Supabase project):**
```bash
npx supabase gen types typescript --project-id <PROJECT_ID> > src/types/database.types.ts
```

**Option B (chưa có project — tạm thời):**
Bổ sung tất cả bảng thiếu vào file hiện tại theo format ở Task 2 section A. Phải cover:
- `phieu_kiem_ke` + `phieu_kiem_ke_dong`
- `lich_ca`
- `don_nghi_phep`
- `phien_doi_chieu` + `giao_dich_ngan_hang`
- `vouchers`
- `permissions`
- `he_thong_log` (kiểm tra đã có chưa)

Đồng thời thêm cột mới vào bảng cũ:
- `khach_hang` → thêm `so_lan_ghe: number`, `ngay_tao: string`
- `bill` → thêm `images: string[] | null`, `image_note: string | null`

### Test
```bash
npx tsc --noEmit
# Sau khi bổ sung types + xóa as any → phải pass sạch
```

---

## TASK 6: Migration DOWN phải executable

### Vấn đề
Tất cả 10 migrations có `-- DOWN` nhưng chỉ là comment block. Không chạy được rollback.

### Cần làm

Tạo file DOWN riêng cho mỗi migration:

```
supabase/migrations/
  00001_he_thong_log_and_audit.sql          (UP)
  00001_he_thong_log_and_audit.down.sql     (DOWN - tạo mới)
  00002_danh_muc_and_nhan_vien.sql          (UP)
  00002_danh_muc_and_nhan_vien.down.sql     (DOWN - tạo mới)
  ...
```

Mỗi file `.down.sql`: copy nội dung từ block `-- DOWN` trong file gốc, bỏ comment prefix `--`:

Ví dụ `00009_p1_missing_features.down.sql`:
```sql
DROP TABLE IF EXISTS don_nghi_phep;
DROP TABLE IF EXISTS lich_ca;
DROP TABLE IF EXISTS phieu_kiem_ke_dong;
DROP TABLE IF EXISTS phieu_kiem_ke;
```

Ví dụ `00010_p2_missing_features.down.sql`:
```sql
DROP TABLE IF EXISTS giao_dich_ngan_hang;
DROP TABLE IF EXISTS phien_doi_chieu;
ALTER TABLE bill DROP COLUMN IF EXISTS image_note;
ALTER TABLE bill DROP COLUMN IF EXISTS images;
ALTER TABLE khach_hang DROP COLUMN IF EXISTS ngay_tao;
ALTER TABLE khach_hang DROP COLUMN IF EXISTS so_lan_ghe;
```

---

## Thứ tự thực hiện bắt buộc

```
PHASE 0 — Foundation (phải xong trước khi test bất kỳ thứ gì trên Supabase thật):
  Task 5: Sinh lại database.types.ts        ← unblock Task 2
  Task 6: Migration DOWN files              ← độc lập, làm song song

PHASE 1 — Auth (BLOCKING cho production):
  Task 1: Chuyển auth sang Supabase Auth    ← lớn nhất, cần test kỹ
  Task 4: Middleware chặn API               ← làm cùng Task 1

PHASE 2 — Cleanup:
  Task 2: Xóa `any`                         ← sau Task 5 (cần types đầy đủ)
  Task 3: Check quyền /bao-cao              ← sau Task 1 (cần useCurrentUser hook)

GATE: npx tsc --noEmit phải pass sạch trước khi merge bất kỳ PR nào.
```

---

## Checklist nghiệm thu cuối cùng

- [ ] Login qua Supabase Auth, không còn password plaintext trong localStorage
- [ ] `npx tsc --noEmit` pass sạch — 0 errors, 0 chỗ `any`
- [ ] `/api/*` trả 401 nếu không có auth cookie
- [ ] `/bao-cao` chặn KTV và Lễ tân ở cả middleware LẪN component
- [ ] `database.types.ts` cover tất cả 20+ bảng
- [ ] 10 file `.down.sql` rollback executable
- [ ] `getCurrentUser()` từ localStorage đã bị xóa, thay bằng `useCurrentUser()` hook
- [ ] Tất cả 9 API routes vẫn hoạt động sau khi chuyển auth
