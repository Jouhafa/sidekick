import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { WhatsAppCard } from './WhatsAppCard'
import { DEV_BYPASS } from '@/lib/dev-auth'

export default async function SettingsPage({
  params,
}: {
  params: { workspaceId: string }
}) {
  const { workspaceId } = params

  // Dev mode: render with defaults
  if (DEV_BYPASS) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-2xl mx-auto p-6 space-y-6">
          <h1 className="text-xl font-bold text-white">Settings</h1>
          <WhatsAppCard
            workspaceId={workspaceId}
            whatsappNumber={null}
            isConnected={false}
          />
        </div>
      </div>
    )
  }

  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('whatsapp_number, is_whatsapp_connected')
    .eq('id', user.id)
    .single()

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto p-6 space-y-6">
        <h1 className="text-xl font-bold text-white">Settings</h1>
        <WhatsAppCard
          workspaceId={workspaceId}
          whatsappNumber={profile?.whatsapp_number ?? null}
          isConnected={profile?.is_whatsapp_connected ?? false}
        />
      </div>
    </div>
  )
}
