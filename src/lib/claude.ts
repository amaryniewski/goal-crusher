// Claude API integration for goal decomposition

export interface GoalInput {
  title: string;
  description?: string;
  motivation?: string;
  targetDate: string;
  startDate?: string;
}

export interface Milestone {
  title: string;
  description: string;
  estimatedWeeks: number;
  tasks: MicroTask[];
}

export interface MicroTask {
  title: string;
  description?: string;
  estimatedMinutes: number;
  dayOffset: number; // days from milestone start
}

export interface DecompositionResult {
  analysis: {
    complexity: number;
    totalWeeks: number;
    summary: string;
    potentialObstacles: string[];
    keyInsights: string[];
  };
  milestones: Milestone[];
}

const SYSTEM_PROMPT = `Jesteś ekspertem od rozbijania dużych celów na mikroakcje. Twoja filozofia:

1. **Każdy cel jest osiągalny** - wystarczy go rozbić na wystarczająco małe kroki
2. **Mikroakcje** - pojedyncze zadanie powinno zajmować 5-30 minut, max 45 min
3. **Tak małe, że wstyd nie zrobić** - użytkownik ma poczuć, że to "za proste"
4. **Konsystencja > Intensywność** - lepiej 15 min dziennie przez rok niż 8h raz w miesiącu
5. **Quick wins** - pierwsze kroki muszą być łatwe, buduj momentum

Twoja analiza powinna zawierać:
- Ocenę złożoności (1-10)
- Potencjalne przeszkody
- Kluczowe insights
- Podział na kamienie milowe (milestones)
- Dla każdego milestone: konkretne mikroakcje na każdy dzień

Pamiętaj: użytkownik może mieć różne horyzonty czasowe (tydzień - 10 lat). Dostosuj granulację kroków.

Odpowiadaj TYLKO w formacie JSON zgodnym ze schematem.`;

export async function decomposeGoal(
  goal: GoalInput,
  apiKey: string
): Promise<DecompositionResult> {
  const startDate = goal.startDate || new Date().toISOString().split('T')[0];
  const daysBetween = Math.ceil(
    (new Date(goal.targetDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24)
  );

  const userPrompt = `Rozłóż ten cel na mikroakcje:

**Cel:** ${goal.title}
**Opis:** ${goal.description || 'Brak szczegółowego opisu'}
**Motywacja:** ${goal.motivation || 'Nie podano'}
**Data startu:** ${startDate}
**Data docelowa:** ${goal.targetDate}
**Dni do realizacji:** ${daysBetween}

Zwróć JSON w formacie:
{
  "analysis": {
    "complexity": <1-10>,
    "totalWeeks": <number>,
    "summary": "<2-3 zdania podsumowania>",
    "potentialObstacles": ["<przeszkoda1>", "<przeszkoda2>"],
    "keyInsights": ["<insight1>", "<insight2>"]
  },
  "milestones": [
    {
      "title": "<nazwa kamienia milowego>",
      "description": "<co osiągniesz po tym milestone>",
      "estimatedWeeks": <number>,
      "tasks": [
        {
          "title": "<mikroakcja - MAX 30 min>",
          "description": "<opcjonalny opis>",
          "estimatedMinutes": <5-45>,
          "dayOffset": <dni od startu milestone>
        }
      ]
    }
  ]
}

WAŻNE:
- Każda mikroakcja to MAX 30 minut (wyjątkowo 45)
- Pierwsze 3 akcje muszą być SUPER łatwe (5-10 min)
- Rozłóż równomiernie - nie więcej niż 3-5 akcji dziennie
- Uwzględnij dni przerwy (weekendy jeśli cel długoterminowy)`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Claude API error');
  }

  const data = await response.json();
  const content = data.content[0].text;

  // Parse JSON from response (Claude might wrap it in markdown)
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Invalid response format from Claude');
  }

  return JSON.parse(jsonMatch[0]) as DecompositionResult;
}

// Helper: Distribute tasks across calendar days
export function scheduleTasks(
  milestones: Milestone[],
  startDate: Date,
  workDays: string[] = ['mon', 'tue', 'wed', 'thu', 'fri'],
  maxTasksPerDay: number = 5
): { date: string; tasks: MicroTask[]; milestoneTitle: string }[] {
  const schedule: { date: string; tasks: MicroTask[]; milestoneTitle: string }[] = [];
  let currentDate = new Date(startDate);

  const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

  const isWorkDay = (date: Date) => workDays.includes(dayNames[date.getDay()]);

  const nextWorkDay = (date: Date) => {
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    while (!isWorkDay(next)) {
      next.setDate(next.getDate() + 1);
    }
    return next;
  };

  for (const milestone of milestones) {
    let tasksToSchedule = [...milestone.tasks];

    while (tasksToSchedule.length > 0) {
      if (!isWorkDay(currentDate)) {
        currentDate = nextWorkDay(currentDate);
      }

      const dayTasks = tasksToSchedule.splice(0, maxTasksPerDay);
      schedule.push({
        date: currentDate.toISOString().split('T')[0],
        tasks: dayTasks,
        milestoneTitle: milestone.title,
      });

      currentDate = nextWorkDay(currentDate);
    }
  }

  return schedule;
}

// Re-analyze goal (for adjustments)
export async function reanalyzeGoal(
  goalId: string,
  feedback: string,
  currentProgress: number,
  apiKey: string
): Promise<{ adjustedTasks: MicroTask[]; insights: string[] }> {
  // TODO: Implement re-analysis based on user feedback and progress
  throw new Error('Not implemented yet');
}
