// Re-export Database type for convenient imports
// Usage: import type { Database, Tables, TablesInsert } from '@/lib/supabase/types'
import type { Database } from '@/types/database.types'

export type { Database }

// Convenience helpers for accessing table types
export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update']
export type Enums<T extends keyof Database['public']['Enums']> =
  Database['public']['Enums'][T]
