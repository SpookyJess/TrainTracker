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
  'common.cancel': 'Cancelar',
  'common.back': 'Volver',
  'common.error': 'Algo ha fallado',
  'common.more': 'Más opciones',

  // Dates. {day} = 9, {month} = "diciembre".
  'date.long': '{weekday}, {day} de {month}',
  'date.weekday.0': 'Domingo',
  'date.weekday.1': 'Lunes',
  'date.weekday.2': 'Martes',
  'date.weekday.3': 'Miércoles',
  'date.weekday.4': 'Jueves',
  'date.weekday.5': 'Viernes',
  'date.weekday.6': 'Sábado',
  'date.weekdayShort.0': 'D',
  'date.weekdayShort.1': 'L',
  'date.weekdayShort.2': 'M',
  'date.weekdayShort.3': 'X',
  'date.weekdayShort.4': 'J',
  'date.weekdayShort.5': 'V',
  'date.weekdayShort.6': 'S',
  'date.weekdayAbbr.0': 'Dom',
  'date.weekdayAbbr.1': 'Lun',
  'date.weekdayAbbr.2': 'Mar',
  'date.weekdayAbbr.3': 'Mié',
  'date.weekdayAbbr.4': 'Jue',
  'date.weekdayAbbr.5': 'Vie',
  'date.weekdayAbbr.6': 'Sáb',
  'date.month.0': 'enero',
  'date.month.1': 'febrero',
  'date.month.2': 'marzo',
  'date.month.3': 'abril',
  'date.month.4': 'mayo',
  'date.month.5': 'junio',
  'date.month.6': 'julio',
  'date.month.7': 'agosto',
  'date.month.8': 'septiembre',
  'date.month.9': 'octubre',
  'date.month.10': 'noviembre',
  'date.month.11': 'diciembre',
  'date.today': 'Hoy',
  'date.yesterday': 'Ayer',
  'date.daysAgo': 'Hace {n} días',
  'date.never': 'Sin hacer todavía',

  // Counts.
  'count.exercises.one': '{n} ejercicio',
  'count.exercises.other': '{n} ejercicios',
  'count.workouts.one': '{n} entreno',
  'count.workouts.other': '{n} entrenos',

  // Inicio.
  'home.title': 'Inicio',
  'home.nextLabel': 'Hoy toca',
  'home.lastDone': 'última vez {when}',
  'home.start': 'Empezar entreno',
  'home.freeWorkout': 'Entreno libre',
  'home.activeLabel': 'Entreno en curso',
  'home.activeProgress': '{done} de {total} series',
  'home.continue': 'Continuar entreno',
  'home.emptyLabel': 'Empieza aquí',
  'home.emptyTitle': 'Crea tu primera rutina',
  'home.emptyBody': 'Guarda tus ejercicios en una rutina y empieza cada entreno con un toque.',
  'home.createRoutine': 'Crear rutina',
  'home.week': 'Esta semana',
  'home.dayTrained': '{day}, entrenado',
  'home.dayToday': '{day}, hoy',
  'home.otherRoutines': 'Otras rutinas',

  // Rutinas.
  'routines.title': 'Rutinas',
  'routines.new': 'Nueva',
  'routines.newA11y': 'Nueva rutina',
  'routines.start': 'Empezar entreno: {name}',
  'routines.emptyTitle': 'Todavía no tienes rutinas',
  'routines.emptyBody': 'Crea una con el botón «Nueva».',

  // Editor.
  'editor.titleEdit': 'Editar rutina',
  'editor.titleNew': 'Nueva rutina',
  'editor.save': 'Guardar',
  'editor.name': 'Nombre',
  'editor.namePlaceholder': 'Por ejemplo, Pecho y tríceps',
  'editor.exercises': 'Ejercicios',
  'editor.noExercises': 'Añade ejercicios de la biblioteca.',
  'editor.addExercise': 'Añadir ejercicio',
  'editor.sets': '{n} series',
  'editor.setsOne': '1 serie',
  'editor.setsLabel': 'Series',
  'editor.lessSets': 'Menos series',
  'editor.moreSets': 'Más series',
  'editor.reps': '{min}–{max} reps',
  'editor.setsOnly': 'Solo series',
  'editor.seconds': '{n} s',
  'editor.rangeSheetTitle': 'Repeticiones por serie',
  'editor.durationSheetTitle': 'Duración por serie',
  'editor.superset': 'Superserie · alternados',
  'editor.menuUp': 'Subir',
  'editor.menuDown': 'Bajar',
  'editor.menuJoin': 'Unir con el siguiente',
  'editor.menuLeave': 'Separar de la superserie',
  'editor.menuDetail': 'Ver ficha',
  'editor.menuRemove': 'Quitar de la rutina',
  'editor.duplicate': 'Duplicar rutina',
  'editor.delete': 'Borrar rutina',
  'editor.copySuffix': '(copia)',
  'editor.deleteTitle': '¿Borrar la rutina?',
  'editor.deleteBody': 'Los entrenos que ya hiciste con ella se conservan.',
  'editor.deleteConfirm': 'Borrar',
  'editor.discardTitle': '¿Descartar los cambios?',
  'editor.discardConfirm': 'Descartar',
  'editor.keepEditing': 'Seguir editando',
  'editor.notFound': 'Esta rutina ya no existe.',

  // Selector de ejercicios.
  'picker.title': 'Añadir ejercicios',
  'picker.close': 'Cerrar',
  'picker.search': 'Buscar (opcional)',
  'picker.addNone': 'Añadir ejercicios',
  'picker.addOne': 'Añadir 1 ejercicio',
  'picker.addMany': 'Añadir {n} ejercicios',
  'picker.empty': 'No hay ejercicios con ese filtro.',

  // Ficha.
  'detail.start': 'Posición inicial',
  'detail.end': 'Posición final',
  'detail.primary': '{muscle} · principal',
  'detail.howTo': 'Cómo se hace',
  'detail.englishOnly': 'Pasos sin traducir todavía: se muestran en inglés.',
  'detail.noSteps': 'Sin instrucciones.',
  'detail.repRanges': 'Rangos de repeticiones',
  'detail.strength': 'Fuerza',
  'detail.strengthRange': '1–5 reps',
  'detail.hypertrophy': 'Hipertrofia',
  'detail.hypertrophyRange': '6–12 reps',
  'detail.endurance': 'Resistencia',
  'detail.enduranceRange': '12 o más',
  'detail.notFound': 'Este ejercicio no existe.',

  // Entreno en curso.
  'workout.free': 'Entreno libre',
  'workout.finish': 'Terminar',
  'workout.none': 'No hay ningún entreno en curso.',
  'workout.inProgressTitle': 'Ya hay un entreno en curso',
  'workout.inProgressBody': 'Termínalo antes de empezar otro.',
  'workout.continue': 'Continuar',
  'workout.header': 'Entreno en curso · {time}',
  'workout.headerA11y': 'Entreno en curso, {time} transcurrido',
  'workout.target': 'objetivo {target}',
  'workout.seconds': '{n} s',
  'workout.minutes': '{n} min',
  'workout.setsCount': '{n} series',
  'workout.doneCount': '{done}/{total} hechas',
  'workout.superset': 'Superserie',
  'workout.warmupShort': 'C',
  'workout.dropShort': 'D',
  'workout.colSet': 'Serie',
  'workout.colPrevious': 'Anterior',
  'workout.colKg': 'kg',
  'workout.colReps': 'Reps',
  'workout.colTime': 'Tiempo',
  'workout.colMinutes': 'Min',
  'workout.weightTimesReps': '{kg} kg × {reps}',
  'workout.repsOnly': '{reps} reps',
  'workout.suggestUp': 'Sugerencia: sube a {what}',
  'workout.suggestDown': 'Sugerencia: baja a {what}',
  'workout.suggestSame': 'Sugerencia: repite {what}',
  'workout.setRow': 'Serie {label}: {values}. Anterior: {previous}',
  'workout.setRowHint': 'Toca para editarla con los botones; mantén pulsado para cambiar el tipo',
  'workout.kg': '{n} kg',
  'workout.reps': '{n} reps',
  'workout.lessWeight': 'Restar peso',
  'workout.moreWeight': 'Sumar peso',
  'workout.lessReps': 'Restar repeticiones',
  'workout.moreReps': 'Sumar repeticiones',
  'workout.lessTime': 'Restar tiempo',
  'workout.moreTime': 'Sumar tiempo',
  'workout.weightLabel': 'Peso',
  'workout.repsLabel': 'Repeticiones',
  'workout.timeLabel': 'Tiempo',
  'workout.addSet': '+ Añadir serie',
  'workout.addSetA11y': 'Añadir serie',
  'workout.nextExercise': 'Siguiente ejercicio',
  'workout.finishWorkout': 'Terminar entreno',
  'workout.next': 'Siguiente',
  'workout.allDone': 'Todo hecho',
  'workout.addExercise': 'Añadir ejercicio',
  'workout.empty': 'Entreno vacío. Añade ejercicios para empezar.',
  'workout.exerciseMenu': 'Opciones de {name}',
  'workout.menuUp': 'Subir',
  'workout.menuDown': 'Bajar',
  'workout.menuDetail': 'Ver ficha',
  'workout.menuRemove': 'Quitar del entreno',
  'workout.removeTitle': '¿Quitar {name}?',
  'workout.removeBody': 'Se borran también sus series completadas.',
  'workout.removeConfirm': 'Quitar',
  'workout.setKindTitle': 'Tipo de serie',
  'workout.kindNormal': 'Normal',
  'workout.kindWarmup': 'Calentamiento',
  'workout.kindDrop': 'Drop set',
  'workout.deleteSet': 'Borrar serie',
  'workout.finishTitle': '¿Terminar el entreno?',
  'workout.finishBody': '{done} de {total} series completadas.',
  'workout.discardWorkout': 'Descartar entreno',
  'workout.otherExercises': 'Ejercicios',

  // Historial.
  'history.title': 'Historial',
  'history.monthTitle': '{month} {year}',
  'history.monthCount': '{count} en {month}',
  'history.prevMonth': 'Mes anterior',
  'history.nextMonth': 'Mes siguiente',
  'history.day': '{day} de {month}',
  'history.dayTrained': '{day} de {month}, entrenado',
  'history.dayToday': '{day} de {month}, hoy',
  'history.dayTrainedToday': '{day} de {month}, hoy, entrenado',
  'history.sessions': 'Sesiones',
  'history.sessionDay': '{weekday} {day}',
  'history.empty': 'Ningún entreno este mes.',

  // Sesión pasada (modo edición).
  'session.dateWithYear': '{date} de {year}',
  'session.menu': 'Opciones de la sesión',
  'session.delete': 'Borrar sesión',
  'session.deleteTitle': '¿Borrar la sesión?',
  'session.deleteBody': 'Se borran todas sus series. No se puede deshacer.',
  'session.deleteConfirm': 'Borrar',
  'session.notFound': 'Esta sesión ya no existe.',
  'session.empty': 'Esta sesión no tiene ejercicios.',
  'session.menuRemove': 'Quitar de la sesión',
  'session.markDone': 'Marcar como hecho',
} as const;

export type StringKey = keyof typeof es;

/** Text for `key`, with `{name}` placeholders replaced by `params`. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  const text: string = es[key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** "1 ejercicio" / "3 ejercicios". */
export function tCount(base: 'count.exercises' | 'count.workouts', n: number): string {
  return t(n === 1 ? `${base}.one` : `${base}.other`, { n });
}

// Library keys -> Spanish. Unknown keys fall back to the key itself.
const MUSCLE_GROUPS_ES: Record<string, string> = {
  chest: 'Pecho',
  back: 'Espalda',
  shoulders: 'Hombro',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  legs: 'Pierna',
  core: 'Core',
  cardio: 'Cardio',
};

const MUSCLES_ES: Record<string, string> = {
  chest: 'Pecho',
  shoulders: 'Hombro',
  triceps: 'Tríceps',
  biceps: 'Bíceps',
  forearms: 'Antebrazo',
  abdominals: 'Abdomen',
  lats: 'Dorsal',
  middle_back: 'Espalda media',
  lower_back: 'Lumbar',
  traps: 'Trapecio',
  neck: 'Cuello',
  quadriceps: 'Cuádriceps',
  hamstrings: 'Femoral',
  glutes: 'Glúteo',
  calves: 'Gemelos',
  adductors: 'Aductores',
  abductors: 'Abductores',
};

const EQUIPMENT_ES: Record<string, string> = {
  barbell: 'Barra',
  ez_bar: 'Barra Z',
  dumbbell: 'Mancuernas',
  cable: 'Polea',
  machine: 'Máquina',
  bodyweight: 'Peso corporal',
  band: 'Banda elástica',
  kettlebell: 'Pesa rusa',
  exercise_ball: 'Fitball',
  medicine_ball: 'Balón medicinal',
  foam_roll: 'Rodillo',
  other: 'Otro',
};

/** Muscle-group chip label ('legs' -> 'Pierna'). */
export function muscleGroupLabel(key: string): string {
  return MUSCLE_GROUPS_ES[key] ?? key;
}

/** Muscle label ('hamstrings' -> 'Femoral'). */
export function muscleLabel(key: string): string {
  return MUSCLES_ES[key] ?? key;
}

/** Equipment label ('barbell' -> 'Barra'); null when there is none. */
export function equipmentLabel(key: string | null): string | null {
  if (key === null || key === '') return null;
  return EQUIPMENT_ES[key] ?? key;
}
