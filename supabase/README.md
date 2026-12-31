# Supabase (DOER project)

The DOER database lives in the Supabase project `DOER` (hlkguanglyxyuihmcjgh), shared with the
DOER browser extension. Its earlier migrations are in the DOER-Extension repo.

`011_doer_v2_goals.sql` adds what DOER 2 needs: goals, plan items, focus sessions, gym and run logs,
proof marks, new columns on `tasks` (source, goal, plan item, push count, minutes), live updates,
and the `fresh_start()` function. Everything is additive: the extension keeps working before and after.

Until it's applied, the app works on the phone and syncs to-dos as before; the new lists stay on the phone.
