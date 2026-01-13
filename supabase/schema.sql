-- ============================================
-- GOAL CRUSHER - Supabase Schema
-- ============================================
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. GOALS - Główne cele
CREATE TABLE goals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Podstawowe info
  title TEXT NOT NULL,
  description TEXT,
  motivation TEXT, -- "Dlaczego chcę to osiągnąć?"

  -- Horyzont czasowy
  start_date DATE DEFAULT CURRENT_DATE,
  target_date DATE NOT NULL,
  horizon_type TEXT DEFAULT 'custom', -- 'week', 'month', 'quarter', 'year', '3years', '5years', 'custom'

  -- Status i postęp
  status TEXT DEFAULT 'active' CHECK (status IN ('draft', 'active', 'paused', 'completed', 'abandoned')),
  progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),

  -- AI analysis
  ai_analysis JSONB, -- Deep research output from Claude
  complexity_score INTEGER CHECK (complexity_score >= 1 AND complexity_score <= 10),

  -- Meta
  color TEXT DEFAULT '#6366f1',
  icon TEXT DEFAULT '🎯',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. MILESTONES - Kamienie milowe (breakdown celu)
CREATE TABLE milestones (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  goal_id UUID REFERENCES goals(id) ON DELETE CASCADE,

  title TEXT NOT NULL,
  description TEXT,

  -- Pozycja w sekwencji
  sequence_order INTEGER NOT NULL,

  -- Daty
  start_date DATE,
  target_date DATE,
  completed_at TIMESTAMPTZ,

  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'skipped')),
  progress INTEGER DEFAULT 0,

  -- AI metadata
  ai_generated BOOLEAN DEFAULT FALSE,
  estimated_effort TEXT, -- 'low', 'medium', 'high'

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. DAILY_TASKS - Codzienne mikroakcje
CREATE TABLE daily_tasks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  milestone_id UUID REFERENCES milestones(id) ON DELETE CASCADE,
  goal_id UUID REFERENCES goals(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,

  title TEXT NOT NULL,
  description TEXT,

  -- Planowanie
  scheduled_date DATE NOT NULL,
  estimated_minutes INTEGER DEFAULT 15, -- domyślnie 15 min - micro action!

  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'skipped', 'moved')),
  completed_at TIMESTAMPTZ,

  -- Pozycja w dniu (kolejność)
  day_order INTEGER DEFAULT 0,

  -- Powtarzalność (opcjonalne)
  is_recurring BOOLEAN DEFAULT FALSE,
  recurrence_pattern TEXT, -- 'daily', 'weekdays', 'weekly', 'custom'

  -- AI metadata
  ai_generated BOOLEAN DEFAULT FALSE,
  difficulty TEXT DEFAULT 'tiny', -- 'tiny', 'small', 'medium' (never 'hard'!)

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. GOAL_NOTES - Notatki i refleksje
CREATE TABLE goal_notes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  goal_id UUID REFERENCES goals(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,

  content TEXT NOT NULL,
  note_type TEXT DEFAULT 'reflection', -- 'reflection', 'obstacle', 'win', 'idea', 'ai_insight'

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. USER_SETTINGS - Ustawienia użytkownika
CREATE TABLE user_settings (
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,

  -- AI settings
  claude_api_key TEXT, -- encrypted in production!
  ai_personality TEXT DEFAULT 'balanced', -- 'strict', 'balanced', 'gentle'

  -- Planning preferences
  daily_task_limit INTEGER DEFAULT 5, -- max zadań na dzień
  preferred_task_duration INTEGER DEFAULT 15, -- preferowana długość zadania w min
  work_days TEXT[] DEFAULT ARRAY['mon', 'tue', 'wed', 'thu', 'fri'],

  -- Notifications
  daily_reminder_time TIME DEFAULT '08:00',
  weekly_review_day TEXT DEFAULT 'sun',

  -- Display
  default_view TEXT DEFAULT 'daily', -- 'daily', 'kanban', 'timeline'
  theme TEXT DEFAULT 'dark',

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. ACTIVITY_LOG - Historia aktywności (dla analytics)
CREATE TABLE activity_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,

  action_type TEXT NOT NULL, -- 'task_completed', 'goal_created', 'milestone_reached', etc.
  entity_type TEXT, -- 'goal', 'milestone', 'task'
  entity_id UUID,

  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_goals_user ON goals(user_id);
CREATE INDEX idx_goals_status ON goals(status);
CREATE INDEX idx_milestones_goal ON milestones(goal_id);
CREATE INDEX idx_daily_tasks_date ON daily_tasks(scheduled_date);
CREATE INDEX idx_daily_tasks_user_date ON daily_tasks(user_id, scheduled_date);
CREATE INDEX idx_daily_tasks_status ON daily_tasks(status);
CREATE INDEX idx_activity_user_date ON activity_log(user_id, created_at);

-- ============================================
-- FUNCTIONS
-- ============================================

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER goals_updated_at BEFORE UPDATE ON goals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER user_settings_updated_at BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Calculate goal progress based on milestones
CREATE OR REPLACE FUNCTION calculate_goal_progress(goal_uuid UUID)
RETURNS INTEGER AS $$
DECLARE
  total_milestones INTEGER;
  completed_milestones INTEGER;
BEGIN
  SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'completed')
  INTO total_milestones, completed_milestones
  FROM milestones WHERE goal_id = goal_uuid;

  IF total_milestones = 0 THEN RETURN 0; END IF;
  RETURN ROUND((completed_milestones::DECIMAL / total_milestones) * 100);
END;
$$ LANGUAGE plpgsql;

-- Get today's tasks for user
CREATE OR REPLACE FUNCTION get_today_tasks(p_user_id UUID)
RETURNS TABLE (
  id UUID,
  title TEXT,
  goal_title TEXT,
  goal_color TEXT,
  estimated_minutes INTEGER,
  status TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    dt.id,
    dt.title,
    g.title as goal_title,
    g.color as goal_color,
    dt.estimated_minutes,
    dt.status
  FROM daily_tasks dt
  JOIN goals g ON dt.goal_id = g.id
  WHERE dt.user_id = p_user_id
    AND dt.scheduled_date = CURRENT_DATE
  ORDER BY dt.day_order;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE goal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

-- Policies: Users can only access their own data
CREATE POLICY "Users own goals" ON goals
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own milestones" ON milestones
  FOR ALL USING (goal_id IN (SELECT id FROM goals WHERE user_id = auth.uid()));

CREATE POLICY "Users own tasks" ON daily_tasks
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own notes" ON goal_notes
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own settings" ON user_settings
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own activity" ON activity_log
  FOR ALL USING (auth.uid() = user_id);
