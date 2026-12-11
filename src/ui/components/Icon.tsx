import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Stroke icons (2 px on a 24 px grid), drawn as in the approved mockups.
const ICONS = {
  home: <Path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  list: <Path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  calendar: (
    <>
      <Rect x={4} y={5} width={16} height={15} rx={2} />
      <Path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  user: (
    <>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  play: <Path d="M8 5v14l11-7z" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  x: <Path d="M6 6l12 12M18 6L6 18" />,
  grip: <Path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth={3} />,
  check: <Path d="M5 12.5l4.5 4.5L19 7.5" />,
  up: <Path d="M6 15l6-6 6 6" />,
  down: <Path d="M6 9l6 6 6-6" />,
  search: (
    <>
      <Circle cx={11} cy={11} r={6.5} />
      <Path d="M16 16l4.5 4.5" />
    </>
  ),
  dumbbell: <Path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />,
  back: <Path d="M15 5l-7 7 7 7" />,
  chevron: <Path d="M9 5l7 7-7 7" />,
  more: <Path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3} />,
} as const;

export type IconName = keyof typeof ICONS;

export interface IconProps {
  name: IconName;
  color: string;
  size?: number;
  /** Stroke width on the 24 px grid (default 2). */
  strokeWidth?: number;
}

/** Stroke icon; decorative (hidden from screen readers). */
export function Icon({ name, color, size = 20, strokeWidth = 2 }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {ICONS[name]}
    </Svg>
  );
}
