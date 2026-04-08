// Auto-generated placeholder matching Supabase gen types typescript output format.
// Run `npm run db:types` after linking your Supabase project to regenerate from live schema.
// See: package.json db:types script

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string
          name: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          created_at?: string
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          workspace_id: string
          user_id: string
          role: string
          joined_at: string
        }
        Insert: {
          workspace_id: string
          user_id: string
          role?: string
          joined_at?: string
        }
        Update: {
          workspace_id?: string
          user_id?: string
          role?: string
          joined_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
      user_profiles: {
        Row: {
          id: string
          display_name: string | null
          whatsapp_number: string | null
          is_whatsapp_connected: boolean
          avatar_url: string | null
          updated_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          whatsapp_number?: string | null
          is_whatsapp_connected?: boolean
          avatar_url?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          whatsapp_number?: string | null
          is_whatsapp_connected?: boolean
          avatar_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      notification_settings: {
        Row: {
          user_id: string
          reminders_enabled: boolean
          updated_at: string
        }
        Insert: {
          user_id: string
          reminders_enabled?: boolean
          updated_at?: string
        }
        Update: {
          user_id?: string
          reminders_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          id: string
          workspace_id: string
          name: string
          description: string | null
          target_date: string | null
          created_by: string | null
          created_at: string
          archived_at: string | null
        }
        Insert: {
          id?: string
          workspace_id: string
          name: string
          description?: string | null
          target_date?: string | null
          created_by?: string | null
          created_at?: string
          archived_at?: string | null
        }
        Update: {
          id?: string
          workspace_id?: string
          name?: string
          description?: string | null
          target_date?: string | null
          created_by?: string | null
          created_at?: string
          archived_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
      tasks: {
        Row: {
          id: string
          project_id: string
          workspace_id: string
          title: string
          description: string | null
          assignee_id: string | null
          due_date: string | null
          status: Database["public"]["Enums"]["task_status"]
          reminder_sent: boolean
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          project_id: string
          workspace_id: string
          title: string
          description?: string | null
          assignee_id?: string | null
          due_date?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          reminder_sent?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          workspace_id?: string
          title?: string
          description?: string | null
          assignee_id?: string | null
          due_date?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          reminder_sent?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
      messages: {
        Row: {
          id: string
          project_id: string
          workspace_id: string
          sender_id: string | null
          content: string
          converted_to_task_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          workspace_id: string
          sender_id?: string | null
          content: string
          converted_to_task_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          workspace_id?: string
          sender_id?: string | null
          content?: string
          converted_to_task_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_converted_to_task_id_fkey"
            columns: ["converted_to_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          }
        ]
      }
      notes: {
        Row: {
          id: string
          project_id: string
          workspace_id: string
          title: string
          content: Json | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: string
          project_id: string
          workspace_id: string
          title?: string
          content?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          project_id?: string
          workspace_id?: string
          title?: string
          content?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
      goals: {
        Row: {
          id: string
          project_id: string
          workspace_id: string
          title: string
          target_date: string | null
          completed_at: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          project_id: string
          workspace_id: string
          title: string
          target_date?: string | null
          completed_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          workspace_id?: string
          title?: string
          target_date?: string | null
          completed_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
      goal_tasks: {
        Row: {
          goal_id: string
          task_id: string
          workspace_id: string
          created_at: string
        }
        Insert: {
          goal_id: string
          task_id: string
          workspace_id: string
          created_at?: string
        }
        Update: {
          goal_id?: string
          task_id?: string
          workspace_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_tasks_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_tasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
      invites: {
        Row: {
          id: string
          workspace_id: string
          invited_email: string
          token: string
          invited_by: string | null
          accepted_at: string | null
          expires_at: string
          created_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          invited_email: string
          token?: string
          invited_by?: string | null
          accepted_at?: string | null
          expires_at?: string
          created_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          invited_email?: string
          token?: string
          invited_by?: string | null
          accepted_at?: string | null
          expires_at?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_workspace_member: {
        Args: {
          wid: string
        }
        Returns: boolean
      }
    }
    Enums: {
      task_status: "cooking" | "shipping" | "shipped"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
