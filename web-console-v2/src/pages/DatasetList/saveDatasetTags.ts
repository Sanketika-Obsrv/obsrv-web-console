import _ from 'lodash';
import { Dataset } from '../../types/dataset';

type SaveDataset = (variables: {
  data: Record<string, unknown>;
}) => Promise<unknown>;

export const saveDatasetTags = async (
  save: SaveDataset,
  dataset: Dataset,
  tags: string[],
  initialTags: string[],
): Promise<string | undefined> => {
  const tagsToAdd = tags.filter((tag) => !initialTags.includes(tag));
  const tagsToRemove = initialTags.filter((tag) => !tags.includes(tag));
  const response = await save({
    data: {
      dataset_id: dataset.dataset_id,
      version_key: dataset.version_key,
      tags: [
        ...tagsToAdd.map((tag) => ({
          value: _.startCase(tag),
          action: 'upsert',
        })),
        ...tagsToRemove.map((tag) => ({
          value: _.startCase(tag),
          action: 'remove',
        })),
      ],
    },
  });
  return _.get(response, 'version_key');
};

// Carry the new version_key forward, or the next save on this card is rejected as outdated (409).
export const applySavedTags = (
  datasets: Dataset[],
  dataset: Dataset,
  tags: string[],
  versionKey: string | undefined,
): Dataset[] =>
  datasets.map((ds) =>
    ds.dataset_id === dataset.dataset_id && ds.status === dataset.status
      ? { ...ds, tags, version_key: versionKey ?? ds.version_key }
      : ds,
  );
