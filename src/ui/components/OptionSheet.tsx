import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../strings';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

export interface SheetOption {
  label: string;
  onPress: () => void;
  /** Shows a check (the current choice). */
  selected?: boolean;
  disabled?: boolean;
  /**
   * Run the action only once the sheet has finished closing (e.g. before navigating, so the
   * next screen does not open under a fading sheet). Other actions run right away.
   */
  afterClose?: boolean;
}

export interface OptionSheetProps {
  visible: boolean;
  title?: string;
  options: SheetOption[];
  onClose: () => void;
}

/** Fallback wait for the fade-out where Modal has no onDismiss (Android). */
const CLOSE_MS = 250;

/**
 * Bottom sheet with a list of options and Cancelar. Picking an option closes the sheet and
 * runs its action (after the close for `afterClose` options). Used for the editor's rep ranges
 * and the exercise menu. While fading out it keeps showing the last content it had open.
 */
export function OptionSheet({ visible, title, options, onClose }: OptionSheetProps) {
  const { colors, radius, space, font, minTouch } = useTheme();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState({ title, options });
  if (visible && (shown.title !== title || shown.options !== options)) {
    setShown({ title, options });
  }
  const content = visible ? { title, options } : shown;

  const pending = useRef<(() => void) | null>(null);
  const runPending = () => {
    const action = pending.current;
    pending.current = null;
    action?.();
  };
  useEffect(() => {
    if (visible || Platform.OS === 'ios') return;
    const timer = setTimeout(() => {
      const action = pending.current;
      pending.current = null;
      action?.();
    }, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [visible]);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={runPending}
    >
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.cancel')}
          onPress={onClose}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: colors.scrim,
          }}
        />
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.card,
            borderTopRightRadius: radius.card,
            borderCurve: 'continuous',
            paddingTop: space.md,
            paddingHorizontal: space.lg,
            paddingBottom: insets.bottom + space.md,
            gap: space.xs,
            maxHeight: '80%',
          }}
        >
          {content.title ? (
            <Text
              variant="heading"
              accessibilityRole="header"
              numberOfLines={2}
              style={{ paddingVertical: space.sm, paddingHorizontal: space.xs }}
            >
              {content.title}
            </Text>
          ) : null}
          <ScrollView contentContainerStyle={{ gap: space.xs }}>
            {content.options.map((o) => (
              <Pressable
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
              </Pressable>
            ))}
          </ScrollView>
          <Pressable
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
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
