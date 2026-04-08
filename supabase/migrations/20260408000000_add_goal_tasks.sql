-- Migration: add goal_tasks junction table
-- Apply with: supabase db push

CREATE TABLE IF NOT EXISTS public.goal_tasks (
  goal_id     uuid NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  task_id     uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (goal_id, task_id),
  -- One task can only belong to one goal
  UNIQUE (task_id)
);

-- RLS
ALTER TABLE public.goal_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workspace members can read goal_tasks"
  ON public.goal_tasks FOR SELECT
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "workspace members can insert goal_tasks"
  ON public.goal_tasks FOR INSERT
  WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "workspace members can delete goal_tasks"
  ON public.goal_tasks FOR DELETE
  USING (public.is_workspace_member(workspace_id));
