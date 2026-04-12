import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'

const DEV_EMAIL = 'dev-test@example.com'
const DEV_PASSWORD = 'dev-password-sidekick-2026!'

export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json({ error: 'Not available' }, { status: 404 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  // Try sign in first, then sign up if user doesn't exist
  const signInRes = await fetch(
    `${supabaseUrl}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey },
      body: JSON.stringify({ email: DEV_EMAIL, password: DEV_PASSWORD }),
    }
  )

  let session: Record<string, unknown>

  if (signInRes.ok) {
    session = await signInRes.json()
  } else {
    // User doesn't exist yet — sign up
    const signUpRes = await fetch(`${supabaseUrl}/auth/v1/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey },
      body: JSON.stringify({
        email: DEV_EMAIL,
        password: DEV_PASSWORD,
        data: { display_name: 'Dev User' },
      }),
    })

    if (!signUpRes.ok) {
      const body = await signUpRes.text()
      return NextResponse.json(
        { error: `signup failed: ${body}` },
        { status: 500 }
      )
    }

    const signUpData = await signUpRes.json()

    // If email confirmations are enabled, session won't have tokens
    if (!signUpData.access_token) {
      return NextResponse.json(
        {
          error:
            'Email confirmation required. Disable "Enable email confirmations" in Supabase Dashboard > Auth > Providers > Email, or use the service role key approach.',
          hint: 'Go to Supabase Dashboard > Authentication > Providers > Email and turn OFF "Confirm email"',
        },
        { status: 500 }
      )
    }

    session = signUpData
  }

  // Set the session via @supabase/ssr cookie helper
  const cookieStore = cookies()
  const supabase = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        )
      },
    },
  })

  // setSession injects the tokens into the cookie store via the setAll callback
  await supabase.auth.setSession({
    access_token: session.access_token as string,
    refresh_token: session.refresh_token as string,
  })

  const origin = request.nextUrl.origin
  return NextResponse.redirect(new URL('/', origin))
}
