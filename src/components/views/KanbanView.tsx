import React, { useState, useEffect } from 'react';
import { getTasksForDateRange, completeTask, updateTask } from '../../lib/supabase';
import { Clock, GripVertical, CheckCircle } from 'lucide-react';

interface Task {
  id: string;
  title: string;
  scheduled_date: string;
  estimated_minutes: number;
  status: 'pending' | 'done' | 'skipped' | 'moved';
  goals: {
    title: string;
    color: string;
    icon: string;
  };
  milestones?: {
    title: string;
  };
}

const COLUMNS = [
  { id: 'pending', title: 'Do zrobienia', color: '#6366f1' },
  { id: 'in_progress', title: 'W trakcie', color: '#f59e0b' },
  { id: 'done', title: 'Zrobione', color: '#10b981' },
];

export function KanbanView() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedTask, setDraggedTask] = useState<string | null>(null);

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const today = new Date();
      const weekEnd = new Date(today);
      weekEnd.setDate(weekEnd.getDate() + 7);

      const data = await getTasksForDateRange(
        today.toISOString().split('T')[0],
        weekEnd.toISOString().split('T')[0]
      );
      setTasks(data as Task[]);
    } catch (err) {
      console.error('Error loading tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  const getColumnTasks = (columnId: string) => {
    if (columnId === 'in_progress') {
      // Treat tasks scheduled for today that are pending as "in progress"
      const today = new Date().toISOString().split('T')[0];
      return tasks.filter(
        t => t.status === 'pending' && t.scheduled_date === today
      );
    }
    if (columnId === 'pending') {
      const today = new Date().toISOString().split('T')[0];
      return tasks.filter(
        t => t.status === 'pending' && t.scheduled_date > today
      );
    }
    return tasks.filter(t => t.status === columnId);
  };

  const handleDragStart = (taskId: string) => {
    setDraggedTask(taskId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (columnId: string) => {
    if (!draggedTask) return;

    const task = tasks.find(t => t.id === draggedTask);
    if (!task) return;

    try {
      if (columnId === 'done') {
        await completeTask(draggedTask);
      } else if (columnId === 'in_progress') {
        // Move to today
        await updateTask(draggedTask, {
          scheduled_date: new Date().toISOString().split('T')[0],
          status: 'pending',
        });
      } else {
        await updateTask(draggedTask, { status: 'pending' });
      }
      loadTasks();
    } catch (err) {
      console.error('Error updating task:', err);
    }

    setDraggedTask(null);
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (dateStr === today.toISOString().split('T')[0]) return 'Dziś';
    if (dateStr === tomorrow.toISOString().split('T')[0]) return 'Jutro';

    return date.toLocaleDateString('pl-PL', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-white">Kanban</h2>
        <p className="text-slate-400 text-sm">Następne 7 dni</p>
      </div>

      <div className="grid grid-cols-3 gap-6 h-[calc(100vh-200px)]">
        {COLUMNS.map((column) => {
          const columnTasks = getColumnTasks(column.id);

          return (
            <div
              key={column.id}
              className="flex flex-col bg-slate-800/50 rounded-xl border border-slate-700"
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(column.id)}
            >
              {/* Column header */}
              <div className="p-4 border-b border-slate-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: column.color }}
                    />
                    <h3 className="font-semibold text-white">{column.title}</h3>
                  </div>
                  <span className="text-sm text-slate-400 bg-slate-700 px-2 py-1 rounded-full">
                    {columnTasks.length}
                  </span>
                </div>
              </div>

              {/* Tasks */}
              <div className="flex-1 overflow-auto p-3 space-y-3">
                {columnTasks.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-sm">
                    {column.id === 'done' ? 'Brak ukończonych' : 'Przeciągnij zadania tutaj'}
                  </div>
                ) : (
                  columnTasks.map((task) => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={() => handleDragStart(task.id)}
                      className={`bg-slate-800 rounded-lg p-3 border border-slate-700 cursor-grab active:cursor-grabbing hover:border-slate-600 transition-all ${
                        draggedTask === task.id ? 'opacity-50 scale-95' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <GripVertical className="w-4 h-4 text-slate-600 mt-1 flex-shrink-0" />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span>{task.goals.icon}</span>
                            <span className="text-xs text-slate-500 truncate">
                              {task.goals.title}
                            </span>
                          </div>

                          <p className={`text-sm font-medium ${
                            task.status === 'done' ? 'text-slate-400 line-through' : 'text-white'
                          }`}>
                            {task.title}
                          </p>

                          <div className="flex items-center gap-3 mt-2">
                            <span
                              className="text-xs px-2 py-0.5 rounded-full"
                              style={{
                                backgroundColor: `${task.goals.color}20`,
                                color: task.goals.color,
                              }}
                            >
                              {formatDate(task.scheduled_date)}
                            </span>

                            <span className="flex items-center gap-1 text-xs text-slate-500">
                              <Clock className="w-3 h-3" />
                              {task.estimated_minutes}m
                            </span>
                          </div>

                          {task.milestones && (
                            <p className="text-xs text-slate-500 mt-2 truncate">
                              📍 {task.milestones.title}
                            </p>
                          )}
                        </div>

                        {task.status === 'done' && (
                          <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
