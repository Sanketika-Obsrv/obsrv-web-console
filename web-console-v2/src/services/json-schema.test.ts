import {
  flattenObject,
  pickDenormFieldPaths,
  unflattenObject,
} from './json-schema';

describe('unflattenObject', () => {
  it('nests dotted keys', () => {
    expect(
      unflattenObject({
        student_id: 'STU-1',
        'school.name': 'A',
        'school.address.city': 'B',
      }),
    ).toEqual({
      student_id: 'STU-1',
      school: { name: 'A', address: { city: 'B' } },
    });
  });

  it('lets a joined object replace a same-named scalar, whatever the key order', () => {
    const expected = { student: { grade: 7, gender: 'M' } };
    expect(
      unflattenObject({
        student: 'STU-1',
        'student.grade': 7,
        'student.gender': 'M',
      }),
    ).toEqual(expected);
    expect(
      unflattenObject({
        'student.grade': 7,
        'student.gender': 'M',
        student: 'STU-1',
      }),
    ).toEqual(expected);
  });

  it('keeps arrays and empty input as-is', () => {
    expect(unflattenObject({ 'school.tags': ['a', 'b'] })).toEqual({
      school: { tags: ['a', 'b'] },
    });
    expect(unflattenObject({})).toEqual({});
  });

  it('reverses flattenObject', () => {
    const event = {
      id: 1,
      school: { name: 'A', address: { city: 'B' } },
      tags: ['x'],
    };
    expect(unflattenObject(flattenObject(event))).toEqual(event);
  });

  it('keeps numeric segments as object keys', () => {
    const result = unflattenObject({ 'student.1': 'a' });
    expect(result).toEqual({ student: { '1': 'a' } });
    expect(Array.isArray(result.student)).toBe(false);
  });

  it('keeps brackets in keys literal', () => {
    expect(unflattenObject({ 'school.tags[0]': 'a' })).toEqual({
      school: { 'tags[0]': 'a' },
    });
  });
});

describe('pickDenormFieldPaths', () => {
  it('matches only keys under an out field', () => {
    const event = {
      school_id: 'S1',
      'school.name': 'A',
      'school_details.city': 'B',
      school: 'x',
    };
    expect(pickDenormFieldPaths(event, ['school'])).toEqual(['school.name']);
    expect(pickDenormFieldPaths(event, ['school_details'])).toEqual([
      'school_details.city',
    ]);
  });

  it('supports nested out fields', () => {
    const event = { 'a.b.c': 1, 'a.bc': 2, 'a.x': 3, 'a.b.d.e': 4 };
    expect(pickDenormFieldPaths(event, ['a.b'])).toEqual(['a.b.c', 'a.b.d.e']);
  });

  it('returns nothing for empty out fields or an empty event', () => {
    expect(pickDenormFieldPaths({ 'school.name': 'A' }, [])).toEqual([]);
    expect(pickDenormFieldPaths({}, ['school'])).toEqual([]);
  });
});
