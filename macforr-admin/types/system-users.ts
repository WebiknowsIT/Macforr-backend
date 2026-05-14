export type SystemUserRole = 'superadmin' | 'corporate_admin' | 'investor_admin' | 'admin' | 'support_manager'

export type SystemUserStatus = 'active' | 'inactive' | 'blocked' | 'suspended'

export type SystemUser = {
  id: string
  name: string
  email: string
  phone: string
  role: SystemUserRole
  status: SystemUserStatus
  created_at: string
  updated_at: string
}

export type SystemUsersListResponse = {
  success: boolean
  message: string
  data: {
    roles: SystemUserRole[]
    filters: {
      search: string
      role: SystemUserRole | null
      dateFrom: string | null
      dateTo: string | null
    }
    items: SystemUser[]
    pagination: {
      page: number
      limit: number
      total: number
    }
  }
}

export type SystemUserDetailsResponse = {
  success: boolean
  message: string
  data: SystemUser
}

export type SystemUserMutationPayload = {
  name: string
  email: string
  phone: string
  password?: string
  role: SystemUserRole
}

export type SystemUserMutationResponse = {
  success: boolean
  message: string
  data?: SystemUser
}
