import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import { GoalDecomposer } from './components/GoalDecomposer';
import { DailyView } from './components/views/DailyView';
import { KanbanView } from './components/views/KanbanView';
import { TimelineView } from './components/views/TimelineView';
import {
  Home,
  Target,
  Calendar,
  LayoutGrid,
  Clock,
  Settings,
  Plus,
  LogOut,
  Sparkles,
} from 'lucide-react';

type View = 'daily' | 'kanban' | 'timeline' | 'goals' | 'settings' | 'new-goal';

export default function App() {
  const [user, setUser] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<View>('daily');

  useEffect(() => {
    // Check auth state
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignIn = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Auth screen
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Target className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">Goal Crusher</h1>
            <p className="text-slate-400">
              Rozbij każdy cel na tak małe kroki,
              <br />że wstyd ich nie zrobić.
            </p>
          </div>

          <div className="bg-slate-800 rounded-2xl p-6 border border-slate-700">
            <div className="space-y-4 mb-6">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                </div>
                <div>
                  <h3 className="text-white font-medium">AI-powered planning</h3>
                  <p className="text-slate-400 text-sm">
                    Claude analizuje Twój cel i rozbija go na mikroakcje
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-4 h-4 text-green-400" />
                </div>
                <div>
                  <h3 className="text-white font-medium">Codzienny focus</h3>
                  <p className="text-slate-400 text-sm">
                    Max 15-30 min dziennie. Małe kroki, wielkie rezultaty.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <h3 className="text-white font-medium">Elastyczny horyzont</h3>
                  <p className="text-slate-400 text-sm">
                    Od tygodnia do 10 lat. Ty decydujesz o tempie.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={handleSignIn}
              className="w-full py-3 bg-white text-slate-900 rounded-xl font-medium hover:bg-slate-100 transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Zaloguj się przez Google
            </button>
          </div>

          <p className="text-center text-slate-500 text-sm mt-6">
            Twoje dane są bezpieczne i prywatne.
            <br />
            Używamy Supabase do przechowywania.
          </p>
        </div>
      </div>
    );
  }

  // Main app
  return (
    <div className="flex min-h-screen bg-slate-900">
      {/* Sidebar */}
      <div className="w-64 bg-slate-900 border-r border-slate-800 p-4 flex flex-col">
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
              <Target className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Goal Crusher</h1>
              <p className="text-xs text-slate-500">Micro-steps system</p>
            </div>
          </div>
        </div>

        {/* New Goal Button */}
        <button
          onClick={() => setActiveView('new-goal')}
          className="w-full mb-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-medium hover:from-indigo-500 hover:to-purple-500 transition-all flex items-center justify-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Nowy cel
        </button>

        {/* Navigation */}
        <nav className="flex-1 space-y-1">
          <NavItem
            icon={Home}
            label="Dziś"
            active={activeView === 'daily'}
            onClick={() => setActiveView('daily')}
          />
          <NavItem
            icon={LayoutGrid}
            label="Kanban"
            active={activeView === 'kanban'}
            onClick={() => setActiveView('kanban')}
          />
          <NavItem
            icon={Calendar}
            label="Timeline"
            active={activeView === 'timeline'}
            onClick={() => setActiveView('timeline')}
          />
          <NavItem
            icon={Target}
            label="Cele"
            active={activeView === 'goals'}
            onClick={() => setActiveView('goals')}
          />

          <div className="pt-4">
            <NavItem
              icon={Settings}
              label="Ustawienia"
              active={activeView === 'settings'}
              onClick={() => setActiveView('settings')}
            />
          </div>
        </nav>

        {/* User */}
        <div className="pt-4 border-t border-slate-800">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3 py-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Wyloguj</span>
          </button>
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1 p-8 overflow-auto">
        {activeView === 'daily' && <DailyView />}
        {activeView === 'kanban' && <KanbanView />}
        {activeView === 'timeline' && <TimelineView />}
        {activeView === 'new-goal' && (
          <GoalDecomposer
            onComplete={(goalId) => {
              setActiveView('timeline');
            }}
            onCancel={() => setActiveView('daily')}
          />
        )}
        {activeView === 'goals' && (
          <div className="text-center py-12">
            <Target className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Lista celów</h2>
            <p className="text-slate-400">
              Użyj Timeline view, aby zobaczyć swoje cele
            </p>
            <button
              onClick={() => setActiveView('timeline')}
              className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500"
            >
              Przejdź do Timeline
            </button>
          </div>
        )}
        {activeView === 'settings' && <SettingsView />}
      </main>
    </div>
  );
}

// Nav item component
function NavItem({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
        active
          ? 'bg-indigo-600 text-white'
          : 'text-slate-400 hover:text-white hover:bg-slate-800'
      }`}
    >
      <Icon className="w-5 h-5" />
      <span>{label}</span>
    </button>
  );
}

// Settings view component
function SettingsView() {
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    // In production, save to Supabase user_settings
    // For now, save to localStorage (not secure for production!)
    localStorage.setItem('claude_api_key', apiKey);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-2xl">
      <h2 className="text-2xl font-bold text-white mb-6">Ustawienia</h2>

      <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
        <h3 className="text-lg font-semibold text-white mb-4">Claude API</h3>
        <p className="text-slate-400 text-sm mb-4">
          Potrzebujesz klucza API z{' '}
          <a
            href="https://console.anthropic.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-400 hover:text-indigo-300"
          >
            console.anthropic.com
          </a>{' '}
          do rozbijania celów przez AI.
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-slate-300 mb-2">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-ant-..."
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            onClick={handleSave}
            disabled={!apiKey}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saved ? '✓ Zapisano' : 'Zapisz'}
          </button>
        </div>
      </div>

      <div className="mt-6 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
        <p className="text-yellow-300 text-sm">
          ⚠️ W wersji produkcyjnej klucz API powinien być przechowywany
          bezpiecznie w Supabase z enkrypcją, nie w localStorage.
        </p>
      </div>
    </div>
  );
}
