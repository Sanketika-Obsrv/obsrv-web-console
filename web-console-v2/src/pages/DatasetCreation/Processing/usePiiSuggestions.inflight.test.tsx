import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http } from 'services/http';
import { usePiiSuggestions } from './usePiiSuggestions';

jest.mock('services/http', () => ({ http: { post: jest.fn() } }));

type Props = Parameters<typeof usePiiSuggestions>[0];

const baseProps: Props = {
  datasetId: 'ds1',
  ownSampleEvent: { id: 'S1', email: 'a@b.com' },
  hasDenormFields: false,
  preview: { success: false, failed: false },
  versionKey: 'v1',
};

it('drops an in-flight detection result once the event becomes empty', async () => {
  let resolvePost: (value: unknown) => void = () => undefined;
  (http.post as jest.Mock).mockReturnValue(
    new Promise((resolve) => {
      resolvePost = resolve;
    }),
  );
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result, rerender } = renderHook((p: Props) => usePiiSuggestions(p), {
    initialProps: baseProps,
    wrapper,
  });
  await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1));

  rerender({ ...baseProps, ownSampleEvent: { $schema: 'x' } });
  await act(async () => {
    resolvePost({ data: { result: [{ field: 'email' }] } });
  });

  await waitFor(() =>
    expect(client.getMutationCache().getAll()[0].state.status).toBe('success'),
  );
  // react-query notifies observers on a later tick; let that run before asserting.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  expect(result.current[0]).toEqual([]);
});
