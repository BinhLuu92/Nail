import { createClient } from '@supabase/supabase-js'
import * as fs from 'fs'

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://beauty-crm.supabase.co'
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.mock'

const supabase = createClient(supabaseUrl, serviceRoleKey)

interface AccountSeed {
  email: string
  password: string
  ho_ten: string
  vai_tro: 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
  nhan_vien_id: string | null
}

const accounts: AccountSeed[] = [
  { email: 'admin@thestory.vn', password: 'Password123!', ho_ten: 'Admin', vai_tro: 'chu_tiem', nhan_vien_id: null },
  { email: 'letan@thestory.vn', password: 'Password123!', ho_ten: 'Lễ Tân', vai_tro: 'le_tan', nhan_vien_id: null },
  { email: 'ktv1@thestory.vn', password: 'Password123!', ho_ten: 'KTV Hoa', vai_tro: 'ky_thuat_vien', nhan_vien_id: 'nv-1' },
  { email: 'ktv2@thestory.vn', password: 'Password123!', ho_ten: 'KTV Mai', vai_tro: 'ky_thuat_vien', nhan_vien_id: 'nv-2' },
]

async function seedAuthUsers() {
  const report = { success: 0, errors: 0, errorIds: [] as string[] }

  for (const acc of accounts) {
    try {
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

      const { error: dbError } = await supabase.from('nguoi_dung').upsert({
        id: authUser.user.id,
        sdt: acc.email,
        ho_ten: acc.ho_ten,
        vai_tro: acc.vai_tro,
        nhan_vien_id: acc.nhan_vien_id
      }, { onConflict: 'id' })

      if (dbError) {
        report.errors++
        report.errorIds.push(acc.email)
        console.error(`DB insert failed: ${acc.email}`, dbError.message)
      } else {
        report.success++
      }
    } catch (err: unknown) {
      report.errors++
      report.errorIds.push(acc.email)
    }
  }

  const reportJson = JSON.stringify(report, null, 2)
  console.log(reportJson)
  fs.writeFileSync('seed-auth-report.json', reportJson)
}

seedAuthUsers()
