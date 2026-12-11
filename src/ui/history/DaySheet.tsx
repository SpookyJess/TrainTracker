import { useRef, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import type { ActivityView, PlanTarget, PlanView, SessionSummary, SportRef } from '../../services';
import { dayDate, sportLabel } from '../activity/logic';
import { Button, ListRow, PressableScale, Sheet, Text } from '../components';
import { dayKey, longDate, metaText } from '../format';
import { successHaptic } from '../haptics';
import { useMonthCalendar } from '../hooks/useHistory';
import { useDayDetail, usePlanActions } from '../hooks/usePlans';
import { SportIcon } from '../icons/sportIcons';
import { t, tCount, type StringKey } from '../strings';
import { useTheme } from '../theme';
import { MonthNav, MonthRows, WeekdayRow, DAY } from './Calendar';
import {
  activitySubtitle,
  canGoForward,
  compareMonths,
  dayWhen,
  monthDayKey,
  monthName,
  monthOf,
  moveCell,
  nothingTrained,
  planActions,
  planErrorMessage,
  planSubtitle,
  planTitle,
  sessionName,
  shiftMonth,
  type PlanAction,
  type YearMonth,
} from './logic';
import { PlanPicker } from './PlanPicker';

export interface DaySheetProps {
  visible: boolean;
  /** The day shown (YYYY-MM-DD); kept while the sheet closes. */
  day: string;
  onClose: () => void;
  /** After a plan was planned, changed, moved, marked or removed: reload the calendar. */
  onChanged: () => void;
  /** Opens a session; called once the sheet has closed. */
  onOpenSession: (id: number) => void;
  /**
   * Opens "Apuntar actividad" for `day` (an activity to edit, a sport to preselect, or
   * nothing); called once the sheet has closed.
   */
  onOpenActivity: (day: string, initial?: ActivityView | SportRef) => void;
}

type Mode = 'main' | 'plan' | 'change' | 'move';

/**
 * The day sheet, opened from a calendar day. Past and today: the day's workouts (to the
 * session), activities (to edit them), its plan with its state, "No entrenaste este día" when
 * nothing was done, and "Apuntar actividad". Today and later: the plan's actions (Cambiar,
 * Mover a otro día, Quitar, Hoy no) or "Planear". Planning, changing and moving happen inside
 * the sheet; sessions and the activity sheet open once it has closed.
 */
export function DaySheet({
  visible,
  day,
  onClose,
  onChanged,
  onOpenSession,
  onOpenActivity,
}: DaySheetProps) {
  // Every opening starts on the day's summary.
  const [mode, setMode] = useState<Mode>('main');
  const [wasVisible, setWasVisible] = useState(visible);
  const [copied, setCopied] = useState<string | null>(null);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setMode('main');
      setCopied(null);
    }
  }

  const detail = useDayDetail(visible ? day : null);
  const actions = usePlanActions();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  /** What to do once the sheet is gone (open a session or the activity sheet). */
  const pending = useRef<(() => void) | null>(null);

  const today = dayKey(new Date());
  const when = dayWhen(day, today);
  // While the sheet closes (the query is off) keep showing the last loaded day.
  const [kept, setKept] = useState(detail.data);
  if (detail.data && detail.data !== kept) setKept(detail.data);
  const data = visible ? detail.data : kept;
  const plan = data?.plan ?? null;

  const afterClose = (fn: () => void) => {
    pending.current = fn;
    onClose();
  };
  const runPending = () => {
    const fn = pending.current;
    pending.current = null;
    fn?.();
  };

  /** Runs a plan write; reloads the day and the calendar, or explains what went wrong. */
  const run = async (write: () => Promise<unknown>): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      await write();
      onChanged();
      // The summary must show the new state before any mode switch back to it.
      await detail.reload();
      return true;
    } catch (e) {
      Alert.alert(t('common.error'), planErrorMessage(e));
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const onAction = async (action: PlanAction) => {
    switch (action) {
      case 'plan':
        setMode('plan');
        return;
      case 'change':
        setMode('change');
        return;
      case 'move':
        setMode('move');
        return;
      case 'log':
        if (plan?.sport) {
          const sport = plan.sport;
          afterClose(() => onOpenActivity(day, sport));
        }
        return;
      case 'done':
        if (await run(() => actions.markDone(day))) successHaptic();
        return;
      case 'skip':
        await run(() => actions.skip(day));
        return;
      case 'undo':
        await run(() => actions.undo(day));
        return;
      case 'remove':
        await run(() => actions.remove(day));
        return;
      case 'copyRoutine': {
        const name = plan ? planTitle(plan) : '';
        if (await run(() => actions.copyRoutine(day))) setCopied(name);
        return;
      }
    }
  };

  const pick = async (target: PlanTarget) => {
    const ok = await run(() =>
      mode === 'change' ? actions.change(day, target) : actions.plan(day, target),
    );
    if (ok) setMode('main');
  };

  const moveTo = async (toDay: string) => {
    // The plan leaves this day: back to the calendar, which shows it on its new day.
    if (await run(() => actions.move(day, toDay))) onClose();
  };

  const title =
    mode === 'plan'
      ? t('plan.plan')
      : mode === 'change'
        ? t('plan.changeTitle')
        : mode === 'move'
          ? t('plan.move')
          : longDate(dayDate(day));

  return (
    <Sheet visible={visible} title={title} onClose={onClose} onClosed={runPending} avoidKeyboard>
      <ScrollView
        style={{ flexGrow: 0, flexShrink: 1 }}
        contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {mode !== 'main' ? <ModeHeader day={day} onBack={() => setMode('main')} /> : null}
        {mode === 'plan' || mode === 'change' ? (
          <PlanPicker current={mode === 'change' ? plan : null} busy={busy} onPick={pick} />
        ) : mode === 'move' ? (
          <MoveDayPicker fromDay={day} today={today} busy={busy} onPick={moveTo} />
        ) : data ? (
          <DayMain
            when={when}
            plan={plan}
            workouts={data.workouts}
            activities={data.activities}
            nothing={nothingTrained(data, today)}
            actions={planActions(plan, day, today)}
            busy={busy}
            copied={copied}
            onAction={onAction}
            onOpenSession={(id) => afterClose(() => onOpenSession(id))}
            onOpenActivity={(a) => afterClose(() => onOpenActivity(day, a))}
            onLogActivity={() => afterClose(() => onOpenActivity(day))}
          />
        ) : detail.error ? (
          <Text muted selectable>
            {detail.error.message}
          </Text>
        ) : (
          // Loading: keep the sheet's height close to its content's.
          <View style={{ height: 120 }} />
        )}
      </ScrollView>
    </Sheet>
  );
}

/** Under the title of the picker and the move grid: the day, and a way back. */
function ModeHeader({ day, onBack }: { day: string; onBack: () => void }) {
  const { space } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: -space.xs,
        paddingLeft: space.xs,
      }}
    >
      <Text muted style={{ flex: 1 }}>
        {longDate(dayDate(day))}
      </Text>
      <SmallAction label={t('common.back')} onPress={onBack} />
    </View>
  );
}

interface DayMainProps {
  when: 'past' | 'today' | 'future';
  plan: PlanView | null;
  workouts: SessionSummary[];
  activities: ActivityView[];
  nothing: boolean;
  actions: PlanAction[];
  busy: boolean;
  copied: string | null;
  onAction: (action: PlanAction) => void;
  onOpenSession: (id: number) => void;
  onOpenActivity: (a: ActivityView) => void;
  onLogActivity: () => void;
}

const MAIN_ACTIONS: readonly PlanAction[] = ['plan', 'log', 'done'];

function actionLabel(action: PlanAction, when: DayMainProps['when']): string {
  if (action === 'skip') return t(when === 'today' ? 'plan.skipToday' : 'plan.skipDay');
  const keys: Record<Exclude<PlanAction, 'skip'>, StringKey> = {
    plan: 'plan.plan',
    log: 'plan.log',
    done: 'plan.done',
    undo: 'plan.undo',
    change: 'plan.change',
    move: 'plan.move',
    remove: 'plan.remove',
    copyRoutine: 'plan.copyRoutine',
  };
  return t(keys[action]);
}

/** The day's summary: what was done, the plan and its actions. */
function DayMain({
  when,
  plan,
  workouts,
  activities,
  nothing,
  actions,
  busy,
  copied,
  onAction,
  onOpenSession,
  onOpenActivity,
  onLogActivity,
}: DayMainProps) {
  const { colors, space } = useTheme();
  const main = actions.find((a) => MAIN_ACTIONS.includes(a));
  const secondary = actions.filter((a) => !MAIN_ACTIONS.includes(a));
  const rowStyle = { backgroundColor: colors.sunk };
  const reached = when !== 'future';

  return (
    <View style={{ gap: space.md }}>
      {reached && (workouts.length > 0 || activities.length > 0) ? (
        <View style={{ gap: space.sm }}>
          {workouts.map((w) => (
            <ListRow
              key={`w${w.id}`}
              condensed
              family={w.family}
              title={sessionName(w.name)}
              subtitle={metaText([
                w.durationMin !== null ? t('workout.minutes', { n: w.durationMin }) : null,
                tCount('count.exercises', w.exerciseCount),
              ])}
              onPress={() => onOpenSession(w.id)}
              style={rowStyle}
            />
          ))}
          {activities.map((a) => (
            <ListRow
              key={`a${a.id}`}
              leading={<SportIcon sport={a.sport} size={36} tile={false} />}
              title={sportLabel(a)}
              subtitle={activitySubtitle(a)}
              onPress={() => onOpenActivity(a)}
              style={rowStyle}
            />
          ))}
        </View>
      ) : null}

      {reached && nothing ? (
        <Text muted style={{ paddingHorizontal: space.xs }}>
          {t('day.nothing')}
        </Text>
      ) : null}

      {plan ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label" style={{ paddingHorizontal: space.xs }}>
            {t('day.plan')}
          </Text>
          <ListRow
            condensed
            family={plan.kind === 'routine' ? plan.family : null}
            leading={
              plan.kind === 'sport' && plan.sport ? (
                <SportIcon sport={plan.sport.sport} size={36} tile={false} />
              ) : undefined
            }
            title={planTitle(plan)}
            subtitle={planSubtitle(plan)}
            trailing={null}
            style={rowStyle}
          />
          {copied !== null ? (
            <Text accessibilityLiveRegion="polite" style={{ paddingHorizontal: space.xs }}>
              {t('plan.copied', { name: copied })}
            </Text>
          ) : null}
        </View>
      ) : when === 'future' ? (
        <Text muted style={{ paddingHorizontal: space.xs }}>
          {t('day.nothingPlanned')}
        </Text>
      ) : null}

      <View style={{ gap: space.sm }}>
        {main ? (
          <Button label={actionLabel(main, when)} onPress={() => onAction(main)} disabled={busy} />
        ) : null}
        {secondary.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {secondary
              .filter((a) => !(a === 'copyRoutine' && copied !== null))
              .map((a) => (
                <SmallAction
                  key={a}
                  label={actionLabel(a, when)}
                  disabled={busy}
                  onPress={() => onAction(a)}
                />
              ))}
          </View>
        ) : null}
        {reached ? (
          <Button
            label={t('day.logActivity')}
            variant={main ? 'ghost' : 'primary'}
            onPress={onLogActivity}
            disabled={busy}
          />
        ) : null}
      </View>
    </View>
  );
}

/** A compact secondary action on a sunk tile (Cambiar, Quitar, Deshacer…). */
function SmallAction({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, radius, font, minTouch } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: minTouch,
        justifyContent: 'center',
        paddingHorizontal: 14,
        borderRadius: radius.button,
        borderCurve: 'continuous',
        backgroundColor: pressed ? colors.line : colors.sunk,
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <Text style={{ fontFamily: font.family.semibold }}>{label}</Text>
    </PressableScale>
  );
}

interface MoveDayPickerProps {
  fromDay: string;
  today: string;
  busy: boolean;
  onPick: (day: string) => void;
}

/**
 * "Mover a otro día": a compact month grid from this month up to 12 ahead with only today and
 * later days; days that already have a plan are dimmed and cannot be picked.
 */
function MoveDayPicker({ fromDay, today, busy, onPick }: MoveDayPickerProps) {
  const { colors, radius, font, space } = useTheme();
  const current = monthOf(dayDate(today));
  const [month, setMonth] = useState<YearMonth>(() => monthOf(dayDate(fromDay)));
  const calendar = useMonthCalendar(month.year, month.month).data;
  const name = monthName(month.month);

  return (
    <View style={{ gap: 6 }}>
      <Text muted style={{ paddingHorizontal: space.xs }}>
        {t('plan.moveHint')}
      </Text>
      <MonthNav
        month={month}
        prevDisabled={compareMonths(month, current) <= 0}
        nextDisabled={!canGoForward(month, current)}
        onPrev={() => setMonth((m) => shiftMonth(m, -1))}
        onNext={() => setMonth((m) => shiftMonth(m, 1))}
      />
      <WeekdayRow />
      <MonthRows
        month={month}
        renderDay={(day) => {
          const key = monthDayKey(month, day);
          // Until the month loads nothing can be picked (a planned day would look free).
          const cell = calendar ? moveCell(key, today, calendar[day]) : 'taken';
          if (cell === 'hidden') return null;
          const taken = cell === 'taken';
          return (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t(taken ? 'plan.dayTaken' : 'history.day', { day, month: name })}
              accessibilityState={{ disabled: taken || busy }}
              disabled={taken || busy}
              onPress={() => onPick(key)}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
            >
              {({ pressed }) => (
                <View
                  style={{
                    width: DAY,
                    height: DAY,
                    borderRadius: radius.row,
                    borderCurve: 'continuous',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: pressed ? colors.line : taken ? 'transparent' : colors.sunk,
                    borderWidth: key === today ? 2 : 0,
                    borderColor: colors.ink,
                    opacity: taken ? 0.35 : 1,
                  }}
                >
                  <Text
                    tabular
                    style={{
                      fontSize: 20,
                      lineHeight: 24,
                      fontFamily: font.family.condSemibold,
                      color: taken ? colors.muted : colors.ink,
                    }}
                  >
                    {day}
                  </Text>
                </View>
              )}
            </PressableScale>
          );
        }}
      />
    </View>
  );
}
