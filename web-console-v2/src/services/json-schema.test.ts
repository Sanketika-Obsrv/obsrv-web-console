import {
  flattenObject,
  isTimestampField,
  keepSchemaKeywords,
  keptRequired,
  pickDenormFieldPaths,
  savedDataSchema,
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

describe('keepSchemaKeywords (Schema page save)', () => {
  const saved = {
    order_id: { type: 'string', format: 'uuid' },
    tier: { type: 'string', enum: ['gold', 'silver'] },
    address: {
      type: 'object',
      required: ['city', 'pin'],
      properties: {
        city: { type: 'string', enum: ['Bengaluru', 'Mysuru'] },
        pin: { type: 'string' },
      },
    },
  };
  // What the table sends back: only the fields it edits.
  const fromTable = {
    order_id: {
      key: 'order_id',
      type: 'string',
      data_type: 'string',
      arrival_format: 'text',
      isRequired: false,
    },
    tier: {
      key: 'tier',
      type: 'string',
      data_type: 'string',
      arrival_format: 'text',
      isRequired: false,
    },
    address: {
      key: 'address',
      type: 'object',
      data_type: 'object',
      arrival_format: 'object',
      isRequired: false,
      properties: {
        city: {
          key: 'city',
          type: 'string',
          data_type: 'string',
          arrival_format: 'text',
          isRequired: false,
        },
      },
    },
  };

  it('keeps enum and format that the table does not edit', () => {
    const result = keepSchemaKeywords(fromTable, saved);
    expect(result.tier.enum).toEqual(['gold', 'silver']);
    expect(result.order_id.format).toBe('uuid');
    expect(result.tier.data_type).toBe('string');
  });

  it('keeps nested enum and drops deleted fields from the nested required list', () => {
    const result = keepSchemaKeywords(fromTable, saved);
    expect(result.address.properties.city.enum).toEqual([
      'Bengaluru',
      'Mysuru',
    ]);
    expect(result.address.required).toEqual(['city']);
    expect(result.address.properties.pin).toBeUndefined();
  });

  it('drops enum when the type was changed on the page', () => {
    const changed = {
      ...fromTable,
      tier: { ...fromTable.tier, type: 'number', data_type: 'number' },
    };
    const result = keepSchemaKeywords(changed, saved);
    expect(result.tier.type).toBe('number');
    expect(result.tier.enum).toBeUndefined();
  });

  it('keeps fields that were added on the page as they are', () => {
    const added = {
      ...fromTable,
      note: {
        key: 'note',
        type: 'string',
        data_type: 'string',
        arrival_format: 'text',
      },
    };
    expect(keepSchemaKeywords(added, saved).note).toEqual(added.note);
  });
});

describe('keptRequired', () => {
  it('keeps the saved required list as a list, minus deleted fields', () => {
    expect(
      keptRequired(['order_id', 'order_time'], { order_id: {}, tier: {} }),
    ).toEqual(['order_id']);
  });
  it('returns an empty list when there is no required list', () => {
    expect(keptRequired(undefined, { order_id: {} })).toEqual([]);
  });
});

describe('isTimestampField (Storage page timestamp key options)', () => {
  it('accepts a field typed by the console data_type', () => {
    expect(isTimestampField({ data_type: 'date-time' })).toBe(true);
    expect(isTimestampField({ data_type: 'epoch' })).toBe(true);
  });
  it('accepts a field from a schema written through the API, which only has format', () => {
    expect(isTimestampField({ type: 'string', format: 'date-time' })).toBe(
      true,
    );
  });
  it('rejects other fields', () => {
    expect(isTimestampField({ type: 'string', data_type: 'string' })).toBe(
      false,
    );
    expect(isTimestampField({ type: 'string', format: 'uuid' })).toBe(false);
  });
});

describe('savedDataSchema', () => {
  const saved = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://example.com/orders.json',
    title: 'Orders',
    description: 'Order events',
    definitions: { money: { type: 'number' } },
    type: 'object',
    properties: { id: { type: 'string' }, old: { type: 'string' } },
    required: ['id', 'old'],
    additionalProperties: false,
  };
  const properties = {
    id: { type: 'string' },
    amount: { $ref: '#/definitions/money' },
  };

  it('keeps top-level keywords the table does not edit', () => {
    const schema = savedDataSchema(saved, properties, true);
    expect(schema).toMatchObject({
      $schema: saved.$schema,
      $id: saved.$id,
      title: 'Orders',
      description: 'Order events',
      definitions: saved.definitions,
    });
  });

  it('uses the edited properties and recomputes required', () => {
    const schema = savedDataSchema(saved, properties, true);
    expect(schema.properties).toEqual(properties);
    expect(schema.required).toEqual(['id']);
    expect(schema.additionalProperties).toBe(true);
  });

  it('drops required when none of its fields are left', () => {
    const schema = savedDataSchema(
      { ...saved, required: ['old'] },
      properties,
      true,
    );
    expect(schema).not.toHaveProperty('required');
  });
});
