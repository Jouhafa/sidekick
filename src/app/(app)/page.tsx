import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function HomePage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-2xl font-bold">Welcome to Sidekick</h1>
        <p className="text-gray-400">You are signed in as {user.email}</p>
        <p className="text-sm text-gray-500">Workspace setup coming in Phase 2.</p>
      </div>
    </div>
  )
}
