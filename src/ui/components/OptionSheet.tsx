import { useRef } from 'react';
import { ScrollView } from 'react-native';

import { t } from '../strings';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Sheet } from './Sheet';
import { Text } from './Text';

export interface SheetOption {
  label: string;
  onPress: () => void;
  /** Shows a check (the current choice). */
  selected?: boolean;
  disabled?: boolean;
  /**
   * Run the action only once the sheet has finished closing (e.g. before navigating, so the
   * next screen does not open under a closing sheet). Other actions run right away.
   */
  afterClose?: boolean;
}

export interface OptionSheetProps {
  visible: boolean;
  title?: string;
  options: SheetOption[];
  onClose: () => void;
}

/**
 * Bottom sheet with a list of options and Cancelar (see Sheet for how it opens, drags and
 * closes). Picking an option closes the sheet and runs its action (after the close for
 * `afterClose` options).
 */
export function OptionSheet({ visible, title, options, onClose }: OptionSheetProps) {
  const { colors, radius, space, font, minTouch } = useTheme();
  /** An `afterClose` option's action, run once the sheet is gone. */
  const pending = useRef<(() => void) | null>(null);
  const runPending = () => {
    const action = pending.current;
    pending.current = null;
    action?.();
  };
  return (
    <Sheet visible={visible} title={title} onClose={onClose} onClosed={runPending}>
      <>
        <ScrollView contentContainerStyle={{ gap: space.xs }}>
          {options.map((o) => (
            <PressableScale
              key={o.label}
              accessibilityRole="button"
              accessibilityLabel={o.label}
              accessibilityState={{ selected: !!o.selected, disabled: !!o.disabled }}
              disabled={o.disabled}
              onPress={() => {
                if (o.afterClose) pending.current = o.onPress;
                onClose();
                if (!o.afterClose) o.onPress();
              }}
              style={({ pressed }) => ({
                minHeight: minTouch + 4,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: space.md,
                borderRadius: radius.row,
                borderCurve: 'continuous',
                backgroundColor: pressed || o.selected ? colors.sunk : 'transparent',
                opacity: o.disabled ? 0.4 : 1,
              })}
            >
              <Text
                style={{
                  fontSize: font.size.bodyLarge,
                  fontFamily: o.selected ? font.family.bold : font.family.medium,
                }}
              >
                {o.label}
              </Text>
              {o.selected ? (
                <Icon name="check" color={colors.ink} size={20} strokeWidth={2.6} />
              ) : null}
            </PressableScale>
          ))}
        </ScrollView>
        <PressableScale
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => ({
            minHeight: minTouch + 4,
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: space.xs,
            borderRadius: radius.button,
            borderCurve: 'continuous',
            borderWidth: 1.5,
            borderColor: colors.line,
            backgroundColor: pressed ? colors.sunk : 'transparent',
          })}
        >
          <Text style={{ fontSize: font.size.bodyLarge, fontFamily: font.family.semibold }}>
            {t('common.cancel')}
          </Text>
        </PressableScale>
      </>
    </Sheet>
  );
}
