import { applySavedTags, saveDatasetTags } from './saveDatasetTags';
import { Dataset } from '../../types/dataset';

const draft = {
  dataset_id: 'a',
  status: 'Draft',
  tags: ['old'],
  version_key: '1',
} as unknown as Dataset;
const live = {
  dataset_id: 'a',
  status: 'Live',
  tags: ['old'],
  version_key: '9',
} as unknown as Dataset;
const other = {
  dataset_id: 'b',
  status: 'Draft',
  tags: [],
  version_key: '7',
} as unknown as Dataset;
const datasets = [draft, live, other];

describe('saveDatasetTags', () => {
  it('sends the added and removed tags with the card version_key and returns the new one', async () => {
    const save = jest.fn().mockResolvedValue({ version_key: '2' });
    await expect(
      saveDatasetTags(save, draft, ['old tag', 'new tag'], ['old', 'old tag']),
    ).resolves.toBe('2');
    expect(save).toHaveBeenCalledWith({
      data: {
        dataset_id: 'a',
        version_key: '1',
        tags: [
          { value: 'New Tag', action: 'upsert' },
          { value: 'Old', action: 'remove' },
        ],
      },
    });
  });

  it('rejects when the save fails', async () => {
    const save = jest.fn().mockRejectedValue({ response: { status: 409 } });
    await expect(
      saveDatasetTags(save, draft, ['new'], ['old']),
    ).rejects.toEqual({ response: { status: 409 } });
  });
});

describe('applySavedTags', () => {
  it('updates tags and version_key on the saved card only, not the Live card with the same id', () => {
    const result = applySavedTags(datasets, draft, ['new'], '2');
    expect(result[0]).toEqual({ ...draft, tags: ['new'], version_key: '2' });
    expect(result[1]).toBe(live);
    expect(result[2]).toBe(other);
  });

  it('keeps the old version_key when the response has none', () => {
    expect(
      applySavedTags(datasets, draft, ['new'], undefined)[0].version_key,
    ).toBe('1');
  });
});
