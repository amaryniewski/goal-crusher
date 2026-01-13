import React, { useState, useEffect } from 'react';
import { getGoals, getMilestones, type Goal, type Milestone } from '../../lib/supabase';
import { ChevronRight, Calendar, Target, Clock, CheckCircle } from 'lucide-react';

interface GoalWithMilestones extends Goal {
  milestones: Milestone[];
}

export function TimelineView() {
  const [goals, setGoals] = useState<GoalWithMilestones[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedGoal, setExpandedGoal] = useState<string | null>(null);

  useEffect(() => {
    loadGoals();
  }, []);

  const loadGoals = async () => {
    setLoading(true);
    try {
      const goalsData = await getGoals();
      const goalsWithMilestones = await Promise.all(
        goalsData
          .filter(g => g.status === 'active')
          .map(async (goal) => {
            const milestones = await getMilestones(goal.id);
            return { ...goal, milestones };
          })
      );
      setGoals(goalsWithMilestones);
      if (goalsWithMilestones.length > 0) {
        setExpandedGoal(goalsWithMilestones[0].id);
      }
    } catch (err) {
      console.error('Error loading goals:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateProgress = (startDate: string, targetDate: string) => {
    const start = new Date(startDate).getTime();
    const end = new Date(targetDate).getTime();
    const now = Date.now();

    if (now <= start) return 0;
    if (now >= end) return 100;

    return Math.round(((now - start) / (end - start)) * 100);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('pl-PL', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getDaysRemaining = (targetDate: string) => {
    const diff = new Date(targetDate).getTime() - Date.now();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days;
  };

  const getTimelinePosition = (milestone: Milestone, goal: Goal) => {
    if (!milestone.target_date) return 0;

    const start = new Date(goal.start_date).getTime();
    const end = new Date(goal.target_date).getTime();
    const milestoneDate = new Date(milestone.target_date).getTime();

    return Math.min(100, Math.max(0, ((milestoneDate - start) / (end - start)) * 100));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (goals.length === 0) {
    return (
      <div className="text-center py-12 bg-slate-800/50 rounded-xl border border-slate-700">
        <Target className="w-12 h-12 text-slate-600 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-white mb-2">Brak aktywnych celów</h3>
        <p className="text-slate-400">Dodaj nowy cel, aby zobaczyć timeline</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-white">Timeline</h2>
        <p className="text-slate-400 text-sm">{goals.length} aktywnych celów</p>
      </div>

      <div className="space-y-6">
        {goals.map((goal) => {
          const timeProgress = calculateProgress(goal.start_date, goal.target_date);
          const daysRemaining = getDaysRemaining(goal.target_date);
          const isExpanded = expandedGoal === goal.id;
          const completedMilestones = goal.milestones.filter(m => m.status === 'completed').length;

          return (
            <div
              key={goal.id}
              className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden"
            >
              {/* Goal header */}
              <button
                onClick={() => setExpandedGoal(isExpanded ? null : goal.id)}
                className="w-full p-5 flex items-center gap-4 hover:bg-slate-700/50 transition-colors text-left"
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
                  style={{ backgroundColor: `${goal.color}20` }}
                >
                  {goal.icon}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold text-white truncate">{goal.title}</h3>
                    <span className="text-xs bg-slate-700 text-slate-400 px-2 py-1 rounded-full">
                      {goal.progress}%
                    </span>
                  </div>

                  <div className="flex items-center gap-4 mt-1 text-sm text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(goal.target_date)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {daysRemaining > 0 ? `${daysRemaining} dni` : 'Termin minął'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Target className="w-3 h-3" />
                      {completedMilestones}/{goal.milestones.length} milestones
                    </span>
                  </div>
                </div>

                <ChevronRight
                  className={`w-5 h-5 text-slate-400 transition-transform ${
                    isExpanded ? 'rotate-90' : ''
                  }`}
                />
              </button>

              {/* Timeline bar (always visible) */}
              <div className="px-5 pb-5">
                <div className="relative">
                  {/* Background track */}
                  <div className="h-2 bg-slate-700 rounded-full" />

                  {/* Time progress (gray) */}
                  <div
                    className="absolute top-0 h-2 bg-slate-600 rounded-full"
                    style={{ width: `${timeProgress}%` }}
                  />

                  {/* Goal progress (colored) */}
                  <div
                    className="absolute top-0 h-2 rounded-full transition-all duration-500"
                    style={{
                      width: `${goal.progress}%`,
                      backgroundColor: goal.color,
                    }}
                  />

                  {/* Today marker */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full border-2 border-slate-900 shadow-lg"
                    style={{ left: `${timeProgress}%`, marginLeft: '-6px' }}
                  />
                </div>

                <div className="flex justify-between mt-2 text-xs text-slate-500">
                  <span>{formatDate(goal.start_date)}</span>
                  <span>{formatDate(goal.target_date)}</span>
                </div>
              </div>

              {/* Expanded milestones */}
              {isExpanded && goal.milestones.length > 0 && (
                <div className="border-t border-slate-700 p-5">
                  <h4 className="text-sm font-medium text-slate-400 mb-4">Kamienie milowe</h4>

                  {/* Visual timeline */}
                  <div className="relative mb-6 h-16">
                    {/* Track */}
                    <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-slate-700 -translate-y-1/2" />

                    {/* Milestones */}
                    {goal.milestones.map((milestone, index) => {
                      const position = getTimelinePosition(milestone, goal);
                      const isCompleted = milestone.status === 'completed';

                      return (
                        <div
                          key={milestone.id}
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
                          style={{ left: `${position}%` }}
                        >
                          <div
                            className={`w-4 h-4 rounded-full border-2 ${
                              isCompleted
                                ? 'bg-green-500 border-green-400'
                                : 'bg-slate-800 border-slate-600'
                            }`}
                          />
                          <div className="absolute top-6 left-1/2 -translate-x-1/2 whitespace-nowrap">
                            <span className="text-xs text-slate-500">M{index + 1}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Milestone list */}
                  <div className="space-y-3">
                    {goal.milestones.map((milestone, index) => (
                      <div
                        key={milestone.id}
                        className={`flex items-center gap-3 p-3 rounded-lg ${
                          milestone.status === 'completed'
                            ? 'bg-green-500/10'
                            : milestone.status === 'in_progress'
                            ? 'bg-indigo-500/10'
                            : 'bg-slate-700/50'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                            milestone.status === 'completed'
                              ? 'bg-green-500 text-white'
                              : milestone.status === 'in_progress'
                              ? 'bg-indigo-500 text-white'
                              : 'bg-slate-700 text-slate-400'
                          }`}
                        >
                          {milestone.status === 'completed' ? (
                            <CheckCircle className="w-4 h-4" />
                          ) : (
                            index + 1
                          )}
                        </div>

                        <div className="flex-1">
                          <p
                            className={`font-medium ${
                              milestone.status === 'completed'
                                ? 'text-green-300'
                                : 'text-white'
                            }`}
                          >
                            {milestone.title}
                          </p>
                          {milestone.description && (
                            <p className="text-slate-400 text-sm mt-0.5">
                              {milestone.description}
                            </p>
                          )}
                        </div>

                        {milestone.target_date && (
                          <span className="text-xs text-slate-500">
                            {formatDate(milestone.target_date)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
