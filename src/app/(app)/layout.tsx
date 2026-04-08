import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { DEV_BYPASS } from '@/lib/dev-auth'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  if (!DEV_BYPASS) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      redirect('/login')
    }
  }

  return (
    <div className="min-h-screen bg-gray-950">
      {children}
    </div>
  )
}
