export type Permission = {
  id: string
  name: string
  key?: string
  code?: string
  description?: string | null
}

export type Role = {
  id: string
  name: string
  description?: string | null
}

export type UserOverrideEffect = 'allow' | 'deny'

export type UserOverride = {
  permission: string
  effect: UserOverrideEffect
}

export type ApiEnvelope<T> = {
  success: boolean
  message: string
  data: T
}
