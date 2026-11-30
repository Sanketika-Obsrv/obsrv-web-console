import _ from 'lodash';
import { flattenObject } from 'services/json-schema';

type PreviewState = {
  success: boolean;
  failed: boolean;
  event?: Record<string, unknown>;
};

export const hasRealSample = (event: unknown): boolean =>
  !_.isEmpty(event) && !_.has(event, '$schema');

// undefined means wait: the preview is still loading and the base event alone would miss joined fields.
export const selectPiiDetectionEvent = (
  ownSample: unknown,
  hasDenormFields: boolean,
  preview: PreviewState,
): Record<string, unknown> | undefined => {
  const baseEvent = hasRealSample(ownSample) ? flattenObject(ownSample) : {};
  if (!hasDenormFields || preview.failed) return baseEvent;
  if (!preview.success) return undefined;
  return hasRealSample(preview.event)
    ? (preview.event as Record<string, unknown>)
    : baseEvent;
};

export type DenormWarning =
  'previewFailed' | 'needsSample' | 'mastersUnavailable' | null;

export const selectDenormWarning = (
  hasDenormFields: boolean,
  hasOwnSample: boolean,
  preview: PreviewState,
  unavailableFields: string[],
): DenormWarning => {
  if (!hasDenormFields) return null;
  if (!hasOwnSample) return 'needsSample';
  if (preview.failed) return 'previewFailed';
  if (preview.success && !_.isEmpty(unavailableFields))
    return 'mastersUnavailable';
  return null;
};
