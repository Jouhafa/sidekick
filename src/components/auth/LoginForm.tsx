'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()
  const router = useRouter()
  const searchParams = useSearchParams()

  // After login, go to ?next= if present (e.g. invite accept URL), otherwise root
  const next = searchParams.get('next') ?? '/'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setMessage(null)

    // Try sign in first
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })

    if (!signInError) {
      router.push(next)
      router.refresh()
      return
    }

    // If credentials invalid, the account may not exist yet — try sign up
    if (signInError.message === 'Invalid login credentials') {
      const { error: signUpError } = await supabase.auth.signUp({ email, password })
      if (!signUpError) {
        // Sign up succeeded — sign in now
        const { error: retryError } = await supabase.auth.signInWithPassword({ email, password })
        if (!retryError) {
          router.push(next)
          router.refresh()
          return
        }
        setMessage('Account created! Check your email to confirm your address, then sign in.')
      } else {
        setError(signUpError.message)
      }
    } else {
      setError(signInError.message)
    }

    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1">
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
          className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
        />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-1">
          Password
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          required
          minLength={6}
          className="w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 px-3 py-2 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 focus:ring-offset-gray-950 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? '...' : 'Sign in'}
      </button>
      {message && (
        <p className="text-sm text-green-400 text-center">{message}</p>
      )}
      {error && (
        <p className="text-sm text-red-400 text-center">{error}</p>
      )}
    </form>
  )
}
