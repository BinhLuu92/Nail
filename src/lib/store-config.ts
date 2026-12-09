export interface StoreProfile {
  name: string
  phone: string
  address: string
  logoUrl?: string
  receiptNoteTitle?: string
  receiptFooterText?: string
}

export const DEFAULT_STORE_PROFILE: StoreProfile = {
  name: 'The Nail/ Lash Story',
  phone: '0866566819',
  address: '43 Quán Thánh, Thành phố Hà Nội',
  logoUrl: '',
  receiptNoteTitle: 'Mức độ hài lòng',
  receiptFooterText: 'Cảm ơn quý khách và hẹn gặp lại',
}

let cachedStoreProfile: StoreProfile = { ...DEFAULT_STORE_PROFILE }

export function getStoreProfile(): StoreProfile {
  return cachedStoreProfile
}

export function setCachedStoreProfile(profile: StoreProfile): void {
  cachedStoreProfile = { ...DEFAULT_STORE_PROFILE, ...profile }
}

export function saveStoreProfile(profile: Partial<StoreProfile>): StoreProfile {
  const updated = { ...cachedStoreProfile, ...profile }
  cachedStoreProfile = updated
  if (typeof window !== 'undefined') {
    fetch('/api/store-profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    }).then(() => {
      window.dispatchEvent(new Event('storage_store_profile_updated'))
    }).catch((err) => console.error('Failed to sync store profile to Server DB:', err))
  }
  return updated
}


