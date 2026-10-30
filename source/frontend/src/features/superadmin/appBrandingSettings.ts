export interface AppBrandingSettings {
  companyName: string
  appName: string
  appSubtitle: string
  badgeText: string
  logoType: 'default' | 'custom'
  customLogoUrl: string
}

export const defaultAppBrandingSettings: AppBrandingSettings = {
  companyName: 'PT. APPLEWIFI SELALU LANCAR',
  appName: 'appleEdu',
  appSubtitle: 'CONTROL PLANE',
  badgeText: 'ae',
  logoType: 'default',
  customLogoUrl: '',
}

const STORAGE_KEY = 'appleedu_superadmin_branding_settings'

export function getAppBrandingSettings(): AppBrandingSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultAppBrandingSettings
    return { ...defaultAppBrandingSettings, ...JSON.parse(raw) }
  } catch {
    return defaultAppBrandingSettings
  }
}

export function saveAppBrandingSettings(settings: AppBrandingSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    window.dispatchEvent(new Event('appleedu_branding_updated'))
  } catch (err) {
    console.error('Failed to save app branding settings', err)
  }
}

export function resetAppBrandingSettings(): AppBrandingSettings {
  try {
    localStorage.removeItem(STORAGE_KEY)
    window.dispatchEvent(new Event('appleedu_branding_updated'))
  } catch {
    // ignore
  }
  return defaultAppBrandingSettings
}
