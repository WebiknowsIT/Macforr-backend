import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from '@/lib/auth'

export default async function Home() {
  const cookieStore = await cookies()
  const token =
    cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ||
    cookieStore.get(REFRESH_TOKEN_COOKIE)?.value

  redirect(token ? '/dashboard' : '/login')
}
