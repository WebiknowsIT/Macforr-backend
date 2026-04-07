'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, BriefcaseBusiness } from 'lucide-react'
import toast from 'react-hot-toast'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { loginAdmin } from '@/services/admin-api/auth'

export default function Login() {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const response = await loginAdmin({ identifier, password })
      toast.success(response.message || 'Login successful')
      router.replace('/dashboard')
      router.refresh()
    } catch (loginError) {
      const message =
        loginError instanceof Error
          ? loginError.message
          : 'Unable to sign in right now.'

      setError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.18),_transparent_28%),radial-gradient(circle_at_bottom_right,_rgba(14,165,233,0.18),_transparent_30%),linear-gradient(135deg,_#f8fbff_0%,_#eef4ff_45%,_#f7f4ee_100%)] px-4 py-10 text-slate-900 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-8rem] top-16 h-56 w-56 rounded-full bg-blue-300/25 blur-3xl" />
        <div className="absolute right-[-6rem] top-1/3 h-72 w-72 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 h-48 w-48 rounded-full bg-amber-200/30 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-6xl items-center justify-center">
        <section className="mx-auto w-full max-w-md">
          <Card className="overflow-hidden rounded-[2rem] border-white/70 bg-white/82 shadow-[0_24px_70px_rgba(15,23,42,0.16)] backdrop-blur-xl">
            <CardHeader className="space-y-4 px-7 pt-7 sm:px-8 sm:pt-8">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-slate-900 p-3 text-white shadow-lg shadow-slate-900/20">
                  <BriefcaseBusiness className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    Welcome back
                  </p>
                  <CardTitle className="text-3xl font-semibold tracking-tight text-slate-950">
                    Sign in
                  </CardTitle>
                </div>
              </div>

              <CardDescription className="text-sm leading-6 text-slate-600">
                Enter your admin credentials to continue to the dashboard.
              </CardDescription>
            </CardHeader>

            <CardContent className="px-7 pb-7 sm:px-8 sm:pb-8">
              <form className="space-y-5" onSubmit={handleLogin}>
                <div className="grid gap-2">
                  <Label htmlFor="email" className="text-slate-700">
                    Email address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={identifier}
                    onChange={(event) => {
                      setIdentifier(event.target.value)
                      if (error) setError('')
                    }}
                    className="h-12 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-500/30"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="password" className="text-slate-700">
                    Password
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      if (error) setError('')
                    }}
                    className="h-12 rounded-xl border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:ring-blue-500/30"
                    disabled={isSubmitting}
                  />
                </div>

                {error ? (
                  <p className="text-sm font-medium text-rose-600">{error}</p>
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  className="h-12 w-full rounded-xl bg-slate-950 text-base font-medium text-white shadow-lg shadow-slate-900/15 transition hover:bg-slate-800"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Signing in...' : 'Log In'}
                  <ArrowRight className="size-4" />
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  )
}
