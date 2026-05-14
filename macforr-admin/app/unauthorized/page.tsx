import Link from 'next/link'

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto mt-24 max-w-xl rounded-xl border bg-white p-8 text-center shadow-sm">
      <h1 className="text-3xl font-bold text-slate-900">403 Unauthorized</h1>
      <p className="mt-3 text-sm text-slate-600">
        Your role does not have access to this page.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white"
      >
        Go to dashboard
      </Link>
    </div>
  )
}
