# Actividades, calendario con planes y rachas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app can log non-gym activities, plan days, show any day in the calendar, and count weekly streaks with a user goal.

**Architecture:** Two new tables (`activities`, `plans`) next to the untouched gym tables. Pure rules (trained day, streak, plan status) live in `src/domain`. Use cases that merge the three sources live in `src/services`. Screens only call services through hooks.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript strict, expo-sqlite (better-sqlite3 in tests), Reanimated 4, react-native-svg, Jest.

**Spec:** `docs/superpowers/specs/2026-12-11-actividades-calendario-rachas-design.md` (binding). Visual rules: `docs/superpowers/specs/2026-12-10-rediseno-cuaderno-de-hierro.md`.

## Global Constraints

- Working tree: `C:\Users\unity\Desktop\TrainTracker-rediseno`, branch `feature/actividades-calendario`. Never touch `C:\Users\unity\Desktop\Gym App`, `develop` or `main`. Never push.
- Commits: author is the repo-local identity (SpookyJess). **No `Co-Authored-By` line and no AI attribution in any commit message.** Never change git config.
- Layering (lint-enforced): `src/ui` never imports `src/db` or `expo-sqlite`. `src/domain` is pure: no I/O, no React. `app/` routes stay thin.
- Every user-visible string goes through `t()` in `src/ui/strings.ts`, with `es` and `en` keys. The parity test must stay green.
- Copy rules: no uppercase labels, no middle dots as decoration, no guilt ("No entrenaste este día", never "Fallaste").
- Colors and fonts only from the theme (`useTheme()`); no raw hex in components. Activity color = the white plate: fill `colors.plateWhite`, rim `colors.ink`.
- Motion only with tokens from `src/ui/motion.ts`. Use `PressableScale` for pressables and `OptionSheet`'s sheet behaviour (rise with `EASE_SHEET`, drag to dismiss) for new sheets.
- Dates: a "day" is the local `YYYY-MM-DD` (`dayKey` in `src/ui/format.ts`; add a domain-level equivalent if domain needs it). Weeks run Monday to Sunday.
- Weekly goal: integer 1..7, default 3, setting key `weekly_goal`.
- Activity duration: minutes, 5..600, step 5. Custom sport name: trimmed, 1..40 chars. Note: up to 140 chars.
- Sports, in this order: `football`, `padel`, `tennis`, `basketball`, `volleyball`, `boxing`, `martial_arts`, `running`, `cycling`, `swimming`, `hiking`, `climbing`, `yoga`, plus `custom`.
- Gates before every commit: `npx tsc --noEmit`, `npx eslint src app`, `npx jest` all clean. Run `npx prettier --write` on touched files.

## Review Focus

1. A day with a gym workout and an activity counts as one trained day, in the calendar, the week rack and the streak.
2. Streak across a year boundary (week Mon 29 Dec – Sun 4 Jan) and with goal 7; the current unfinished week never breaks it.
3. Deleting a routine that has past, today and future plans: future and today plans vanish, past plans keep name and snapshot, "Copiar rutina" recreates it skipping missing exercises.
4. Importing an old backup (schema 2, no `activities`/`plans`) succeeds and leaves both tables empty.
5. Activities never show in exercise stats, records or overload suggestions.

---

### Task 1: Data layer

**Files:**
- Modify: `src/db/migrations.ts` (append migration 3)
- Create: `src/db/activityRepo.ts`, `src/db/planRepo.ts`
- Modify: `src/backup/backup.ts` (COLUMN_TYPES + TABLES; missing tables in an older file import as empty)
- Modify: `src/services/settings.ts` (`weeklyGoal`)
- Test: `src/db/__tests__/activityRepo.test.ts`, `src/db/__tests__/planRepo.test.ts`, `src/backup/__tests__/backup.test.ts`, `src/services/__tests__/settings.test.ts`

**Interfaces — produces:**
- Migration 3 SQL exactly as the spec's "Migración" section (tables `activities` and `plans` with `routine_name` and `routine_snapshot`, index `idx_activities_day`, `plans.day` UNIQUE, `plans.routine_id` FK `ON DELETE SET NULL`).
- `activityRepo`: `insertActivity(db, a: NewActivityRow): Promise<number>`, `updateActivity(db, id, patch)`, `deleteActivity(db, id)`, `listActivitiesBetween(db, fromDay, toDay): Promise<ActivityRow[]>` (inclusive day keys, ordered by day then id), `lastDurationFor(db, sport, customName|null): Promise<number|null>`, `listCustomSportNames(db): Promise<string[]>` (most recent first, distinct).
- `planRepo`: `insertPlan`, `updatePlan(db, id, patch)`, `deletePlan`, `getPlanByDay(db, day)`, `listPlansBetween(db, fromDay, toDay)`, `listPlansForRoutine(db, routineId)`.
- Row types use camelCase fields (`id, day, sport, customName, durationMin, note, createdAt`; plans: `id, day, routineId, routineName, routineSnapshot, sport, customName, status: 'done'|'skipped'|null, createdAt`).
- `AppSettings.weeklyGoal: number` (default 3, read values clamped to 1..7, non-integers rejected → default).

- [ ] Write failing tests: migration to v3 creates both tables; repo CRUD round-trips; `plans.day` uniqueness rejects a second plan; `lastDurationFor` returns the latest; custom names distinct most-recent-first; backup export/import round-trip including both tables and `weekly_goal`; importing a schema-2 file without the tables succeeds and empties them; `weeklyGoal` default 3, stores 7, rejects 0 and 8.
- [ ] Run, see them fail. Implement. Run all gates. Commit `feat(db): activities and plans tables, weekly goal setting`.

### Task 2: Domain rules

**Files:**
- Create: `src/domain/sports.ts`, `src/domain/consistency.ts`
- Test: `src/domain/__tests__/sports.test.ts`, `src/domain/__tests__/consistency.test.ts`

**Interfaces — produces:**
- `SPORTS: readonly SportKey[]` (the Global Constraints order, without `custom`); `type SportKey`; `type SportRef = { sport: SportKey | 'custom'; customName: string | null }`; `normalizeSportName(name: string): string` (trim, collapse spaces, case- and accent-insensitive comparison key); `sameSport(a: SportRef, b: SportRef): boolean`.
- `weekStartKey(day: string): string` (Monday of that day's week).
- `streaks(trainedDays: ReadonlySet<string>, goal: number, today: string): { current: number; best: number }` — exact rules from the spec (weeks counted from the first trained day's week; current unfinished week adds 1 only if already met, never breaks).
- `planStatus(input: { day: string; today: string; stored: 'done'|'skipped'|null; fulfilled: boolean }): 'pending'|'done'|'skipped'|'missed'` — fulfilled wins over everything; stored `done` = done; `skipped` = skipped; else past = missed, today/future = pending.

- [ ] Tests: streak goal 1 and 7; gap breaks; current week partial doesn't break; current week met adds 1; year boundary week; best ≥ current; empty set → 0/0. planStatus for every row of the spec table plus "skipped then fulfilled = done". normalize: " Surf ", "surf", "SÚRF" share a key.
- [ ] Fail → implement → gates → commit `feat(domain): sports, plan status and weekly streaks`.

### Task 3: Services

**Files:**
- Create: `src/services/activities.ts`, `src/services/plans.ts`, `src/services/consistency.ts`
- Modify: `src/services/routines.ts` (`deleteRoutine`), `src/services/index.ts`
- Test: matching files under `src/services/__tests__/`

**Interfaces — produces (all take `db` first; days are `YYYY-MM-DD`; `today` is passed in for testability):**
- Activities: `logActivity(db, input: { day, sport, customName, durationMin, note }, today)` (rejects future days and out-of-range values), `editActivity(db, id, patch)`, `removeActivity(db, id)`, `defaultDurationFor(db, ref): Promise<number>` (last or 60), `customSports(db): Promise<string[]>`.
- Plans: `planDay(db, day, target: { routineId } | SportRef, today)` (rejects past days and taken days), `changePlan(db, day, target)`, `movePlan(db, fromDay, toDay, today)` (target must be today/future and free), `removePlan(db, day)`, `markPlanDone(db, day)` (routine plans only), `skipPlan(db, day)`, `undoPlanStatus(db, day)`, `copyRoutineFromPlan(db, day): Promise<number>` (recreates via `saveRoutine`, skipping exercise ids that no longer exist).
- Routine rename keeps `plans.routine_name` in sync for that routine's plans. `deleteRoutine`: in one transaction, write `routine_name` + `routine_snapshot` (JSON of `RoutineEditorModel` without id) into that routine's past plans, delete its plans for today and later, then delete the routine.
- `getDayDetail(db, day, today): Promise<DayDetail>` → `{ day, workouts: SessionSummary[], activities: ActivityView[], plan: PlanView | null }`; `PlanView` has `status` from `planStatus`, `title`, `family`, `kind: 'routine'|'sport'`, `routineId`, `exerciseCount`, `canCopyRoutine`.
- `getMonthCalendar(db, year, month0, today): Promise<MonthCalendar>` → per day number: `{ gymFamily: MovementFamily|null; gym: boolean; activity: boolean; plan: { status; family: MovementFamily|null; kind } | null }`.
- `getTodayPlan(db, today): Promise<PlanView | null>` (only when pending).
- `getConsistency(db, today, goal): Promise<Consistency>` → `{ week: { days, goal, minutes }, month: { days, minutes, gymMinutes, otherMinutes }, year: { days, minutes }, streak: { current, best } }`, where trained days merge finished workouts, activities and plans with stored `done`; gym minutes = finished − started.
- Week rack data: extend the existing trained-days service (used by `useTrainedDays`) so each day also reports `activity` and `plan` like `getMonthCalendar`.

- [ ] Tests (better-sqlite3): every function above, the Review Focus items 1, 3 and 5 (log an activity and assert exercise stats, records and overload inputs are unchanged), a routine plan fulfilled by a workout started from Rutinas, a deleted-routine past plan counted done when any workout finished that day, mixing gym + activity in `getConsistency`.
- [ ] Fail → implement → gates → commit `feat(services): activities, plans, calendar and consistency`.

### Task 4: Activity UI

**Files:**
- Create: `src/ui/icons/sportIcons.tsx` (`SportIcon({ sport, size })`: 13 pictograms + a generic one for `custom`, same visual language as `ExerciseIcon`: thick ink silhouette with an accent touch, drawn with react-native-svg), `src/ui/activity/ActivitySheet.tsx`, hooks in `src/ui/hooks/`
- Modify: `src/ui/strings.ts`, `src/ui/haptics.ts` if needed

**Behaviour:** the spec's "Apuntar" section. `ActivitySheet({ visible, day, initial?: ActivityView | SportRef, onClose, onSaved })`: sport grid (chips with `SportIcon`, custom names after the fixed ones, "Otra…" reveals a text field), duration via `Stepper`/`EditableNumber` (step 5, 5..600, default from `defaultDurationFor` when the sport changes), optional note, Guardar (success haptic). Editing mode adds Borrar with confirmation. Reuse the `OptionSheet` sheet mechanics (extract a shared `Sheet` container from `OptionSheet` if needed; `OptionSheet` must keep working).

- [ ] Gates → commit `feat(ui): log activities with sport pictograms`.

### Task 5: Calendar and day sheet

**Files:**
- Modify: `src/ui/history/Calendar.tsx`, `src/ui/screens/HistoryScreen.tsx`, `src/ui/history/logic.ts`
- Create: `src/ui/history/DaySheet.tsx`, `src/ui/history/PlanPicker.tsx`

**Behaviour:** spec "Calendario (Historial)" and "Gestionar planes". Months navigable up to 12 ahead. Every day pressable (≥44 pt). Day visuals per the spec table (gym fill family color; activity-only white plate; both: family fill + small white dot; pending plan: ring in plan color, ink for sport; missed plan: muted ring; today outline). DaySheet content by past/today/future, including "No entrenaste este día", "Apuntar actividad" (past/today), plan actions (Planear, Cambiar, Mover a otro día — pick a future free day in a small month grid inside the sheet —, Quitar, Ya lo hice / Hoy no and their undo, Apuntar for sport plans, Copiar rutina). Rows: workouts → `/sesion/[id]`; activities → ActivitySheet in edit mode. The "Sesiones" list below stays.

- [ ] Gates → commit `feat(ui): tappable calendar days, day sheet and plans`.

### Task 6: Inicio and Perfil

**Files:**
- Modify: `src/ui/screens/HomeScreen.tsx`, `src/ui/screens/ProfileScreen.tsx`, hooks

**Behaviour:** "Hoy toca" card at the top when `getTodayPlan` returns a plan and no workout is in progress (routine: Empezar entreno / Ya lo hice / Hoy no; sport: Apuntar / Hoy no; fades out 150 ms on Hoy no). "Esta semana" header "2 de 3", plus "Racha: N semanas" when N ≥ 1; rack paints activity days (white plate) and the week's plans (rings). An "Apuntar actividad" button in Inicio. Perfil: "Días por semana" selector 1..7 with the spec's help text.

- [ ] Gates → commit `feat(ui): today's plan, weekly goal and streak`.

### Task 7: Historial summary

**Files:** Modify `src/ui/screens/HistoryScreen.tsx`; create `src/ui/history/Summary.tsx`.

**Behaviour:** spec "Historial, Resumen": week/month/year table (days, time "2 h 10 min"), "Racha actual: 5 semanas · Mejor: 8" rendered without decorative middle dots (two separate texts), month split bar Gym / Otras, empty-year text. Numbers do not animate.

- [ ] Gates → commit `feat(ui): consistency summary in Historial`.
