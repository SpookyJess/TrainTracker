// All user-facing text. Spanish only for now; English arrives in phase 5 as a second object
// with the same keys.

export const es = {
  'tabs.home': 'Inicio',
  'tabs.routines': 'Rutinas',
  'tabs.history': 'Historial',
  'tabs.profile': 'Perfil',
  'app.loading': 'Cargando…',
  'app.startupError': 'No se pudo abrir la base de datos',
  'common.comingSoon': 'Próximamente.',
} as const;

export type StringKey = keyof typeof es;

export function t(key: StringKey): string {
  return es[key];
}
