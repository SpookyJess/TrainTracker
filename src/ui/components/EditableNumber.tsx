import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import {
  Keyboard,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { numberInputText, parseTypedNumber, type NumberInputRules } from '../numberInput';
import { t } from '../strings';
import { useTheme } from '../theme';
import { Text } from './Text';
import { PressableScale } from './PressableScale';

/** What typing a number edits: the value now, its limits and what to do with a new one. */
export interface NumberEntry extends NumberInputRules {
  /** The current value in the unit shown (null when not set: the field starts empty). */
  value: number | null;
  /** Called with the typed value, already rounded and clamped. Not called if it is unchanged. */
  onSubmit: (n: number) => void;
  /** Unit shown after the field while typing ("kg", "reps", "cm"). */
  suffix?: string;
}

export interface EditableNumberHandle {
  /**
   * Saves what has been typed so far, closes the field and hides the keyboard (no-op when not
   * typing). Call it before a − or + so the step applies to the typed value.
   */
  commit: () => void;
}

export interface EditableNumberProps {
  /** The value as shown when not typing ("62,5", "8 reps", "72,5 kg"). */
  text: string;
  accessibilityLabel: string;
  entry: NumberEntry;
  /** Size and font of the value; the field uses the same. */
  textStyle?: StyleProp<TextStyle>;
  /** Height of the field while typing (default 44); match it to a large value. */
  fieldHeight?: number;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<EditableNumberHandle>;
}

interface Session {
  entry: NumberEntry;
  initial: string;
  text: string;
}

/**
 * A value that turns into a numeric field in place when tapped. The typed number is saved on
 * submit, on blur (tap elsewhere) or when the value goes away; empty or invalid input keeps the
 * previous value. The callback in use when typing started gets the value, so a field never
 * writes to something else that took its place meanwhile.
 */
export function EditableNumber({
  text,
  accessibilityLabel,
  entry,
  textStyle,
  fieldHeight,
  style,
  ref,
}: EditableNumberProps) {
  const { colors, radius, font, space, minTouch } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  const session = useRef<Session | null>(null);
  const mounted = useRef(true);

  // Reads only refs and the state setter, so one stable function serves the handlers, the
  // handle and the unmount cleanup.
  const commit = useCallback(() => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    if (mounted.current) setDraft(null);
    const n = parseTypedNumber(s.text, s.entry);
    if (n === null) return;
    if (s.entry.value !== null && n === parseTypedNumber(s.initial, s.entry)) return;
    s.entry.onSubmit(n);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      commit: () => {
        if (!session.current) return;
        commit();
        Keyboard.dismiss();
      },
    }),
    [commit],
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (session.current) {
        commit();
        Keyboard.dismiss();
      }
    };
  }, [commit]);

  const begin = () => {
    const initial = numberInputText(entry.value, entry.decimals);
    session.current = { entry, initial, text: initial };
    setDraft(initial);
  };

  const change = (next: string) => {
    if (session.current) session.current.text = next;
    setDraft(next);
  };

  const shape: ViewStyle = {
    minWidth: minTouch,
    minHeight: minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.row,
  };

  if (draft !== null) {
    return (
      <View style={[shape, { flexDirection: 'row', flexShrink: 1, gap: space.xs }, style]}>
        <TextInput
          autoFocus
          selectTextOnFocus
          value={draft}
          onChangeText={change}
          onSubmitEditing={commit}
          onBlur={commit}
          keyboardType={entry.decimals > 0 ? 'decimal-pad' : 'number-pad'}
          returnKeyType="done"
          maxLength={9}
          accessibilityLabel={accessibilityLabel}
          cursorColor={colors.ink}
          selectionColor={colors.muted}
          style={[
            { fontSize: font.size.bodyLarge, fontFamily: font.family.condBold },
            textStyle,
            font.tabular,
            {
              minWidth: minTouch,
              flexShrink: 1,
              height: fieldHeight ?? minTouch,
              paddingVertical: 0,
              paddingHorizontal: space.xs,
              textAlign: 'center',
              color: colors.ink,
              backgroundColor: colors.surface,
              borderWidth: 2,
              borderColor: colors.ink,
              borderRadius: radius.row,
            },
          ]}
        />
        {entry.suffix ? (
          <Text muted style={{ fontSize: font.size.small }}>
            {entry.suffix}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={t('common.tapToType')}
      onPress={begin}
      style={({ pressed }) => [
        shape,
        { paddingHorizontal: space.xs, backgroundColor: pressed ? colors.sunk : 'transparent' },
        style,
      ]}
    >
      <Text
        tabular
        style={[{ fontSize: font.size.bodyLarge, fontFamily: font.family.condBold }, textStyle]}
      >
        {text}
      </Text>
    </PressableScale>
  );
}
