-- ============================================================================
-- RLS write policies + missing-RLS fixes
-- Closes audit finding H-2 (jumpkit-owasp-report.md, §4) and a worse latent
-- finding the audit's verification surfaced: program_jobs and deletion_codes
-- ship with RLS *disabled*, so the public anon key + any signed-in JWT can
-- read/write them directly. For deletion_codes this is an account-takeover
-- vector (read another user's code, submit it to the deletion endpoint).
--
-- Apply this against existing Supabase via Dashboard → SQL Editor → New Query.
-- Idempotent: every statement is IF NOT EXISTS / DROP-then-CREATE so re-runs
-- are safe. Backend operations are unaffected because the service-role key
-- bypasses RLS.
-- ============================================================================

-- ── 1. Add INSERT/UPDATE/DELETE policies to tables that today have SELECT only.
--    The invariant being codified: a user can only write rows where
--    user_id = auth.uid() (or id = auth.uid() for the users table).
--    Service role bypasses RLS, so the existing backend-mediated writes keep working.

-- users: SELECT + UPDATE exist; add INSERT (signup self-creates row),
-- leave DELETE policyless (account deletion stays backend-only).
DROP POLICY IF EXISTS "Users can insert own row" ON users;
CREATE POLICY "Users can insert own row" ON users
  FOR INSERT WITH CHECK (auth.uid() = id);

-- jump_sessions
DROP POLICY IF EXISTS "Users can insert own sessions" ON jump_sessions;
CREATE POLICY "Users can insert own sessions" ON jump_sessions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own sessions" ON jump_sessions;
CREATE POLICY "Users can update own sessions" ON jump_sessions
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own sessions" ON jump_sessions;
CREATE POLICY "Users can delete own sessions" ON jump_sessions
  FOR DELETE USING (auth.uid() = user_id);

-- programs
DROP POLICY IF EXISTS "Users can insert own programs" ON programs;
CREATE POLICY "Users can insert own programs" ON programs
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own programs" ON programs;
CREATE POLICY "Users can update own programs" ON programs
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own programs" ON programs;
CREATE POLICY "Users can delete own programs" ON programs
  FOR DELETE USING (auth.uid() = user_id);

-- workout_logs
DROP POLICY IF EXISTS "Users can insert own workout_logs" ON workout_logs;
CREATE POLICY "Users can insert own workout_logs" ON workout_logs
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own workout_logs" ON workout_logs;
CREATE POLICY "Users can update own workout_logs" ON workout_logs
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own workout_logs" ON workout_logs;
CREATE POLICY "Users can delete own workout_logs" ON workout_logs
  FOR DELETE USING (auth.uid() = user_id);

-- milestones
DROP POLICY IF EXISTS "Users can insert own milestones" ON milestones;
CREATE POLICY "Users can insert own milestones" ON milestones
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own milestones" ON milestones;
CREATE POLICY "Users can update own milestones" ON milestones
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own milestones" ON milestones;
CREATE POLICY "Users can delete own milestones" ON milestones
  FOR DELETE USING (auth.uid() = user_id);

-- chat_messages
DROP POLICY IF EXISTS "Users can insert own chat" ON chat_messages;
CREATE POLICY "Users can insert own chat" ON chat_messages
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own chat" ON chat_messages;
CREATE POLICY "Users can update own chat" ON chat_messages
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own chat" ON chat_messages;
CREATE POLICY "Users can delete own chat" ON chat_messages
  FOR DELETE USING (auth.uid() = user_id);

-- nudges (user_id is PK)
DROP POLICY IF EXISTS "Users can insert own nudges" ON nudges;
CREATE POLICY "Users can insert own nudges" ON nudges
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own nudges" ON nudges;
CREATE POLICY "Users can update own nudges" ON nudges
  FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own nudges" ON nudges;
CREATE POLICY "Users can delete own nudges" ON nudges
  FOR DELETE USING (auth.uid() = user_id);

-- subscriptions: SELECT policy exists. Intentionally NO write policies —
-- users must never self-grant Pro. Only the backend (RevenueCat webhook handler
-- via service role) writes this table. Default-deny under RLS is the invariant.

-- ── 2. Enable RLS on tables shipped without it.
--    Without RLS enabled, the anon/authenticated role can SELECT/INSERT/UPDATE/DELETE
--    freely. deletion_codes in particular is critical: an attacker could read
--    another user's verification code and use it to delete that account.

ALTER TABLE program_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE deletion_codes ENABLE ROW LEVEL SECURITY;

-- program_jobs: let users SELECT their own jobs (enables future direct-poll
-- without going through the backend). Writes remain service-role only.
DROP POLICY IF EXISTS "Users can view own program_jobs" ON program_jobs;
CREATE POLICY "Users can view own program_jobs" ON program_jobs
  FOR SELECT USING (auth.uid() = user_id);

-- deletion_codes: NO policies. Codes must only ever be read/written by the
-- service-role backend during the verified account-deletion flow.
-- (Default deny under RLS is the desired state.)

-- ── 3. Tables with RLS enabled but no SELECT policy (measurement_sets,
--    coaching_outputs, coaching_tips): leave as-is. Mobile reads them via the
--    backend, which uses service role. Default deny is correct.

-- End of migration.
