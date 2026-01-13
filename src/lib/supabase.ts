import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ============================================
// Types
// ============================================

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  motivation?: string;
  start_date: string;
  target_date: string;
  horizon_type: string;
  status: 'draft' | 'active' | 'paused' | 'completed' | 'abandoned';
  progress: number;
  ai_analysis?: Record<string, unknown>;
  complexity_score?: number;
  color: string;
  icon: string;
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: string;
  goal_id: string;
  title: string;
  description?: string;
  sequence_order: number;
  start_date?: string;
  target_date?: string;
  completed_at?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
  progress: number;
  ai_generated: boolean;
  estimated_effort?: string;
  created_at: string;
}

export interface DailyTask {
  id: string;
  milestone_id?: string;
  goal_id: string;
  user_id: string;
  title: string;
  description?: string;
  scheduled_date: string;
  estimated_minutes: number;
  status: 'pending' | 'done' | 'skipped' | 'moved';
  completed_at?: string;
  day_order: number;
  is_recurring: boolean;
  recurrence_pattern?: string;
  ai_generated: boolean;
  difficulty: 'tiny' | 'small' | 'medium';
  created_at: string;
}

export interface UserSettings {
  user_id: string;
  claude_api_key?: string;
  ai_personality: 'strict' | 'balanced' | 'gentle';
  daily_task_limit: number;
  preferred_task_duration: number;
  work_days: string[];
  daily_reminder_time: string;
  weekly_review_day: string;
  default_view: 'daily' | 'kanban' | 'timeline';
  theme: 'dark' | 'light';
}

// ============================================
// Goals
// ============================================

export async function getGoals() {
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data as Goal[];
}

export async function getGoal(id: string) {
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .eq('id', id)
    .single();

  if (error) throw error;
  return data as Goal;
}

export async function createGoal(goal: Partial<Goal>) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('goals')
    .insert({ ...goal, user_id: user.id })
    .select()
    .single();

  if (error) throw error;
  return data as Goal;
}

export async function updateGoal(id: string, updates: Partial<Goal>) {
  const { data, error } = await supabase
    .from('goals')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Goal;
}

export async function deleteGoal(id: string) {
  const { error } = await supabase.from('goals').delete().eq('id', id);
  if (error) throw error;
}

// ============================================
// Milestones
// ============================================

export async function getMilestones(goalId: string) {
  const { data, error } = await supabase
    .from('milestones')
    .select('*')
    .eq('goal_id', goalId)
    .order('sequence_order', { ascending: true });

  if (error) throw error;
  return data as Milestone[];
}

export async function createMilestones(milestones: Partial<Milestone>[]) {
  const { data, error } = await supabase
    .from('milestones')
    .insert(milestones)
    .select();

  if (error) throw error;
  return data as Milestone[];
}

export async function updateMilestone(id: string, updates: Partial<Milestone>) {
  const { data, error } = await supabase
    .from('milestones')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as Milestone;
}

// ============================================
// Daily Tasks
// ============================================

export async function getTodayTasks() {
  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('daily_tasks')
    .select(`
      *,
      goals (title, color, icon)
    `)
    .eq('scheduled_date', today)
    .order('day_order', { ascending: true });

  if (error) throw error;
  return data;
}

export async function getTasksForDateRange(startDate: string, endDate: string) {
  const { data, error } = await supabase
    .from('daily_tasks')
    .select(`
      *,
      goals (title, color, icon),
      milestones (title)
    `)
    .gte('scheduled_date', startDate)
    .lte('scheduled_date', endDate)
    .order('scheduled_date', { ascending: true })
    .order('day_order', { ascending: true });

  if (error) throw error;
  return data;
}

export async function createTasks(tasks: Partial<DailyTask>[]) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const tasksWithUser = tasks.map(t => ({ ...t, user_id: user.id }));

  const { data, error } = await supabase
    .from('daily_tasks')
    .insert(tasksWithUser)
    .select();

  if (error) throw error;
  return data as DailyTask[];
}

export async function updateTask(id: string, updates: Partial<DailyTask>) {
  const { data, error } = await supabase
    .from('daily_tasks')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data as DailyTask;
}

export async function completeTask(id: string) {
  return updateTask(id, {
    status: 'done',
    completed_at: new Date().toISOString(),
  });
}

export async function skipTask(id: string) {
  return updateTask(id, { status: 'skipped' });
}

export async function moveTask(id: string, newDate: string) {
  return updateTask(id, {
    status: 'moved',
    scheduled_date: newDate,
  });
}

// ============================================
// User Settings
// ============================================

export async function getUserSettings() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (error && error.code !== 'PGRST116') throw error; // PGRST116 = not found
  return data as UserSettings | null;
}

export async function updateUserSettings(settings: Partial<UserSettings>) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('user_settings')
    .upsert({ ...settings, user_id: user.id })
    .select()
    .single();

  if (error) throw error;
  return data as UserSettings;
}

// ============================================
// Activity Log
// ============================================

export async function logActivity(
  actionType: string,
  entityType?: string,
  entityId?: string,
  metadata?: Record<string, unknown>
) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from('activity_log').insert({
    user_id: user.id,
    action_type: actionType,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
}

// ============================================
// Real-time subscriptions
// ============================================

export function subscribeToTasks(callback: (payload: unknown) => void) {
  return supabase
    .channel('daily_tasks_changes')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'daily_tasks' },
      callback
    )
    .subscribe();
}

export function subscribeToGoals(callback: (payload: unknown) => void) {
  return supabase
    .channel('goals_changes')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'goals' },
      callback
    )
    .subscribe();
}

// ============================================
// Stats & Analytics
// ============================================

export async function getStats() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const today = new Date().toISOString().split('T')[0];
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [goalsRes, todayTasksRes, weekTasksRes] = await Promise.all([
    supabase.from('goals').select('id, status').eq('user_id', user.id),
    supabase.from('daily_tasks')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('scheduled_date', today),
    supabase.from('daily_tasks')
      .select('id, status')
      .eq('user_id', user.id)
      .gte('scheduled_date', weekAgo)
      .lte('scheduled_date', today),
  ]);

  const goals = goalsRes.data || [];
  const todayTasks = todayTasksRes.data || [];
  const weekTasks = weekTasksRes.data || [];

  return {
    activeGoals: goals.filter(g => g.status === 'active').length,
    completedGoals: goals.filter(g => g.status === 'completed').length,
    todayTasks: todayTasks.length,
    todayCompleted: todayTasks.filter(t => t.status === 'done').length,
    weekTasks: weekTasks.length,
    weekCompleted: weekTasks.filter(t => t.status === 'done').length,
    weekCompletionRate: weekTasks.length > 0
      ? Math.round((weekTasks.filter(t => t.status === 'done').length / weekTasks.length) * 100)
      : 0,
  };
}
