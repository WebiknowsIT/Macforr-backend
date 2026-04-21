export function UnauthorizedScreen() {
  return (
    <div className="mx-auto max-w-2xl rounded-lg border bg-white p-10 text-center shadow-sm">
      <h1 className="text-3xl font-bold text-slate-900">403 Unauthorized</h1>
      <p className="mt-3 text-sm text-slate-600">
        You do not have permission to access this page.
      </p>
    </div>
  )
}
