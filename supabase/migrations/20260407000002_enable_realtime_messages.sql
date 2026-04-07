-- Enable Supabase Realtime postgres_changes for messages (Phase 3) and tasks (Phase 4).
-- Without this ALTER PUBLICATION statement, no INSERT/UPDATE/DELETE events are ever
-- delivered to subscribed clients even when the channel status shows SUBSCRIBED.
-- New tables are NOT added to supabase_realtime automatically.

alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table tasks;
