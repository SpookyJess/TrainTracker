import { View } from 'react-native';

import type { Consistency } from '../../services';
import { Text } from '../components';
import { formatMinutes } from '../format';
import { t, tCount } from '../strings';
import { useTheme } from '../theme';
import { gymShare, summaryColumns } from './logic';

/**
 * The consistency summary above the calendar: days and time this week, month and year, the
 * weekly streak and how the month splits between gym and other activities. Numbers do not
 * animate. Until `data` loads it takes no space; a year without entries shows one line.
 */
export function Summary({ data }: { data: Consistency | undefined }) {
  const { colors, radius, space } = useTheme();
  if (!data) return null;

  const card = {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: space.md,
    gap: space.sm,
  };

  const streakLine = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text variant="bodyLarge">
        {t('summary.streak', { weeks: tCount('count.weeks', data.streak.current) })}
      </Text>
      <Text variant="bodyLarge" tabular>
        {t('summary.best', { n: data.streak.best })}
      </Text>
    </View>
  );

  if (data.year.days === 0) {
    return (
      <View style={card}>
        <Text muted>{t('summary.empty')}</Text>
        {data.streak.best > 0 ? streakLine : null}
      </View>
    );
  }

  const columns = summaryColumns(data);
  const share = gymShare(data.month);
  const gym = t('summary.gym', { time: formatMinutes(data.month.gymMinutes) });
  const other = t('summary.other', { time: formatMinutes(data.month.otherMinutes) });

  return (
    <View style={card}>
      {/* One group: each cell reads as "Días entrenados, Semana: 2 de 3". */}
      <View accessible={false} style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1.3 }} />
          {columns.map((c) => (
            <Text
              key={c.key}
              variant="small"
              muted
              style={{ flex: 1, textAlign: 'right' }}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {c.title}
            </Text>
          ))}
        </View>
        {(['days', 'time'] as const).map((row) => {
          const label = t(row === 'days' ? 'summary.days' : 'summary.time');
          return (
            <View key={row} style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Text variant="small" muted style={{ flex: 1.3 }}>
                {label}
              </Text>
              {columns.map((c) => (
                <Text
                  key={c.key}
                  variant="bodyLarge"
                  tabular
                  style={{ flex: 1, textAlign: 'right' }}
                  accessibilityLabel={t('summary.cellA11y', {
                    row: label,
                    column: c.title,
                    value: c[row],
                  })}
                >
                  {c[row]}
                </Text>
              ))}
            </View>
          );
        })}
      </View>

      {streakLine}

      {share !== null ? (
        <View
          accessible
          accessibilityLabel={t('summary.split', { gym, other })}
          style={{ gap: space.xs }}
        >
          <View
            style={{
              flexDirection: 'row',
              height: 14,
              borderRadius: radius.row,
              overflow: 'hidden',
              borderWidth: 1.5,
              borderColor: colors.ink,
            }}
          >
            {share > 0 ? <View style={{ flex: share, backgroundColor: colors.ink }} /> : null}
            {share < 1 ? (
              <View style={{ flex: 1 - share, backgroundColor: colors.plateWhite }} />
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="small" tabular>
              {gym}
            </Text>
            <Text variant="small" tabular>
              {other}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
