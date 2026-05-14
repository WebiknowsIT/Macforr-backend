export type AdminRole =
  | 'superadmin'
  | 'admin'
  | 'support_manager'
  | 'corporate'
  | 'investor'

export type AdminStatus = 'active' | 'inactive' | 'blocked' | 'suspended'

export type AdminSessionUser = {
  id: string
  name: string
  email: string
  phone: string
  role: AdminRole
  status: AdminStatus
  referralCode: string | null
  referredByUserId: string | null
}

export type AdminLoginPayload = {
  accessToken: string
  refreshToken: string
  user: AdminSessionUser
}

export type AdminAuthResponse = {
  success: boolean
  message: string
}

export type AdminSessionResponse = AdminAuthResponse & {
  user: AdminSessionUser | null
}

export type AdminLoginResponse = AdminAuthResponse & {
  user: AdminSessionUser
}
