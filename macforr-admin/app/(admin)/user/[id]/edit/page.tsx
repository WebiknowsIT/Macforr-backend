import { notFound } from 'next/navigation'

import UserForm from '@/components/UserForm'

export default async function EditUserPage(props: PageProps<'/user/[id]/edit'>) {
  const { id } = await props.params

  if (!id) {
    notFound()
  }

  return <UserForm mode="edit" userId={id} />
}
