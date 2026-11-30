import _ from 'lodash';
import { Dataset } from '../../types/dataset';

// Carry the new version_key forward, or the next save on this dataset is rejected as outdated (409).
export const applySavedTags = (
  datasets: Dataset[],
  datasetId: string,
  tags: string[],
  response: unknown,
): Dataset[] =>
  datasets.map((ds) =>
    ds.dataset_id === datasetId
      ? {
          ...ds,
          tags,
          version_key: _.get(response, 'version_key', ds.version_key),
        }
      : ds,
  );
