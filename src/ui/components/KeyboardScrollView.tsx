import { KeyboardAvoidingView, ScrollView, type ScrollViewProps } from 'react-native';

const IOS = process.env.EXPO_OS === 'ios';

/**
 * A ScrollView that keeps a focused field above the keyboard. iOS insets the content and
 * scrolls the field into view (`automaticallyAdjustKeyboardInsets`); Android, drawn edge to
 * edge, does not resize the window, so a KeyboardAvoidingView pads the bottom instead and the
 * ScrollView keeps the focused field visible. Taps on buttons still work with the keyboard
 * up; a tap on empty space or a drag hides it (and saves a number being typed, on blur).
 */
export function KeyboardScrollView({ style, ...props }: ScrollViewProps) {
  return (
    <KeyboardAvoidingView style={[{ flex: 1 }, style]} behavior="padding" enabled={!IOS}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        {...props}
        style={{ flex: 1 }}
      />
    </KeyboardAvoidingView>
  );
}
