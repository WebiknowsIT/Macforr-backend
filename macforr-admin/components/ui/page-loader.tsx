import { cn } from '@/lib/utils'

type PageLoaderProps = {
  className?: string
  fullScreen?: boolean
  compact?: boolean
}

function MacforrLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn('flex items-center', compact ? 'gap-2' : 'gap-2.5')}>
      <img
        src="/macforr-logo.svg"
        alt=""
        className={compact ? 'h-7 w-7' : 'h-9 w-9'}
      />
      <span
        className={cn(
          'font-semibold tracking-[0.16em] text-slate-900',
          compact ? 'text-base' : 'text-[1.65rem]'
        )}
      >
        MACFORR
      </span>
    </div>
  )
}

function RingSpinner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn('brand-ring-loader', compact && 'brand-ring-loader-compact')}
      aria-hidden="true"
    >
      <span className="brand-ring-track" />
      <span className="brand-ring-arc" />
      <img src="/macforr-logo.svg" alt="" className="brand-ring-core" />
    </div>
  )
}

export function PageLoader({
  className,
  compact = false,
}: PageLoaderProps) {

  if (compact) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={cn('flex w-full flex-col items-center justify-center gap-3 py-8', className)}
      >
        <MacforrLogo compact />
        <RingSpinner compact />
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        'fixed inset-0 z-[9999] flex items-center justify-center bg-white/45 backdrop-blur-md',
        className
      )}
    >
      <div className="flex w-[min(calc(100%-2rem),24rem)] flex-col items-center rounded-[1.5rem] bg-white px-12 py-12 shadow-[0_20px_50px_rgba(15,23,42,0.12)]">
        <MacforrLogo />
        <div className="mt-8">
          <RingSpinner />
        </div>
        <p className="mt-7 text-base font-semibold text-slate-900">
          Loading
          <span className="tracking-widest text-black">...</span>
        </p>
        <p className="mt-1 text-center text-sm text-slate-400">
          Please wait while we prepare your page
        </p>
      </div>
    </div>
  )
}
