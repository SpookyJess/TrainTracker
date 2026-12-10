import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import {
  defaultWeightStepKg,
  type AppSettings,
  type LanguageSetting,
  type WeightUnit,
} from '../../services';
import {
  Card,
  Icon,
  OptionSheet,
  Screen,
  SectionLabel,
  Segmented,
  Stepper,
  Text,
  type SheetOption,
} from '../components';
import { selectionHaptic } from '../haptics';
import { useBackup } from '../hooks/useBackup';
import { useSettings } from '../hooks/useSettings';
import {
  BODY_WEIGHT_KG,
  bmiText,
  bodyWeightText,
  HEIGHT_CM,
  heightText,
  languageLabel,
  LANGUAGES,
  sameStep,
  stepBodyWeight,
  stepHeight,
  weightStepLabel,
  weightStepOptions,
} from '../profile/logic';
import { useLocale } from '../LocaleProvider';
import { t, type StringKey } from '../strings';
import { useTheme } from '../theme';

const UNITS: { value: WeightUnit; label: StringKey }[] = [
  { value: 'kg', label: 'profile.unitKg' },
  { value: 'lb', label: 'profile.unitLb' },
];

type Sheet = 'step' | 'language' | null;

/**
 * Perfil: body data with the BMI, a link to the records, the settings (unit, weight step,
 * language) and the backup. No keyboard: body data is set with − and +.
 */
export function ProfileScreen() {
  // Re-render in a new language or unit at once (see i18n.ts).
  useLocale();
  const router = useRouter();
  const { colors } = useTheme();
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
            <Text variant="label" accessibilityRole="header">
              {t('profile.body')}
            </Text>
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
            />
            <BodyRow
              label={t('profile.height')}
              value={heightText(settings.heightCm)}
              decrementLabel={t('profile.lessHeight')}
              incrementLabel={t('profile.moreHeight')}
              decrementDisabled={settings.heightCm !== null && settings.heightCm <= HEIGHT_CM.min}
              incrementDisabled={settings.heightCm !== null && settings.heightCm >= HEIGHT_CM.max}
              onStep={(dir) => update((s) => ({ heightCm: stepHeight(s.heightCm, dir) }))}
            />
            <Text selectable muted={settings.bodyWeightKg === null || settings.heightCm === null}>
              {bmiText(settings.bodyWeightKg, settings.heightCm)}
            </Text>
          </Card>

          <SectionLabel>{t('profile.exercises')}</SectionLabel>
          <SettingRow title={t('profile.records')} onPress={() => router.push('/records')} />

          <SectionLabel>{t('profile.settings')}</SectionLabel>
          <View style={{ gap: 8 }}>
            <Text>{t('profile.units')}</Text>
            <Segmented
              accessibilityLabel={t('profile.units')}
              options={UNITS.map((u) => ({ value: u.value, label: t(u.label) }))}
              value={settings.unit}
              onChange={changeUnit}
            />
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

          <SectionLabel>{t('profile.backup')}</SectionLabel>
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
  decrementLabel,
  incrementLabel,
  decrementDisabled,
  incrementDisabled,
  onStep,
}: {
  label: string;
  value: string;
  decrementLabel: string;
  incrementLabel: string;
  decrementDisabled: boolean;
  incrementDisabled: boolean;
  onStep: (dir: 1 | -1) => void;
}) {
  const { font, space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View
        accessible
        accessibilityLabel={t('profile.rowValue', { title: label, value })}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}
      >
        <Text muted style={{ width: 56 }}>
          {label}
        </Text>
        <Text tabular style={{ fontSize: font.size.bodyLarge, fontFamily: font.family.bold }}>
          {value}
        </Text>
      </View>
      <Stepper
        style={{ gap: space.xs }}
        decrementLabel={decrementLabel}
        incrementLabel={incrementLabel}
        decrementDisabled={decrementDisabled}
        incrementDisabled={incrementDisabled}
        onDecrement={() => onStep(-1)}
        onIncrement={() => onStep(1)}
      />
    </View>
  );
}

/** A tappable settings row: title, optional current value, chevron (or a spinner while busy). */
function SettingRow({
  title,
  value,
  onPress,
  busy,
  disabled,
}: {
  title: string;
  value?: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}) {
  const { colors, radius, space, font } = useTheme();
  let trailing: ReactNode = <Icon name="chevron" color={colors.muted} size={20} />;
  if (busy) trailing = <ActivityIndicator color={colors.muted} />;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? t('profile.rowValue', { title, value }) : title}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.card,
        backgroundColor: pressed ? colors.surface2 : colors.surface,
        opacity: disabled && !busy ? 0.6 : 1,
      })}
    >
      <Text style={{ flex: 1, fontFamily: font.family.semibold }}>{title}</Text>
      {value ? (
        <Text muted tabular>
          {value}
        </Text>
      ) : null}
      {trailing}
    </Pressable>
  );
}
