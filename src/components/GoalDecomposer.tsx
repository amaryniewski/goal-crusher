import React, { useState } from 'react';
import { decomposeGoal, scheduleTasks, type DecompositionResult } from '../lib/claude';
import { createGoal, createMilestones, createTasks, getUserSettings } from '../lib/supabase';
import { Loader2, Sparkles, Target, Calendar, Clock, AlertTriangle, Lightbulb, ChevronRight } from 'lucide-react';

interface GoalDecomposerProps {
  onComplete: (goalId: string) => void;
  onCancel: () => void;
}

type Step = 'input' | 'analyzing' | 'review' | 'saving';

const HORIZON_PRESETS = [
  { value: 'week', label: '1 tydzień', days: 7 },
  { value: 'month', label: '1 miesiąc', days: 30 },
  { value: 'quarter', label: '3 miesiące', days: 90 },
  { value: 'year', label: '1 rok', days: 365 },
  { value: '3years', label: '3 lata', days: 1095 },
  { value: '5years', label: '5 lat', days: 1825 },
  { value: 'custom', label: 'Własny', days: 0 },
];

const GOAL_ICONS = ['🎯', '💪', '📚', '💰', '🏃', '✍️', '🎨', '🧘', '🌱', '🚀', '💼', '🏠'];
const GOAL_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#3b82f6', '#14b8a6'];

export function GoalDecomposer({ onComplete, onCancel }: GoalDecomposerProps) {
  const [step, setStep] = useState<Step>('input');

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [motivation, setMotivation] = useState('');
  const [horizonType, setHorizonType] = useState('quarter');
  const [customDate, setCustomDate] = useState('');
  const [icon, setIcon] = useState('🎯');
  const [color, setColor] = useState('#6366f1');

  // AI result
  const [result, setResult] = useState<DecompositionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const getTargetDate = () => {
    if (horizonType === 'custom') {
      return customDate;
    }
    const preset = HORIZON_PRESETS.find(p => p.value === horizonType);
    const date = new Date();
    date.setDate(date.getDate() + (preset?.days || 90));
    return date.toISOString().split('T')[0];
  };

  const handleAnalyze = async () => {
    setStep('analyzing');
    setError(null);

    try {
      const settings = await getUserSettings();
      const apiKey = settings?.claude_api_key;

      if (!apiKey) {
        throw new Error('Brak klucza Claude API. Dodaj go w ustawieniach.');
      }

      const targetDate = getTargetDate();

      const decomposition = await decomposeGoal(
        {
          title,
          description,
          motivation,
          targetDate,
          startDate: new Date().toISOString().split('T')[0],
        },
        apiKey
      );

      setResult(decomposition);
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wystąpił błąd');
      setStep('input');
    }
  };

  const handleSave = async () => {
    if (!result) return;

    setStep('saving');

    try {
      const settings = await getUserSettings();
      const targetDate = getTargetDate();
      const startDate = new Date().toISOString().split('T')[0];

      // 1. Create goal
      const goal = await createGoal({
        title,
        description,
        motivation,
        start_date: startDate,
        target_date: targetDate,
        horizon_type: horizonType,
        status: 'active',
        ai_analysis: result.analysis as Record<string, unknown>,
        complexity_score: result.analysis.complexity,
        icon,
        color,
      });

      // 2. Create milestones
      const milestonesData = result.milestones.map((m, index) => ({
        goal_id: goal.id,
        title: m.title,
        description: m.description,
        sequence_order: index + 1,
        ai_generated: true,
        estimated_effort: m.estimatedWeeks <= 1 ? 'low' : m.estimatedWeeks <= 4 ? 'medium' : 'high',
      }));

      const milestones = await createMilestones(milestonesData);

      // 3. Schedule and create tasks
      const schedule = scheduleTasks(
        result.milestones,
        new Date(startDate),
        settings?.work_days || ['mon', 'tue', 'wed', 'thu', 'fri'],
        settings?.daily_task_limit || 5
      );

      const tasksData = schedule.flatMap((day, dayIndex) =>
        day.tasks.map((task, taskIndex) => ({
          goal_id: goal.id,
          milestone_id: milestones.find(m => m.title === day.milestoneTitle)?.id,
          title: task.title,
          description: task.description,
          scheduled_date: day.date,
          estimated_minutes: task.estimatedMinutes,
          day_order: taskIndex,
          ai_generated: true,
          difficulty: task.estimatedMinutes <= 15 ? 'tiny' : task.estimatedMinutes <= 30 ? 'small' : 'medium',
        }))
      );

      await createTasks(tasksData);

      onComplete(goal.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd podczas zapisywania');
      setStep('review');
    }
  };

  // Step 1: Input
  if (step === 'input') {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-indigo-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Target className="w-8 h-8 text-indigo-400" />
          </div>
          <h2 className="text-2xl font-bold text-white">Nowy cel</h2>
          <p className="text-slate-400 mt-2">
            Opisz swój cel, a AI rozbije go na mikroakcje
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <p className="text-red-300">{error}</p>
          </div>
        )}

        <div className="space-y-6">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Cel <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="np. Nauczyć się hiszpańskiego do poziomu B1"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Szczegóły (opcjonalne)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Dodatkowe informacje, kontekst, ograniczenia..."
              rows={3}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          {/* Motivation */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Dlaczego chcesz to osiągnąć? (opcjonalne)
            </label>
            <textarea
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              placeholder="Co Cię motywuje? Jak zmieni się Twoje życie?"
              rows={2}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          {/* Horizon */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Horyzont czasowy
            </label>
            <div className="grid grid-cols-4 gap-2 mb-3">
              {HORIZON_PRESETS.slice(0, -1).map((preset) => (
                <button
                  key={preset.value}
                  onClick={() => setHorizonType(preset.value)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    horizonType === preset.value
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setHorizonType('custom')}
              className={`w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                horizonType === 'custom'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              Własna data
            </button>
            {horizonType === 'custom' && (
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="mt-3 w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-indigo-500"
              />
            )}
          </div>

          {/* Icon & Color */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Ikona
              </label>
              <div className="flex flex-wrap gap-2">
                {GOAL_ICONS.map((i) => (
                  <button
                    key={i}
                    onClick={() => setIcon(i)}
                    className={`w-10 h-10 rounded-lg text-xl flex items-center justify-center transition-all ${
                      icon === i
                        ? 'bg-indigo-600 scale-110'
                        : 'bg-slate-800 hover:bg-slate-700'
                    }`}
                  >
                    {i}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                Kolor
              </label>
              <div className="flex flex-wrap gap-2">
                {GOAL_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`w-10 h-10 rounded-lg transition-all ${
                      color === c ? 'ring-2 ring-white scale-110' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 mt-8">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-3 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors"
          >
            Anuluj
          </button>
          <button
            onClick={handleAnalyze}
            disabled={!title || (horizonType === 'custom' && !customDate)}
            className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Sparkles className="w-5 h-5" />
            Analizuj z AI
          </button>
        </div>
      </div>
    );
  }

  // Step 2: Analyzing
  if (step === 'analyzing') {
    return (
      <div className="max-w-md mx-auto text-center py-16">
        <div className="w-20 h-20 bg-indigo-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Analizuję Twój cel...</h2>
        <p className="text-slate-400">
          Claude rozbija cel na kamienie milowe i mikroakcje.
          <br />To może potrwać kilka sekund.
        </p>
      </div>
    );
  }

  // Step 3: Review
  if (step === 'review' && result) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ backgroundColor: `${color}20` }}>
            <span className="text-3xl">{icon}</span>
          </div>
          <h2 className="text-2xl font-bold text-white">{title}</h2>
          <p className="text-slate-400 mt-2">Przejrzyj plan przed zapisaniem</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <p className="text-red-300">{error}</p>
          </div>
        )}

        {/* Analysis Summary */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center gap-2 text-slate-400 mb-1">
              <Target className="w-4 h-4" />
              <span className="text-sm">Złożoność</span>
            </div>
            <p className="text-2xl font-bold text-white">{result.analysis.complexity}/10</p>
          </div>
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center gap-2 text-slate-400 mb-1">
              <Calendar className="w-4 h-4" />
              <span className="text-sm">Czas realizacji</span>
            </div>
            <p className="text-2xl font-bold text-white">{result.analysis.totalWeeks} tyg.</p>
          </div>
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <div className="flex items-center gap-2 text-slate-400 mb-1">
              <Clock className="w-4 h-4" />
              <span className="text-sm">Kamienie milowe</span>
            </div>
            <p className="text-2xl font-bold text-white">{result.milestones.length}</p>
          </div>
        </div>

        {/* Summary */}
        <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 mb-6">
          <h3 className="text-lg font-semibold text-white mb-3">Podsumowanie</h3>
          <p className="text-slate-300">{result.analysis.summary}</p>
        </div>

        {/* Insights & Obstacles */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-yellow-400" />
              Kluczowe insights
            </h3>
            <ul className="space-y-2">
              {result.analysis.keyInsights.map((insight, i) => (
                <li key={i} className="flex items-start gap-2 text-slate-300 text-sm">
                  <ChevronRight className="w-4 h-4 text-indigo-400 mt-0.5 flex-shrink-0" />
                  {insight}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-400" />
              Potencjalne przeszkody
            </h3>
            <ul className="space-y-2">
              {result.analysis.potentialObstacles.map((obstacle, i) => (
                <li key={i} className="flex items-start gap-2 text-slate-300 text-sm">
                  <ChevronRight className="w-4 h-4 text-orange-400 mt-0.5 flex-shrink-0" />
                  {obstacle}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Milestones */}
        <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 mb-6">
          <h3 className="text-lg font-semibold text-white mb-4">Kamienie milowe</h3>
          <div className="space-y-4">
            {result.milestones.map((milestone, index) => (
              <div key={index} className="border-l-2 border-indigo-500 pl-4">
                <div className="flex items-center gap-3 mb-1">
                  <span className="w-6 h-6 rounded-full bg-indigo-500 text-white text-xs flex items-center justify-center font-bold">
                    {index + 1}
                  </span>
                  <h4 className="font-medium text-white">{milestone.title}</h4>
                  <span className="text-xs bg-slate-700 text-slate-400 px-2 py-1 rounded-full">
                    ~{milestone.estimatedWeeks} tyg.
                  </span>
                </div>
                <p className="text-slate-400 text-sm mb-2">{milestone.description}</p>
                <p className="text-slate-500 text-xs">
                  {milestone.tasks.length} mikroakcji • avg {Math.round(milestone.tasks.reduce((a, t) => a + t.estimatedMinutes, 0) / milestone.tasks.length)} min
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Sample tasks */}
        <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 mb-8">
          <h3 className="text-lg font-semibold text-white mb-4">Przykładowe mikroakcje (pierwsze 5)</h3>
          <div className="space-y-2">
            {result.milestones[0]?.tasks.slice(0, 5).map((task, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-slate-700/50 rounded-lg">
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400 text-sm font-medium">
                  {task.estimatedMinutes}m
                </div>
                <span className="text-white">{task.title}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={() => setStep('input')}
            className="flex-1 px-4 py-3 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors"
          >
            ← Wróć i edytuj
          </button>
          <button
            onClick={handleSave}
            className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors flex items-center justify-center gap-2"
          >
            Zapisz i rozpocznij 🚀
          </button>
        </div>
      </div>
    );
  }

  // Step 4: Saving
  if (step === 'saving') {
    return (
      <div className="max-w-md mx-auto text-center py-16">
        <div className="w-20 h-20 bg-green-500/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Loader2 className="w-10 h-10 text-green-400 animate-spin" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Zapisuję plan...</h2>
        <p className="text-slate-400">
          Tworzę cel, kamienie milowe i rozpisuję mikroakcje w kalendarzu.
        </p>
      </div>
    );
  }

  return null;
}
