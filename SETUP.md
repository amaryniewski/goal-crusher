# Goal Crusher - Setup Guide

## Krok 1: Utwórz repo na GitHub

### 1.1 Struktura projektu (gotowa!)

```
goal-crusher/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── index.html
├── .gitignore
├── .env.example
├── public/
│   └── target.svg
├── supabase/
│   └── schema.sql
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── vite-env.d.ts
    ├── lib/
    │   ├── supabase.ts
    │   └── claude.ts
    └── components/
        ├── GoalDecomposer.tsx
        └── views/
            ├── DailyView.tsx
            ├── KanbanView.tsx
            └── TimelineView.tsx
```

### 1.2 Push na GitHub

**Opcja A - Terminal:**
```bash
cd goal-crusher
git init
git add .
git commit -m "Initial commit - Goal Crusher"
git branch -M main
git remote add origin https://github.com/TWOJ_USERNAME/goal-crusher.git
git push -u origin main
```

**Opcja B - GitHub UI:**
1. github.com → **New Repository** → nazwa: `goal-crusher`
2. **Upload files** → przeciągnij zawartość folderu
3. Commit

---

## Krok 2: Import do Lovable

1. Wejdź na [lovable.dev](https://lovable.dev)
2. **Zaloguj się przez GitHub**
3. **New Project** → **Import from GitHub**
4. Wybierz repo `goal-crusher`
5. Lovable automatycznie:
   - Zaimportuje kod
   - Wykryje Vite + React
   - Zbuduje projekt

---

## Krok 3: Połącz Supabase

### 3.1 Utwórz projekt Supabase

1. [supabase.com](https://supabase.com) → **New Project**
2. Wybierz nazwę i region (**EU Central** dla Polski)
3. **Zapisz hasło!**

### 3.2 Uruchom SQL Schema

1. Supabase Dashboard → **SQL Editor** → **New Query**
2. Wklej zawartość `supabase/schema.sql`
3. Kliknij **Run**

### 3.3 Włącz Google Auth

1. **Authentication** → **Providers** → **Google**
2. Potrzebujesz Google Cloud Console:
   - Utwórz projekt
   - Credentials → OAuth 2.0 Client ID
   - Authorized redirect: `https://YOUR_PROJECT.supabase.co/auth/v1/callback`
3. Wklej Client ID i Secret w Supabase

### 3.4 Połącz Lovable ↔ Supabase

1. Supabase → **Settings** → **API** → skopiuj:
   - Project URL: `https://xxx.supabase.co`
   - anon public key: `eyJ...`

2. Lovable → **Settings** → **Integrations** → **Supabase**
3. Wklej URL i key → **Connect**

✅ Lovable automatycznie ustawi `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY`

---

## Krok 4: Skonfiguruj Claude API

### Opcja A: Per-user (w aplikacji)

Użytkownicy wpisują swój klucz w Settings. Najprostsza opcja.

### Opcja B: Centralny klucz

1. [console.anthropic.com](https://console.anthropic.com) → Create API Key
2. Lovable → **Settings** → **Environment Variables**
3. Dodaj: `VITE_CLAUDE_API_KEY` = `sk-ant-...`

⚠️ **Uwaga**: Klucz widoczny w frontendzie! Dla produkcji użyj Edge Function.

### Opcja C: Bezpieczna (Edge Function)

```typescript
// supabase/functions/decompose-goal/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const CLAUDE_API_KEY = Deno.env.get('CLAUDE_API_KEY')

serve(async (req) => {
  const { goal } = await req.json()

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': CLAUDE_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [{ role: 'user', content: goal }],
    }),
  })

  return new Response(JSON.stringify(await response.json()), {
    headers: { 'Content-Type': 'application/json' },
  })
})
```

---

## Krok 5: Deploy

1. Lovable → **Deploy** (prawy górny róg)
2. Wybierz subdomenę: `goal-crusher.lovable.app`
3. Gotowe! 🚀

### Custom domain (opcjonalnie):
- Settings → Domains → Add domain
- Skonfiguruj CNAME w DNS

---

## Krok 6: Test

1. Otwórz aplikację
2. Zaloguj się przez Google
3. Settings → wpisz Claude API key
4. **Nowy cel** → np. "Nauczyć się hiszpańskiego do B1 w 6 miesięcy"
5. AI analizuje i rozbija na mikroakcje
6. Zatwierdź plan
7. Sprawdź widok **Dziś** - pierwsze zadania gotowe!

---

## Apple Shortcuts (bonus)

Po deploymencie możesz dodawać zadania skrótem klawiszowym:

```
URL: https://YOUR_PROJECT.supabase.co/rest/v1/daily_tasks
Method: POST
Headers:
  apikey: YOUR_ANON_KEY
  Authorization: Bearer YOUR_ANON_KEY
  Content-Type: application/json

Body:
{
  "title": "[Ask for input]",
  "scheduled_date": "[Current Date YYYY-MM-DD]",
  "estimated_minutes": 15,
  "goal_id": "[UUID celu]",
  "user_id": "[Twoje user UUID]"
}
```

---

## Troubleshooting

| Problem | Rozwiązanie |
|---------|-------------|
| Supabase nie łączy | Sprawdź URL i klucz, upewnij się że RLS policies istnieją |
| Google Auth nie działa | Sprawdź redirect URL, domena musi być autoryzowana |
| Claude API error | Sprawdź klucz i limity na console.anthropic.com |
| Brak zadań po stworzeniu celu | Konsola F12 → sprawdź błędy, sprawdź user_id |

---

## Rozbudowa

Po wdrożeniu możesz dodać:

- **Email reminders** - Edge Functions + Resend
- **Mobile app** - React Native / Expo
- **Slack/Discord** - webhooks
- **Weekly review** - automatyczne podsumowania
- **Gamification** - streaki, osiągnięcia
- **Team goals** - wspólne cele
