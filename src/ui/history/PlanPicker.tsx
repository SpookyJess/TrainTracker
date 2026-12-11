import { useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { CUSTOM_SPORT_MAX_LENGTH, type PlanTarget, type PlanView } from '../../services';
import { sameSport } from '../../domain/sports';
import { chosenSport, sportChoices } from '../activity/logic';
import { SportGrid } from '../activity/SportGrid';
import { Button, ListRow, Segmented, Text } from '../components';
import { useActivityActions } from '../hooks/useActivities';
import { useRoutines } from '../hooks/useRoutines';
import { t, tCount } from '../strings';
import { useTheme } from '../theme';

export interface PlanPickerProps {
  /** The plan being changed ("Cambiar"): its routine or sport is marked. */
  current?: PlanView | null;
  /** While a write is in flight. */
  busy: boolean;
  onPick: (target: PlanTarget) => void;
}

type Segment = 'routines' | 'sports';

/**
 * "Planear" / "Cambiar": two segments, Rutinas (each with its family notch) and Deportes (the
 * sport grid with the custom names already used, and "Otra…" to write one). One tap on a
 * routine or a sport picks it.
 */
export function PlanPicker({ current, busy, onPick }: PlanPickerProps) {
  const { colors, radius, font, space } = useTheme();
  const routines = useRoutines();
  const activityActions = useActivityActions();
  const [segment, setSegment] = useState<Segment>(
    current?.kind === 'sport' ? 'sports' : 'routines',
  );
  const [customNames, setCustomNames] = useState<string[]>([]);
  const [other, setOther] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    activityActions.customSports().then(
      (names) => {
        if (live) setCustomNames(names);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [activityActions]);

  const currentSport = current?.sport ?? null;
  const choices = useMemo(
    () => sportChoices(customNames, currentSport),
    [customNames, currentSport],
  );
  const otherRef = other === null ? null : chosenSport({ kind: 'other', name: other });

  const list = routines.data?.routines;

  return (
    <View style={{ gap: space.md }}>
      <Segmented<Segment>
        accessibilityLabel={t('plan.kind')}
        value={segment}
        onChange={setSegment}
        options={[
          { value: 'routines', label: t('plan.routines') },
          { value: 'sports', label: t('plan.sports') },
        ]}
      />
      {segment === 'routines' ? (
        <View style={{ gap: space.sm }}>
          {list && list.length === 0 ? (
            <Text muted style={{ paddingHorizontal: space.xs }}>
              {t('plan.noRoutines')}
            </Text>
          ) : null}
          {list?.map((r) => {
            const selected = current?.routineId === r.id;
            return (
              <ListRow
                key={r.id}
                condensed
                family={r.family}
                title={r.name}
                subtitle={tCount('count.exercises', r.exerciseCount)}
                onPress={busy ? undefined : () => onPick({ routineId: r.id })}
                trailing={null}
                style={{
                  backgroundColor: colors.sunk,
                  borderWidth: selected ? 2 : 0,
                  borderColor: colors.ink,
                }}
              />
            );
          })}
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          <SportGrid
            choices={choices}
            isSelected={(ref) =>
              other === null && currentSport !== null && sameSport(currentSport, ref)
            }
            onPick={(ref) => {
              if (!busy) onPick(ref);
            }}
            other={{ selected: other !== null, onPress: () => setOther((o) => o ?? '') }}
          />
          {other !== null ? (
            <>
              <TextInput
                autoFocus
                value={other}
                onChangeText={setOther}
                placeholder={t('activity.otherPlaceholder')}
                placeholderTextColor={colors.muted}
                accessibilityLabel={t('activity.otherName')}
                maxLength={CUSTOM_SPORT_MAX_LENGTH}
                autoCapitalize="sentences"
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (otherRef && !busy) onPick(otherRef);
                }}
                cursorColor={colors.ink}
                selectionColor={colors.muted}
                style={{
                  minHeight: 48,
                  paddingHorizontal: 14,
                  borderRadius: radius.button,
                  borderCurve: 'continuous',
                  borderWidth: 1.5,
                  borderColor: colors.line,
                  backgroundColor: colors.surface,
                  color: colors.ink,
                  fontFamily: font.family.condSemibold,
                  fontSize: 20,
                }}
              />
              <Button
                label={t('plan.plan')}
                disabled={!otherRef || busy}
                onPress={() => {
                  if (otherRef) onPick(otherRef);
                }}
              />
            </>
          ) : null}
        </View>
      )}
    </View>
  );
}
