import { MOVEMENT_FAMILIES, groupFamily, routineFamily } from '../families';

describe('groupFamily', () => {
  it('maps every muscle group to its plate family', () => {
    expect(groupFamily('chest')).toBe('push');
    expect(groupFamily('shoulders')).toBe('push');
    expect(groupFamily('triceps')).toBe('push');
    expect(groupFamily('back')).toBe('pull');
    expect(groupFamily('biceps')).toBe('pull');
    expect(groupFamily('legs')).toBe('legs');
    expect(groupFamily('core')).toBe('core');
    expect(groupFamily('cardio')).toBe('core');
  });

  it('gives null for an unknown or missing group', () => {
    expect(groupFamily('neck')).toBeNull();
    expect(groupFamily('')).toBeNull();
    expect(groupFamily(null)).toBeNull();
    expect(groupFamily(undefined)).toBeNull();
  });

  it('lists the four families in plate order', () => {
    expect(MOVEMENT_FAMILIES).toEqual(['push', 'pull', 'legs', 'core']);
  });
});

describe('routineFamily', () => {
  it('is null with no exercises', () => {
    expect(routineFamily([])).toBeNull();
  });

  it('is the family most exercises belong to', () => {
    expect(routineFamily(['back', 'chest', 'triceps', 'shoulders'])).toBe('push');
    expect(routineFamily(['legs', 'legs', 'core', 'back', 'legs'])).toBe('legs');
    // Biceps and back count together as pull.
    expect(routineFamily(['chest', 'back', 'biceps'])).toBe('pull');
  });

  it("breaks a tie with the first exercise's family", () => {
    expect(routineFamily(['back', 'chest'])).toBe('pull');
    expect(routineFamily(['chest', 'back'])).toBe('push');
    expect(routineFamily(['core', 'legs', 'cardio', 'legs'])).toBe('core');
  });

  it('among tied families not including the first, takes the one that appears first', () => {
    expect(routineFamily(['core', 'chest', 'back', 'chest', 'back'])).toBe('push');
  });

  it('ignores unknown groups', () => {
    expect(routineFamily(['neck', 'back'])).toBe('pull');
    expect(routineFamily(['neck'])).toBeNull();
  });
});
