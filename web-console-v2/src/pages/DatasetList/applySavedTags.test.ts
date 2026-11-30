import { applySavedTags } from './applySavedTags';
import { Dataset } from '../../types/dataset';

const datasets = [
  { dataset_id: 'a', tags: ['old'], version_key: '1' },
  { dataset_id: 'b', tags: [], version_key: '7' },
] as unknown as Dataset[];

describe('applySavedTags', () => {
  it('updates the tags and version_key of the saved dataset only', () => {
    const result = applySavedTags(datasets, 'a', ['new'], { version_key: '2' });
    expect(result[0]).toEqual({
      dataset_id: 'a',
      tags: ['new'],
      version_key: '2',
    });
    expect(result[1]).toBe(datasets[1]);
  });

  it('keeps the old version_key when the response has none', () => {
    expect(
      applySavedTags(datasets, 'a', ['new'], undefined)[0].version_key,
    ).toBe('1');
  });
});
