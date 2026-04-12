import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DEV_BYPASS, DEV_WORKSPACE_ID, DEV_PROJECT_ID } from '@/lib/dev-auth'

export default async function AppRootPage() {
  if (DEV_BYPASS) {
    redirect(`/${DEV_WORKSPACE_ID}/${DEV_PROJECT_ID}`)
  }

  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: membership } = await supabase
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', user.id)
    .limit(1)
    .single()

  if (!membership) redirect('/onboarding')

  redirect(`/${membership.workspace_id}`)
}
