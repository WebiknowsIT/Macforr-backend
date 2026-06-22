import { cn } from '@/lib/utils'

type PageLoaderProps = {
  label?: string
  className?: string
  fullScreen?: boolean
}

export function PageLoader({
  label = 'Loading...',
  className,
  fullScreen = false,
}: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        'flex w-full flex-col items-center justify-center gap-4',
        fullScreen ? 'min-h-screen bg-white' : 'min-h-[70vh] py-0',
        className
      )}
    >
      <div className="loader" aria-hidden="true" />
      {label ? <p className="text-sm font-medium text-black/70">{label}</p> : null}
    </div>
  )
}
