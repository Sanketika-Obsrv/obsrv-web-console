import React from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http } from './http';
import { getDatasetSaveErrorMessage, useUpdateDataset } from './dataset';

const mockShowAlert = jest.fn();
jest.mock('contexts/AlertContextProvider', () => ({
  useAlert: () => ({ showAlert: mockShowAlert }),
}));
jest.mock('./http', () => ({ http: { patch: jest.fn() } }));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider
    client={
      new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    }
  >
    {children}
  </QueryClientProvider>
);

const failSave = async (
  error: unknown,
  options?: { suppressErrorAlert?: boolean },
) => {
  (http.patch as jest.Mock).mockRejectedValueOnce(error);
  const { result } = renderHook(() => useUpdateDataset(options), { wrapper });
  result.current.mutate({ data: { dataset_id: 'd1', version_key: '1' } });
  await waitFor(() => expect(result.current.isError).toBe(true));
};

describe('useUpdateDataset error alert', () => {
  beforeEach(() => mockShowAlert.mockReset());

  it('tells the user to refresh on a 409', async () => {
    await failSave({
      response: { status: 409, data: { error: { message: 'outdated' } } },
    });
    expect(mockShowAlert).toHaveBeenCalledWith(
      expect.stringMatching(/updated elsewhere/),
      'error',
    );
  });

  it("shows the API's error message", async () => {
    await failSave({
      response: {
        status: 400,
        data: {
          error: {
            code: 'DATASET_NOT_IN_DRAFT_STATE_TO_UPDATE',
            message: 'Dataset is not in draft state',
          },
        },
      },
    });
    expect(mockShowAlert).toHaveBeenCalledWith(
      'Dataset is not in draft state',
      'error',
    );
  });

  it('falls back to a generic message without a response body', async () => {
    await failSave(new Error('Network Error'));
    expect(mockShowAlert).toHaveBeenCalledWith(
      'Failed to save changes. Please try again.',
      'error',
    );
  });

  it('alerts by default but stays quiet when the caller suppresses it', async () => {
    const error = { response: { status: 500, data: {} } };
    await failSave(error);
    expect(mockShowAlert).toHaveBeenCalledTimes(1);
    mockShowAlert.mockReset();
    await failSave(error, { suppressErrorAlert: true });
    expect(mockShowAlert).not.toHaveBeenCalled();
  });

  it('rejects mutateAsync without alerting when suppressed, so the caller can handle it', async () => {
    (http.patch as jest.Mock).mockRejectedValueOnce({
      response: { status: 409, data: {} },
    });
    const { result } = renderHook(
      () => useUpdateDataset({ suppressErrorAlert: true }),
      { wrapper },
    );
    await expect(
      result.current.mutateAsync({
        data: { dataset_id: 'd1', version_key: '1' },
      }),
    ).rejects.toBeTruthy();
    expect(mockShowAlert).not.toHaveBeenCalled();
  });
});

describe('getDatasetSaveErrorMessage', () => {
  it('prefers error.message, then params.errmsg, then a generic message', () => {
    expect(
      getDatasetSaveErrorMessage({
        response: {
          status: 400,
          data: {
            error: { message: 'from error' },
            params: { errmsg: 'from params' },
          },
        },
      }),
    ).toBe('from error');
    expect(
      getDatasetSaveErrorMessage({
        response: { status: 410, data: { params: { errmsg: 'from params' } } },
      }),
    ).toBe('from params');
    expect(getDatasetSaveErrorMessage(undefined)).toBe(
      'Failed to save changes. Please try again.',
    );
  });
});

describe('useUpdateDataset schema payload', () => {
  it('keeps lists in the schema as lists and still drops suggestions', async () => {
    (http.patch as jest.Mock).mockResolvedValueOnce({ data: { result: {} } });
    const { result } = renderHook(() => useUpdateDataset(), { wrapper });
    result.current.mutate({
      data: {
        dataset_id: 'd1',
        version_key: '1',
        data_schema: {
          type: 'object',
          properties: {
            order_id: { type: 'string', suggestions: [{ message: 'x' }] },
            status: { type: ['string', 'null'], enum: ['new', 'paid'] },
          },
          required: ['order_id'],
        },
      },
    });
    await waitFor(() => expect(http.patch).toHaveBeenCalled());
    const sent = (http.patch as jest.Mock).mock.calls.at(-1)[1].request
      .data_schema;
    expect(sent.required).toEqual(['order_id']);
    expect(sent.properties.status.type).toEqual(['string', 'null']);
    expect(sent.properties.status.enum).toEqual(['new', 'paid']);
    expect(sent.properties.order_id).not.toHaveProperty('suggestions');
  });
});
