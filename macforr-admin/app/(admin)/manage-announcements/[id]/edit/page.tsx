import { notFound } from 'next/navigation'

import AnnouncementForm from '@/components/AnnouncementForm'
import { getAnnouncementById } from '@/lib/announcement-data'

type EditAnnouncementPageProps = {
  params: Promise<{
    id: string
  }>
}

export default async function EditAnnouncementPage({ params }: EditAnnouncementPageProps) {
  const { id } = await params
  const announcement = getAnnouncementById(id)

  if (!announcement) {
    notFound()
  }

  return <AnnouncementForm mode="edit" announcement={announcement} />
}
