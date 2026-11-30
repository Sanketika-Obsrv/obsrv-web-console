import { act, renderHook } from '@testing-library/react';
import { usePiiSuggestions } from './usePiiSuggestions';

const mockMutate = jest.fn();
const mockReset = jest.fn();
let mockData: unknown;

jest.mock('services/system', () => ({
  useDetectPiiFields: () => ({
    mutate: mockMutate,
    reset: mockReset,
    data: mockData,
  }),
}));

type Props = Parameters<typeof usePiiSuggestions>[0];

const sample = { id: 'S1', email: 'a@b.com' };
const otherSample = { id: 'S2', phone: '123' };
const noDenorm = { success: false, failed: false };

const baseProps: Props = {
  datasetId: 'ds1',
  ownSampleEvent: sample,
  hasDenormFields: false,
  preview: noDenorm,
  versionKey: 'v1',
};

const setup = (props: Props = baseProps) =>
  renderHook((p: Props) => usePiiSuggestions(p), { initialProps: props });

const failLastCall = () =>
  act(() => {
    mockMutate.mock.calls[mockMutate.mock.calls.length - 1][1].onError();
  });

beforeEach(() => {
  mockMutate.mockReset();
  mockReset.mockReset();
  mockData = undefined;
});

describe('usePiiSuggestions', () => {
  it('detects once per distinct event across rerenders', () => {
    const { rerender } = setup();
    rerender({ ...baseProps, ownSampleEvent: { ...sample } });
    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate.mock.calls[0][0]).toEqual({
      event: sample,
      datasetId: 'ds1',
    });

    rerender({ ...baseProps, ownSampleEvent: otherSample });
    expect(mockMutate).toHaveBeenCalledTimes(2);
    expect(mockMutate.mock.calls[1][0].event).toEqual(otherSample);
  });

  it('detects the same event again for a different dataset', () => {
    const { rerender } = setup();
    rerender({ ...baseProps, datasetId: 'ds2' });
    expect(mockMutate).toHaveBeenCalledTimes(2);
    expect(mockMutate.mock.calls[1][0]).toEqual({
      event: sample,
      datasetId: 'ds2',
    });
  });

  it('does not re-detect the same event when versionKey changes', () => {
    const { rerender } = setup();
    rerender({ ...baseProps, versionKey: 'v2' });
    expect(mockMutate).toHaveBeenCalledTimes(1);
  });

  it('retries the same event after a failed call once versionKey changes', () => {
    const { rerender } = setup();
    failLastCall();
    rerender({ ...baseProps });
    expect(mockMutate).toHaveBeenCalledTimes(1);

    rerender({ ...baseProps, versionKey: 'v2' });
    expect(mockMutate).toHaveBeenCalledTimes(2);
    expect(mockMutate.mock.calls[1][0].event).toEqual(sample);
  });

  it('maps the response into suggestion rows, deduped by field', () => {
    const { result, rerender } = setup();
    mockData = [{ field: 'email' }, { field: 'email' }];
    rerender({ ...baseProps });
    expect(result.current[0]).toEqual([
      {
        isModified: true,
        column: 'email',
        transformationType: 'mask',
        transformationMode: 'Strict',
        dataType: 'string',
        isSuggestedField: true,
      },
    ]);
  });

  it('clears suggestions and resets detection when the event is empty', () => {
    const { result, rerender } = setup();
    mockData = [{ field: 'email' }];
    rerender({ ...baseProps });
    expect(result.current[0]).toHaveLength(1);

    rerender({ ...baseProps, ownSampleEvent: { $schema: 'x' } });
    expect(mockReset).toHaveBeenCalledTimes(1);
    expect(result.current[0]).toEqual([]);
    expect(mockMutate).toHaveBeenCalledTimes(1);
  });

  it('clears suggestions when the response is empty', () => {
    const { result, rerender } = setup();
    mockData = [{ field: 'email' }];
    rerender({ ...baseProps });
    expect(result.current[0]).toHaveLength(1);

    mockData = [];
    rerender({ ...baseProps, ownSampleEvent: otherSample });
    expect(result.current[0]).toEqual([]);
  });

  it('clears suggestions when detection fails', () => {
    const { result, rerender } = setup();
    mockData = [{ field: 'email' }];
    rerender({ ...baseProps });
    expect(result.current[0]).toHaveLength(1);

    rerender({ ...baseProps, ownSampleEvent: otherSample });
    failLastCall();
    expect(result.current[0]).toEqual([]);
  });

  it('waits for the denorm preview while it is loading', () => {
    const { rerender } = setup({ ...baseProps, hasDenormFields: true });
    expect(mockMutate).not.toHaveBeenCalled();
    expect(mockReset).not.toHaveBeenCalled();

    const event = { id: 'S1', 'school.email': 'x@y.com' };
    rerender({
      ...baseProps,
      hasDenormFields: true,
      preview: { success: true, failed: false, event },
    });
    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate.mock.calls[0][0].event).toBe(event);
  });
});
