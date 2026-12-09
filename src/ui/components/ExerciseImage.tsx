import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { LIBRARY_IMAGES } from '../../library/images';
import { useTheme } from '../theme';
import { Icon } from './Icon';

export interface ExerciseImageProps {
  /** Library image key (exercises.image_start / image_end), e.g. "12-0". */
  imageKey: string | null | undefined;
  /** Square size in px (default 48). */
  size?: number;
  /** Corner radius (default 10). */
  radius?: number;
  /** Accessibility description; images are hidden from screen readers when omitted. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Library image through expo-image; dumbbell on surface2 when the key is missing or unknown. */
export function ExerciseImage({
  imageKey,
  size = 48,
  radius = 10,
  accessibilityLabel,
  style,
}: ExerciseImageProps) {
  const { colors } = useTheme();
  const found =
    imageKey && Object.hasOwn(LIBRARY_IMAGES, imageKey) ? LIBRARY_IMAGES[imageKey] : undefined;
  const source = typeof found === 'number' ? found : undefined;
  const box: ViewStyle = {
    width: size,
    height: size,
    borderRadius: radius,
    backgroundColor: colors.surface2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  };
  return (
    <View
      style={[box, style]}
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
    >
      {source !== undefined ? (
        <Image source={source} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <Icon name="dumbbell" color={colors.muted} size={Math.round(size * 0.5)} />
      )}
    </View>
  );
}
