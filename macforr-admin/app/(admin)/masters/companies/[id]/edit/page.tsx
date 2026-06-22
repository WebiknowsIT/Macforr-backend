'use client'

import { use } from 'react'

import CompanyForm from '@/components/CompanyForm'

type EditCompanyPageProps = {
  params: Promise<{ id: string }>
}

export default function EditCompanyPage({ params }: EditCompanyPageProps) {
  const { id } = use(params)
  return <CompanyForm mode="edit" companyId={id} />
}
