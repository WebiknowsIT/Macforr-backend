import InvestorEditForm from '@/components/InvestorEditForm'

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function InvestorEditPage(props: PageProps) {
  const { id } = await props.params

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Edit Investor</h1>
        <p className="mt-1 text-sm text-slate-500">
          Upload and manage the investor logo. Images are served via `/api/uploads`.
        </p>
      </div>
      <InvestorEditForm investorId={id} />
    </div>
  )
}
