import { useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import { useDetectPiiFields } from 'services/system';
import { selectPiiDetectionEvent } from './piiDetection';

type Params = {
  datasetId: string;
  ownSampleEvent: unknown;
  hasDenormFields: boolean;
  preview: {
    success: boolean;
    failed: boolean;
    event?: Record<string, unknown>;
  };
  versionKey?: string;
};

export type PiiSuggestion = {
  isModified: boolean;
  column: string;
  transformationType: string;
  transformationMode: string;
  dataType: string;
  isSuggestedField: boolean;
};

export const usePiiSuggestions = ({
  datasetId,
  ownSampleEvent,
  hasDenormFields,
  preview,
  versionKey,
}: Params) => {
  const {
    mutate: detectPiiFieldMutate,
    reset: resetDetection,
    data: piiSuggestionResponse,
  } = useDetectPiiFields();
  const [piiSuggestions, setPiiSuggestions] = useState<PiiSuggestion[]>([]);
  const lastDetectedEvent = useRef<string | null>(null);
  const {
    success: previewSuccess,
    failed: previewFailed,
    event: previewEvent,
  } = preview;

  useEffect(() => {
    const eventToCheck = selectPiiDetectionEvent(
      ownSampleEvent,
      hasDenormFields,
      { success: previewSuccess, failed: previewFailed, event: previewEvent },
    );
    if (eventToCheck === undefined) return;
    // A save refetches the dataset and then the preview, usually to the same event; detect it once.
    const eventKey = JSON.stringify([datasetId, eventToCheck]);
    if (eventKey === lastDetectedEvent.current) return;
    lastDetectedEvent.current = eventKey;
    if (_.isEmpty(eventToCheck)) {
      resetDetection();
      setPiiSuggestions([]);
      return;
    }
    detectPiiFieldMutate(
      { event: eventToCheck, datasetId },
      {
        onError: () => {
          lastDetectedEvent.current = null;
          setPiiSuggestions([]);
        },
      },
    );
  }, [
    detectPiiFieldMutate,
    resetDetection,
    datasetId,
    ownSampleEvent,
    hasDenormFields,
    previewSuccess,
    previewFailed,
    previewEvent,
    // Changes on every save, where the event refs stay stable, so a failed detection is retried.
    versionKey,
  ]);

  useEffect(() => {
    if (piiSuggestionResponse !== undefined) {
      const piiSuggestionResult = _.uniqBy(
        _.map(piiSuggestionResponse, (ele: { field: string }) => ({
          isModified: true,
          column: _.get(ele, 'field'),
          transformationType: 'mask',
          transformationMode: 'Strict',
          dataType: 'string',
          isSuggestedField: true,
        })),
        'column',
      );

      setPiiSuggestions(piiSuggestionResult);
    }
  }, [piiSuggestionResponse]);

  return [piiSuggestions, setPiiSuggestions] as const;
};
