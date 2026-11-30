import { selectDenormWarning, selectPiiDetectionEvent } from './piiDetection';

const loading = { success: false, failed: false };
const failed = { success: false, failed: true };
const loaded = (event: Record<string, unknown>) => ({
  success: true,
  failed: false,
  event,
});

describe('selectPiiDetectionEvent', () => {
  const own = { id: 'S1', contact: { email: 'a@b.com' } };

  it('uses the flattened own sample when there is no denorm', () => {
    expect(selectPiiDetectionEvent(own, false, loading)).toEqual({
      id: 'S1',
      'contact.email': 'a@b.com',
    });
  });

  it('waits for the preview while it is loading', () => {
    expect(selectPiiDetectionEvent(own, true, loading)).toBeUndefined();
  });

  it('uses the preview once loaded', () => {
    const event = { id: 'S1', 'school.email': 'x@y.com' };
    expect(selectPiiDetectionEvent(own, true, loaded(event))).toBe(event);
  });

  it('falls back to the own sample when the preview fails or is empty', () => {
    expect(selectPiiDetectionEvent(own, true, failed)).toEqual({
      id: 'S1',
      'contact.email': 'a@b.com',
    });
    expect(selectPiiDetectionEvent(own, true, loaded({}))).toEqual({
      id: 'S1',
      'contact.email': 'a@b.com',
    });
  });

  it('returns an empty event when the own sample is empty or a $schema placeholder', () => {
    expect(selectPiiDetectionEvent({}, false, loading)).toEqual({});
    expect(
      selectPiiDetectionEvent(
        { $schema: 'x', properties: {} },
        true,
        loaded({}),
      ),
    ).toEqual({});
  });
});

describe('selectDenormWarning', () => {
  it('shows nothing without denorm fields', () => {
    expect(selectDenormWarning(false, false, failed, ['a'])).toBeNull();
  });

  it('reports a failed preview over stale unavailable fields', () => {
    expect(selectDenormWarning(true, true, failed, ['school'])).toBe(
      'previewFailed',
    );
  });

  it('asks for sample data when the dataset has none, instead of blaming masters', () => {
    expect(
      selectDenormWarning(true, false, loaded({}), ['school', 'student']),
    ).toBe('needsSample');
  });

  it('asks for sample data rather than a reload when the preview also failed', () => {
    expect(selectDenormWarning(true, false, failed, ['school'])).toBe(
      'needsSample',
    );
  });

  it('names unavailable masters only for a loaded preview with a real own sample', () => {
    expect(selectDenormWarning(true, true, loaded({ id: 1 }), ['school'])).toBe(
      'mastersUnavailable',
    );
    expect(selectDenormWarning(true, true, loading, ['school'])).toBeNull();
    expect(selectDenormWarning(true, true, loaded({ id: 1 }), [])).toBeNull();
  });
});
