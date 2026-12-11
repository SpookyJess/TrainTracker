import { SPORTS } from '../../domain/sports';
import {
  chosenSport,
  clampDuration,
  dayDate,
  cleanNote,
  initialChoice,
  isActivityView,
  isChosen,
  needsDefault,
  sportChoices,
  sportLabel,
  stepDuration,
} from '../activity/logic';
import { setLanguage } from '../i18n';
import { SPORT_ICON_KEYS, sportShapes } from '../icons/sportShapes';

describe('sportChoices', () => {
  it('lists the fixed sports in order, then the custom names as given', () => {
    const list = sportChoices(['Surf', 'Pilates']);
    expect(list.slice(0, SPORTS.length).map((r) => r.sport)).toEqual([...SPORTS]);
    expect(list.slice(SPORTS.length)).toEqual([
      { sport: 'custom', customName: 'Surf' },
      { sport: 'custom', customName: 'Pilates' },
    ]);
  });

  it('drops loose duplicates and empty names', () => {
    const list = sportChoices(['Surf', ' surf ', 'SÚRF', '  ']);
    expect(list.slice(SPORTS.length)).toEqual([{ sport: 'custom', customName: 'Surf' }]);
  });

  it('keeps the edited or planned custom sport even when it is not in the list', () => {
    const list = sportChoices(['Pilates'], { sport: 'custom', customName: 'Remo' });
    expect(list.slice(SPORTS.length).map((r) => r.customName)).toEqual(['Remo', 'Pilates']);
    const same = sportChoices(['Pilates'], { sport: 'custom', customName: 'pilates' });
    expect(same.slice(SPORTS.length)).toHaveLength(1);
  });

  it('does not add a fixed sport twice', () => {
    expect(sportChoices([], { sport: 'padel', customName: null })).toHaveLength(SPORTS.length);
  });
});

describe('duration', () => {
  it('clamps typed values to whole minutes in 5..600', () => {
    expect(clampDuration(0)).toBe(5);
    expect(clampDuration(37.4)).toBe(37);
    expect(clampDuration(1000)).toBe(600);
    expect(clampDuration(Number.NaN)).toBe(5);
  });

  it('steps to the next multiple of 5 within the range', () => {
    expect(stepDuration(60, 1)).toBe(65);
    expect(stepDuration(60, -1)).toBe(55);
    expect(stepDuration(37, 1)).toBe(40);
    expect(stepDuration(37, -1)).toBe(35);
    expect(stepDuration(5, -1)).toBe(5);
    expect(stepDuration(600, 1)).toBe(600);
    expect(stepDuration(598, 1)).toBe(600);
  });
});

describe('the chosen sport', () => {
  it('is the grid sport, or the typed name when it is usable', () => {
    expect(chosenSport(null)).toBeNull();
    expect(chosenSport({ kind: 'sport', ref: { sport: 'yoga', customName: null } })).toEqual({
      sport: 'yoga',
      customName: null,
    });
    expect(chosenSport({ kind: 'other', name: '  Surf   de remo ' })).toEqual({
      sport: 'custom',
      customName: 'Surf de remo',
    });
    expect(chosenSport({ kind: 'other', name: ' futbol ' })).toEqual({
      sport: 'football',
      customName: null,
    });
    expect(chosenSport({ kind: 'other', name: '   ' })).toBeNull();
    expect(chosenSport({ kind: 'other', name: 'x'.repeat(41) })).toBeNull();
  });

  it('marks the grid chip of the chosen sport, custom names compared loosely', () => {
    const choice = {
      kind: 'sport' as const,
      ref: { sport: 'custom' as const, customName: 'Surf' },
    };
    expect(isChosen(choice, { sport: 'custom', customName: 'surf' })).toBe(true);
    expect(isChosen(choice, { sport: 'yoga', customName: null })).toBe(false);
    expect(isChosen({ kind: 'other', name: 'Surf' }, { sport: 'custom', customName: 'Surf' })).toBe(
      false,
    );
  });
});

describe('needsDefault', () => {
  const surf = { sport: 'custom' as const, customName: 'Surf' };

  it('loads the last duration when nothing was asked for this sport', () => {
    expect(needsDefault(false, null, surf)).toBe(true);
    expect(needsDefault(false, { sport: 'yoga', customName: null }, surf)).toBe(true);
  });

  it('does not ask twice for the same sport, names compared loosely', () => {
    expect(needsDefault(false, { sport: 'custom', customName: 'surf' }, surf)).toBe(false);
  });

  it('keeps a duration the user set', () => {
    expect(needsDefault(true, null, surf)).toBe(false);
  });
});

describe('initial state', () => {
  it('tells an activity to edit from a sport to preselect', () => {
    const activity = {
      id: 3,
      day: '2026-12-09',
      sport: 'custom' as const,
      customName: 'Surf',
      durationMin: 45,
      note: null,
    };
    expect(isActivityView(activity)).toBe(true);
    expect(isActivityView({ sport: 'padel', customName: null })).toBe(false);
    expect(isActivityView(undefined)).toBe(false);
    expect(initialChoice(activity)).toEqual({
      kind: 'sport',
      ref: { sport: 'custom', customName: 'Surf' },
    });
    expect(initialChoice(undefined)).toBeNull();
  });
});

describe('dayDate', () => {
  it('is the local midnight of the day', () => {
    const d = dayDate('2026-12-09');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 9, 0]);
  });
});

describe('texts', () => {
  afterEach(() => setLanguage('es'));

  it('names fixed sports per language and custom ones as written', () => {
    setLanguage('es');
    expect(sportLabel({ sport: 'martial_arts', customName: null })).toBe('Artes marciales');
    setLanguage('en');
    expect(sportLabel({ sport: 'cycling', customName: null })).toBe('Cycling');
    expect(sportLabel({ sport: 'custom', customName: 'Surf' })).toBe('Surf');
  });

  it('cleans the note', () => {
    expect(cleanNote('  ')).toBeNull();
    expect(cleanNote(' buen partido ')).toBe('buen partido');
    expect(cleanNote('x'.repeat(200))).toHaveLength(140);
  });
});

describe('sport pictograms', () => {
  it('has one for every sport plus the custom one', () => {
    expect([...SPORT_ICON_KEYS].sort()).toEqual([...SPORTS, 'custom'].sort());
  });

  it('draws visible shapes with valid paths and paints', () => {
    for (const key of SPORT_ICON_KEYS) {
      const shapes = sportShapes(key);
      expect(shapes.length).toBeGreaterThan(0);
      for (const s of shapes) {
        expect(s.d).toMatch(/^M/);
        expect(s.d).not.toMatch(/NaN|undefined/);
        expect(s.fill || s.stroke).toBeTruthy();
        if (s.stroke) expect(s.width).toBeGreaterThan(0);
      }
    }
  });

  it('uses the accent in every pictogram', () => {
    for (const key of SPORT_ICON_KEYS) {
      expect(sportShapes(key).some((s) => s.fill === 'accent')).toBe(true);
    }
  });
});
