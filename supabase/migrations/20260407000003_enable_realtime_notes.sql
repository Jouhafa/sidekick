-- Enable Supabase Realtime UPDATE events on the notes table.
-- Required so NoteEditor's postgres_changes subscription receives remote saves.
alter publication supabase_realtime add table notes;
