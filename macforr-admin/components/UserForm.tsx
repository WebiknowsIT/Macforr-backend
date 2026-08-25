'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'

import {
  createSystemUser,
  getSystemUser,
  updateSystemUser,
} from '@/services/admin-api/system-users'
import type { SystemUser, SystemUserRole } from '@/types/system-users'
import { Button } from '@/components/ui/button'
import { PageLoader } from '@/components/ui/page-loader'
import { useMinimumLoading } from '@/hooks/use-minimum-loading'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const createUserSchema = z
  .object({
    name: z.string().trim().min(3, 'Name must be at least 3 characters.'),
    email: z.email('Enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .min(10, 'Phone number must be at least 10 digits.')
      .regex(/^[0-9+\-\s()]+$/, 'Use only numbers and phone symbols.'),
    role: z.enum([
      'superadmin',
      'admin',
      'support_manager',
      'corporate_admin',
      'investor_admin',
    ]),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  })

const editUserSchema = z
  .object({
    name: z.string().trim().min(3, 'Name must be at least 3 characters.'),
    email: z.email('Enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .min(10, 'Phone number must be at least 10 digits.')
      .regex(/^[0-9+\-\s()]+$/, 'Use only numbers and phone symbols.'),
    role: z.enum([
      'superadmin',
      'admin',
      'support_manager',
      'corporate_admin',
      'investor_admin',
    ]),
    password: z.string(),
    confirmPassword: z.string(),
  })
  .superRefine((data, context) => {
    const password = data.password.trim()
    const confirmPassword = data.confirmPassword.trim()

    if (!password && !confirmPassword) {
      return
    }

    if (password.length < 8) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message: 'Password must be at least 8 characters.',
      })
    }

    if (password !== confirmPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Passwords do not match.',
      })
    }
  })

type CreateUserValues = z.infer<typeof createUserSchema>
type EditUserValues = z.infer<typeof editUserSchema>
type UserFormValues = CreateUserValues | EditUserValues

type UserFormProps = {
  mode: 'create' | 'edit'
  userId?: string
}

const roleOptions: Array<{ value: SystemUserRole; label: string }> = [
  { value: 'superadmin', label: 'Super Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'corporate_admin', label: 'Corporate Admin' },
  { value: 'investor_admin', label: 'Investor Admin' },
  { value: 'support_manager', label: 'Support Manager' },
]

function getDefaultValues(mode: 'create' | 'edit', user?: SystemUser): UserFormValues {
  return {
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    role: user?.role ?? 'admin',
    password: '',
    confirmPassword: '',
  } satisfies UserFormValues
}

function normalizeSystemUser(payload: unknown): SystemUser | null {
  if (!payload || typeof payload !== 'object') {
    return null
  }

  const source = payload as Record<string, unknown>
  const candidate = (source.user ?? source) as Record<string, unknown>

  const id = String(candidate.id ?? '')
  const name = String(candidate.name ?? '')
  const email = String(candidate.email ?? '')
  const phone = String(candidate.phone ?? candidate.phone_number ?? '')
  const role = candidate.role as SystemUserRole | undefined

  if (!id || !name || !email || !phone || !role) {
    return null
  }

  return {
    id,
    name,
    email,
    phone,
    role,
    status: (candidate.status as SystemUser['status']) ?? 'active',
    created_at: String(candidate.created_at ?? new Date().toISOString()),
    updated_at: String(candidate.updated_at ?? new Date().toISOString()),
  }
}

export default function UserForm({ mode, userId }: UserFormProps) {
  const router = useRouter()
  const isEdit = mode === 'edit'
  const [isLoadingUser, setIsLoadingUser] = useState(isEdit)
  const showLoader = useMinimumLoading(isLoadingUser)

  const form = useForm<UserFormValues>({
    resolver: zodResolver(isEdit ? editUserSchema : createUserSchema),
    defaultValues: getDefaultValues(mode),
  })

  useEffect(() => {
    if (!isEdit || !userId) {
      return
    }

    let active = true

    getSystemUser(userId)
      .then((response) => {
        if (!active) {
          return
        }

        const normalizedUser = normalizeSystemUser(response.data)
        if (!normalizedUser) {
          throw new Error('Received invalid user details from API.')
        }

        form.reset(getDefaultValues('edit', normalizedUser))
      })
      .catch((error) => {
        if (!active) {
          return
        }

        toast.error(
          error instanceof Error ? error.message : 'Unable to load user details.'
        )
        router.replace('/user')
      })
      .finally(() => {
        if (active) {
          setIsLoadingUser(false)
        }
      })

    return () => {
      active = false
    }
  }, [form, isEdit, router, userId])

  const isSubmitting = form.formState.isSubmitting

  const onSubmit = async (values: UserFormValues) => {
    try {
      if (isEdit && userId) {
        await updateSystemUser(userId, {
          name: values.name,
          email: values.email,
          phone: values.phone,
          role: values.role,
          ...(values.password.trim() ? { password: values.password.trim() } : {}),
        })

        toast.success('User updated successfully.')
      } else {
        await createSystemUser({
          name: values.name,
          email: values.email,
          phone: values.phone,
          role: values.role,
          password: values.password.trim(),
        })

        toast.success('User created successfully.')
      }

      router.push('/user')
      router.refresh()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to save user right now.'
      )
    }
  }

  if (showLoader) {
    return <PageLoader />
  }

  return (
    <div className="space-y-6">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-6">
          <Card className="border border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-2">
              <CardTitle className="text-xl font-semibold text-slate-900">
                {isEdit ? 'Edit System User' : 'Create System User'}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 pt-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter full name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="name@company.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input placeholder="9876543210" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>User Role</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {roleOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{isEdit ? 'New Password' : 'Password'}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={
                          isEdit ? 'Leave blank to keep current password' : 'Minimum 8 characters'
                        }
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm Password</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder="Re-enter password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
            <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" asChild>
                <Link href="/user">Cancel</Link>
              </Button>
              <Button type="submit" variant="primary" disabled={isSubmitting}>
                {isSubmitting
                  ? isEdit
                    ? 'Saving changes...'
                    : 'Creating user...'
                  : isEdit
                    ? 'Save Changes'
                    : 'Create User'}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
    </div>
  )
}
