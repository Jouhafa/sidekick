export const DEV_BYPASS =
  process.env.NODE_ENV === 'development' &&
  (process.env.DEV_AUTH_BYPASS === 'true' ||
    process.env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true')

export const DEV_USER = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'dev@example.com',
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: { provider: 'email' },
  user_metadata: { display_name: 'Dev User' },
  created_at: '2026-01-01T00:00:00Z',
} as const

export const DEV_WORKSPACE_ID = '00000000-0000-0000-0000-000000000010'
export const DEV_PROJECT_ID = '00000000-0000-0000-0000-000000000020'
export const DEV_COLLABORATOR_ID = '00000000-0000-0000-0000-000000000002'
