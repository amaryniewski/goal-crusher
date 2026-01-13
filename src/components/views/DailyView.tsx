import React, { useState, useEffect } from 'react';
import { getTodayTasks, completeTask, skipTask, moveTask, getStats } from '../../lib/supabase';
import { CheckCircle, Circle, Clock, SkipForward, Calendar, ChevronLeft, ChevronRight, Flame, Target } from 'lucide-react';

interface Task {
  id: string;
  title: string;
  description?: string;
  estimated_minutes: number;
  status: 'pending' | 'done' | 'skipped' | 'moved';
  goals: {
    title: string;
    color: string;
    icon: string;
  };
}

export function DailyView() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<{
    todayTasks: number;
    todayCompleted: number;
    weekCompletionRate: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());

  const isToday = selectedDate.toDateString() === new Date().toDateString();

  useEffect(() => {
    loadData();
  }, [selectedDate]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [tasksData, statsData] = await Promise.all([
        getTodayTasks(),
        getStats(),
      ]);
      setTasks(tasksData as Task[]);
      setStats(statsData);
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async (taskId: string) => {
    await completeTask(taskId);
    loadData();
  };

  const handleSkip = async (taskId: string) => {
    await skipTask(taskId);
    loadData();
  };

  const handleMoveToTomorrow = async (taskId: string) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    await moveTask(taskId, tomorrow.toISOString().split('T')[0]);
    loadData();
  };

  const completedTasks = tasks.filter(t => t.status === 'done');
  const pendingTasks = tasks.filter(t => t.status === 'pending');
  const totalMinutes = tasks.reduce((acc, t) => acc + t.estimated_minutes, 0);
  const completedMinutes = completedTasks.reduce((acc, t) => acc + t.estimated_minutes, 0);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('pl-PL', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  };

  const navigateDay = (direction: 'prev' | 'next') => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
    setSelectedDate(newDate);
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header with date navigation */}
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={() => navigateDay('prev')}
          className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="text-center">
          <h2 className="text-2xl font-bold text-white capitalize">
            {isToday ? 'Dziś' : formatDate(selectedDate)}
          </h2>
          {isToday && (
            <p className="text-slate-400 text-sm mt-1">{formatDate(selectedDate)}</p>
          )}
        </div>

        <button
          onClick={() => navigateDay('next')}
          className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Stats row */}
      {stats && isToday && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 text-center">
            <div className="flex items-center justify-center gap-2 text-slate-400 mb-1">
              <Target className="w-4 h-4" />
              <span className="text-sm">Postęp</span>
            </div>
            <p className="text-2xl font-bold text-white">
              {completedTasks.length}/{tasks.length}
            </p>
          </div>
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 text-center">
            <div className="flex items-center justify-center gap-2 text-slate-400 mb-1">
              <Clock className="w-4 h-4" />
              <span className="text-sm">Czas</span>
            </div>
            <p className="text-2xl font-bold text-white">
              {completedMinutes}/{totalMinutes} min
            </p>
          </div>
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 text-center">
            <div className="flex items-center justify-center gap-2 text-slate-400 mb-1">
              <Flame className="w-4 h-4" />
              <span className="text-sm">Tydzień</span>
            </div>
            <p className="text-2xl font-bold text-white">
              {stats.weekCompletionRate}%
            </p>
          </div>
        </div>
      )}

      {/* Progress bar */}
      {tasks.length > 0 && (
        <div className="mb-8">
          <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500"
              style={{ width: `${(completedTasks.length / tasks.length) * 100}%` }}
            />
          </div>
          <p className="text-center text-slate-500 text-sm mt-2">
            {completedTasks.length === tasks.length
              ? '🎉 Wszystko zrobione!'
              : `Jeszcze ${pendingTasks.length} ${pendingTasks.length === 1 ? 'zadanie' : 'zadań'}`}
          </p>
        </div>
      )}

      {/* Tasks list */}
      {loading ? (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Ładowanie...</p>
        </div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-12 bg-slate-800/50 rounded-xl border border-slate-700">
          <Calendar className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-white mb-2">Brak zadań na ten dzień</h3>
          <p className="text-slate-400">
            {isToday
              ? 'Dodaj nowy cel, aby wygenerować zadania'
              : 'Ten dzień jest wolny'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Pending tasks */}
          {pendingTasks.map((task) => (
            <div
              key={task.id}
              className="bg-slate-800 rounded-xl p-4 border border-slate-700 hover:border-slate-600 transition-colors"
            >
              <div className="flex items-start gap-4">
                <button
                  onClick={() => handleComplete(task.id)}
                  className="mt-1 text-slate-500 hover:text-green-400 transition-colors"
                >
                  <Circle className="w-6 h-6" />
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{task.goals.icon}</span>
                    <span className="text-xs text-slate-500">{task.goals.title}</span>
                  </div>
                  <p className="text-white font-medium">{task.title}</p>
                  {task.description && (
                    <p className="text-slate-400 text-sm mt-1">{task.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className="text-xs px-2 py-1 rounded-full"
                    style={{
                      backgroundColor: `${task.goals.color}20`,
                      color: task.goals.color,
                    }}
                  >
                    {task.estimated_minutes} min
                  </span>

                  <div className="flex gap-1">
                    <button
                      onClick={() => handleSkip(task.id)}
                      className="p-2 text-slate-500 hover:text-orange-400 hover:bg-slate-700 rounded-lg transition-colors"
                      title="Pomiń"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleMoveToTomorrow(task.id)}
                      className="p-2 text-slate-500 hover:text-blue-400 hover:bg-slate-700 rounded-lg transition-colors"
                      title="Przenieś na jutro"
                    >
                      <Calendar className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Completed tasks */}
          {completedTasks.length > 0 && (
            <>
              <div className="flex items-center gap-3 pt-4">
                <div className="h-px flex-1 bg-slate-700" />
                <span className="text-slate-500 text-sm">Ukończone</span>
                <div className="h-px flex-1 bg-slate-700" />
              </div>

              {completedTasks.map((task) => (
                <div
                  key={task.id}
                  className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/50"
                >
                  <div className="flex items-center gap-4">
                    <CheckCircle className="w-6 h-6 text-green-400" />
                    <div className="flex-1">
                      <p className="text-slate-400 line-through">{task.title}</p>
                    </div>
                    <span className="text-xs text-slate-500">
                      {task.estimated_minutes} min ✓
                    </span>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* Motivational footer */}
      {isToday && completedTasks.length > 0 && completedTasks.length < tasks.length && (
        <div className="mt-8 p-4 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-center">
          <p className="text-indigo-300">
            💪 Świetnie Ci idzie! Zostało tylko {pendingTasks.length}{' '}
            {pendingTasks.length === 1 ? 'mikroakcja' : 'mikroakcje'}.
          </p>
        </div>
      )}

      {isToday && completedTasks.length === tasks.length && tasks.length > 0 && (
        <div className="mt-8 p-6 bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30 rounded-xl text-center">
          <p className="text-3xl mb-2">🏆</p>
          <p className="text-green-300 font-medium">
            Wszystko na dziś zrobione!
          </p>
          <p className="text-green-400/70 text-sm mt-1">
            Mały krok dziś, wielki postęp w czasie.
          </p>
        </div>
      )}
    </div>
  );
}
