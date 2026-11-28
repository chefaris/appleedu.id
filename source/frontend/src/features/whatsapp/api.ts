import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'

export interface WhatsAppSchoolConfig {
  name: string
  whatsapp_gateway_provider: 'manual_direct' | 'fonnte' | 'wablas' | 'custom'
  has_token: boolean
  whatsapp_gateway_endpoint?: string | null
  token_preview?: string | null
}

export interface WhatsAppTemplate {
  id: string
  title: string
  body: string
}

export interface WhatsAppClassGroup {
  id: number
  name: string
  grade_level?: number
}

export interface WhatsAppOptionsResponse {
  school: WhatsAppSchoolConfig
  class_groups: WhatsAppClassGroup[]
  templates: WhatsAppTemplate[]
}

export interface WhatsAppRecipient {
  student_id: number
  student_name: string
  parent_name: string
  phone: string | null
  formatted_phone: string | null
  has_valid_phone: boolean
}

export interface WhatsAppRecipientsResponse {
  class_group_id: number
  total_students: number
  valid_phones_count: number
  recipients: WhatsAppRecipient[]
}

export interface WhatsAppSendResult {
  log_id: number
  student_name: string
  recipient_phone: string
  status: string
  wa_link: string
}

export interface WhatsAppSendResponse {
  message: string
  total_processed: number
  delivery_mode: string
  results: WhatsAppSendResult[]
}

export interface WhatsAppLogItem {
  id: number
  sender_name: string
  recipient_name: string
  recipient_phone: string
  message_type: string
  message_body: string
  delivery_mode: string
  status: string
  created_at: string
  time_ago: string
}

export const whatsappApi = {
  getOptions: async (): Promise<WhatsAppOptionsResponse> => {
    return apiRequest<WhatsAppOptionsResponse>('/whatsapp/options')
  },

  getRecipients: async (classGroupId: number, filterType?: string, referenceId?: number): Promise<WhatsAppRecipientsResponse> => {
    const q = new URLSearchParams({ class_group_id: String(classGroupId) })
    if (filterType) q.set('filter_type', filterType)
    if (referenceId) q.set('reference_id', String(referenceId))
    return apiRequest<WhatsAppRecipientsResponse>(`/whatsapp/recipients?${q.toString()}`)
  },

  sendBroadcast: async (payload: {
    recipients: Array<{ student_name: string; parent_name?: string; phone: string }>
    message_type: string
    message_body: string
    reference_type?: string
    reference_id?: number
  }): Promise<WhatsAppSendResponse> => {
    await ensureCsrfCookie()
    return apiRequest<WhatsAppSendResponse>('/whatsapp/send', {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
    })
  },

  getLogs: async (): Promise<{ logs: WhatsAppLogItem[] }> => {
    return apiRequest<{ logs: WhatsAppLogItem[] }>('/whatsapp/logs')
  },

  updateSettings: async (payload: {
    provider: 'manual_direct' | 'fonnte' | 'wablas' | 'custom'
    token?: string
    endpoint?: string
  }) => {
    await ensureCsrfCookie()
    return apiRequest<{ message: string; provider: string }>('/whatsapp/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
