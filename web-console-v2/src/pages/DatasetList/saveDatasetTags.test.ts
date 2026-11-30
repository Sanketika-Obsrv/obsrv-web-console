import { saveDatasetTags } from './saveDatasetTags';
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
  it('sends the added and removed tags with the card version_key', async () => {
    const save = jest.fn().mockResolvedValue({ version_key: '2' });
    await saveDatasetTags(
      save,
      datasets,
      draft,
      ['old tag', 'new tag'],
      ['old', 'old tag'],
    );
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

  it('updates tags and version_key on the saved card only, not the Live card with the same id', async () => {
    const save = jest.fn().mockResolvedValue({ version_key: '2' });
    const result = await saveDatasetTags(
      save,
      datasets,
      draft,
      ['new'],
      ['old'],
    );
    expect(result[0]).toEqual({ ...draft, tags: ['new'], version_key: '2' });
    expect(result[1]).toBe(live);
    expect(result[2]).toBe(other);
  });

  it('keeps the old version_key when the response has none', async () => {
    const save = jest.fn().mockResolvedValue(undefined);
    const result = await saveDatasetTags(
      save,
      datasets,
      draft,
      ['new'],
      ['old'],
    );
    expect(result[0].version_key).toBe('1');
  });

  it('rejects without returning an updated list when the save fails', async () => {
    const save = jest.fn().mockRejectedValue({ response: { status: 409 } });
    await expect(
      saveDatasetTags(save, datasets, draft, ['new'], ['old']),
    ).rejects.toEqual({ response: { status: 409 } });
  });
});
