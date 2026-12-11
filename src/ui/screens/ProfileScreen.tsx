import { useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import {
  defaultWeightStepKg,
  type AppSettings,
  type LanguageSetting,
  type WeightUnit,
} from '../../services';
import {
  Card,
  Chip,
  EditableNumber,
  Icon,
  OptionSheet,
  RecordDisc,
  Screen,
  SectionLabel,
  Segmented,
  Stepper,
  Text,
  type EditableNumberHandle,
  type NumberEntry,
  type SheetOption,
} from '../components';
import { formatDecimal, unitLabel } from '../format';
import { selectionHaptic } from '../haptics';
import { useBackup } from '../hooks/useBackup';
import { useSettings } from '../hooks/useSettings';
import { PLATE_CHOICES, plateColor } from '../plates/logic';
import {
  BAR_RULES,
  BODY_WEIGHT_KG,
  bmiText,
  bodyWeightInputRules,
  bodyWeightText,
  HEIGHT_CM,
  HEIGHT_INPUT_RULES,
  heightText,
  languageLabel,
  LANGUAGES,
  sameStep,
  stepBar,
  stepBodyWeight,
  stepHeight,
  togglePlate,
  typedBodyWeight,
  weightStepLabel,
  weightStepOptions,
} from '../profile/logic';
import { useLocale } from '../LocaleProvider';
import { weightInputValue } from '../numberInput';
import { t, type StringKey } from '../strings';
import { useTheme } from '../theme';
import { plateFill } from '../workout/PlateDiagram';
import { PressableScale } from '../components/PressableScale';

const UNITS: { value: WeightUnit; label: StringKey }[] = [
  { value: 'kg', label: 'profile.unitKg' },
  { value: 'lb', label: 'profile.unitLb' },
];

/** "Días por semana": the weekly goal, 1 to 7. */
const WEEKLY_GOALS = [1, 2, 3, 4, 5, 6, 7];

type Sheet = 'step' | 'language' | null;

/** Extra space above each section heading after the first block. */
const SECTION_GAP = { marginTop: 8 };

/**
 * Perfil: body data with the BMI, a link to the records, the settings (unit, days per week,
 * weight step, language), "Mi gimnasio" (the plates you have and your bar) and the backup. Body data is set with − and +, or by tapping the value to type it.
 */
export function ProfileScreen() {
  // Re-render in a new language or unit at once (see i18n.ts).
  useLocale();
  const router = useRouter();
  const { colors, font } = useTheme();
  const { settings, error, update, reload } = useSettings();
  const backup = useBackup(reload);
  const [sheet, setSheet] = useState<Sheet>(null);

  const changeUnit = (unit: WeightUnit) => {
    selectionHaptic();
    // A default step follows the unit (2,5 kg ↔ 5 lb), as the service does; a custom one stays.
    update((s) =>
      sameStep(s.weightStepKg, defaultWeightStepKg(s.unit))
        ? { unit, weightStepKg: defaultWeightStepKg(unit) }
        : { unit },
    );
  };

  const sheetOptions = (s: AppSettings): SheetOption[] =>
    sheet === 'step'
      ? weightStepOptions(s.unit).map((o) => ({
          label: o.label,
          selected: sameStep(o.kg, s.weightStepKg),
          onPress: () => update({ weightStepKg: o.kg }),
        }))
      : LANGUAGES.map((language: LanguageSetting) => ({
          label: languageLabel(language),
          selected: language === s.language,
          onPress: () => update({ language }),
        }));

  return (
    <Screen>
      <Text variant="title" accessibilityRole="header" style={{ paddingTop: 8 }}>
        {t('profile.title')}
      </Text>

      {error ? (
        <Text muted selectable>
          {error.message}
        </Text>
      ) : null}

      {!settings ? (
        error ? null : (
          <ActivityIndicator
            accessibilityLabel={t('app.loading')}
            color={colors.muted}
            style={{ paddingVertical: 48 }}
          />
        )
      ) : (
        <>
          <Card>
            <SectionLabel>{t('profile.body')}</SectionLabel>
            <BodyRow
              label={t('profile.weight')}
              value={bodyWeightText(settings.bodyWeightKg, settings.unit)}
              decrementLabel={t('profile.lessWeight')}
              incrementLabel={t('profile.moreWeight')}
              decrementDisabled={
                settings.bodyWeightKg !== null && settings.bodyWeightKg <= BODY_WEIGHT_KG.min
              }
              incrementDisabled={
                settings.bodyWeightKg !== null && settings.bodyWeightKg >= BODY_WEIGHT_KG.max
              }
              onStep={(dir) =>
                update((s) => ({ bodyWeightKg: stepBodyWeight(s.bodyWeightKg, dir, s.unit) }))
              }
              entry={{
                ...bodyWeightInputRules(settings.unit),
                value: weightInputValue(settings.bodyWeightKg, settings.unit),
                suffix: unitLabel(settings.unit),
                // Read in the unit shown when typing started (the field keeps this callback).
                onSubmit: (n) => update({ bodyWeightKg: typedBodyWeight(n, settings.unit) }),
              }}
            />
            <BodyRow
              label={t('profile.height')}
              value={heightText(settings.heightCm)}
              decrementLabel={t('profile.lessHeight')}
              incrementLabel={t('profile.moreHeight')}
              decrementDisabled={settings.heightCm !== null && settings.heightCm <= HEIGHT_CM.min}
              incrementDisabled={settings.heightCm !== null && settings.heightCm >= HEIGHT_CM.max}
              onStep={(dir) => update((s) => ({ heightCm: stepHeight(s.heightCm, dir) }))}
              entry={{
                ...HEIGHT_INPUT_RULES,
                value: settings.heightCm,
                suffix: t('profile.cm', { n: '' }).trim(),
                onSubmit: (n) => update({ heightCm: n }),
              }}
            />
            <Text selectable muted={settings.bodyWeightKg === null || settings.heightCm === null}>
              {bmiText(settings.bodyWeightKg, settings.heightCm)}
            </Text>
          </Card>

          <SectionLabel style={SECTION_GAP}>{t('profile.exercises')}</SectionLabel>
          <SettingRow
            title={t('profile.records')}
            leading={<RecordDisc size={22} />}
            onPress={() => router.push('/records')}
          />

          <SectionLabel style={SECTION_GAP}>{t('profile.settings')}</SectionLabel>
          <View style={{ gap: 8 }}>
            <Text style={{ fontFamily: font.family.semibold }}>{t('profile.units')}</Text>
            <Segmented
              accessibilityLabel={t('profile.units')}
              options={UNITS.map((u) => ({ value: u.value, label: t(u.label) }))}
              value={settings.unit}
              onChange={changeUnit}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text style={{ fontFamily: font.family.semibold }}>{t('profile.weeklyGoal')}</Text>
            <Segmented
              accessibilityLabel={t('profile.weeklyGoal')}
              options={WEEKLY_GOALS.map((n) => ({ value: String(n), label: String(n) }))}
              value={String(settings.weeklyGoal)}
              onChange={(v) => {
                selectionHaptic();
                update({ weeklyGoal: Number(v) });
              }}
            />
            <Text variant="small" muted>
              {t('profile.weeklyGoalHint')}
            </Text>
          </View>
          <SettingRow
            title={t('profile.weightStep')}
            value={weightStepLabel(settings.weightStepKg, settings.unit)}
            onPress={() => setSheet('step')}
          />
          <SettingRow
            title={t('profile.language')}
            value={languageLabel(settings.language)}
            onPress={() => setSheet('language')}
          />

          <SectionLabel style={SECTION_GAP}>{t('profile.gym')}</SectionLabel>
          <GymCard settings={settings} update={update} />

          <SectionLabel style={SECTION_GAP}>{t('profile.backup')}</SectionLabel>
          <SettingRow
            title={t('profile.export')}
            onPress={backup.exportData}
            busy={backup.working === 'export'}
            disabled={backup.working !== null}
          />
          <SettingRow
            title={t('profile.import')}
            onPress={backup.importData}
            busy={backup.working === 'import'}
            disabled={backup.working !== null}
          />

          <OptionSheet
            visible={sheet !== null}
            title={sheet === 'step' ? t('profile.weightStepSheet') : t('profile.language')}
            options={sheet === null ? [] : sheetOptions(settings)}
            onClose={() => setSheet(null)}
          />
        </>
      )}
    </Screen>
  );
}

function BodyRow({
  label,
  value,
  entry,
  decrementLabel,
  incrementLabel,
  decrementDisabled,
  incrementDisabled,
  onStep,
}: {
  label: string;
  value: string;
  /** Tap the value to type it. */
  entry: NumberEntry;
  decrementLabel: string;
  incrementLabel: string;
  decrementDisabled: boolean;
  incrementDisabled: boolean;
  onStep: (dir: 1 | -1) => void;
}) {
  const { space } = useTheme();
  const field = useRef<EditableNumberHandle>(null);
  // − and + save a value being typed first, then step from it.
  const step = (dir: 1 | -1) => {
    field.current?.commit();
    onStep(dir);
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Text
          muted
          importantForAccessibility="no"
          accessibilityElementsHidden
          style={{ width: 56 }}
        >
          {label}
        </Text>
        <EditableNumber
          ref={field}
          text={value}
          accessibilityLabel={t('profile.rowValue', { title: label, value })}
          entry={entry}
          textStyle={{ fontSize: 24 }}
          style={{ marginLeft: -space.xs }}
        />
      </View>
      <Stepper
        size="compact"
        style={{ gap: space.xs }}
        decrementLabel={decrementLabel}
        incrementLabel={incrementLabel}
        decrementDisabled={decrementDisabled}
        incrementDisabled={incrementDisabled}
        onDecrement={() => step(-1)}
        onIncrement={() => step(1)}
      />
    </View>
  );
}

/** A tappable settings row: title, optional current value, chevron (or a spinner while busy). */
function SettingRow({
  title,
  value,
  leading,
  onPress,
  busy,
  disabled,
}: {
  title: string;
  value?: string;
  leading?: ReactNode;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}) {
  const { colors, radius, space, font } = useTheme();
  let trailing: ReactNode = <Icon name="chevron" color={colors.muted} size={20} />;
  if (busy) trailing = <ActivityIndicator color={colors.muted} />;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={value ? t('profile.rowValue', { title, value }) : title}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 54,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        borderRadius: radius.button,
        borderCurve: 'continuous',
        backgroundColor: pressed ? colors.sunk : colors.surface,
        opacity: disabled && !busy ? 0.6 : 1,
      })}
    >
      {leading}
      <Text style={{ flex: 1, fontFamily: font.family.semibold }}>{title}</Text>
      {value ? (
        <Text muted tabular>
          {value}
        </Text>
      ) : null}
      {trailing}
    </PressableScale>
  );
}

/**
 * "Mi gimnasio": the plate sizes you have, as chips in the current unit (each with its plate
 * color), and the bar's weight with − and + or typed. They feed the plates shown in a workout.
 */
function GymCard({
  settings,
  update,
}: {
  settings: AppSettings;
  update: (patch: (s: AppSettings) => Partial<AppSettings>) => void;
}) {
  const { colors, radius, font, space } = useTheme();
  const { unit } = settings;
  const lb = unit === 'lb';
  const plates = lb ? settings.platesLb : settings.platesKg;
  const bar = lb ? settings.barWeightLb : settings.barWeightKg;
  const rules = BAR_RULES[unit];
  const unitText = unitLabel(unit);
  const setBar = (n: number) => update(() => (lb ? { barWeightLb: n } : { barWeightKg: n }));
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text style={{ fontFamily: font.family.semibold }}>{t('profile.plates')}</Text>
        <Text variant="small" muted>
          {t('profile.platesHint')}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {PLATE_CHOICES[unit].map((p) => {
          const weight = `${formatDecimal(p)} ${unitText}`;
          return (
            <Chip
              key={p}
              numeric
              label={formatDecimal(p)}
              accessibilityLabel={t('profile.plateA11y', { weight })}
              selected={plates.includes(p)}
              leading={
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: radius.pill,
                    borderWidth: 1.5,
                    borderColor: colors.ink,
                    backgroundColor: plateFill(plateColor(p, unit), colors),
                  }}
                />
              }
              onPress={() => {
                selectionHaptic();
                update((s) =>
                  lb
                    ? { platesLb: togglePlate(s.platesLb, p) }
                    : { platesKg: togglePlate(s.platesKg, p) },
                );
              }}
            />
          );
        })}
      </View>
      <View style={{ gap: space.sm, paddingTop: space.xs }}>
        <Text style={{ fontFamily: font.family.semibold }}>{t('profile.bar')}</Text>
        <Stepper
          value={formatDecimal(bar, rules.decimals)}
          unit={unitText}
          valueLabel={t('profile.bar')}
          entry={{
            ...rules,
            value: bar,
            onSubmit: setBar,
          }}
          decrementLabel={t('profile.lessBar')}
          incrementLabel={t('profile.moreBar')}
          decrementDisabled={bar <= rules.min}
          incrementDisabled={bar >= rules.max}
          onDecrement={() => setBar(stepBar(bar, -1, unit))}
          onIncrement={() => setBar(stepBar(bar, 1, unit))}
        />
      </View>
    </Card>
  );
}
