import { PageLoader } from '@/components/ui/page-loader'

export default function AdminLoading() {
  return (
    <div className="flex min-h-[calc(100vh-5rem)] w-full items-center justify-center">
      <PageLoader label="" />
    </div>
  )
}
