import React from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http } from './http';
import {
  fetchDatasetList,
  fetchDatasetListMetrics,
  mergeDatasetMetrics,
  resetDatasetListApiProbe,
  useDatasetListMetrics,
} from './dataset';
import { Dataset } from 'types/dataset';

jest.mock('./http', () => ({ http: { post: jest.fn() } }));
jest.mock('pretty-ms', () => () => '');
jest.mock('./clusterMetrics', () => ({ fetchChartData: jest.fn() }));
jest.mock('data/chartsComponents', () => ({}));
jest.mock('services/druid', () => ({ druidQueries: {} }));

const post = http.post as jest.Mock;
const okResponse = (data: unknown) =>
  Promise.resolve({ data: { result: { data } } });
const dataset = (overrides: Partial<Dataset>): Dataset =>
  ({
    dataset_id: 'orders',
    name: 'orders',
    status: 'Live',
    ...overrides,
  }) as Dataset;

describe('mergeDatasetMetrics', () => {
  it('matches rows by dataset id and datasource, so a dataset listed twice gets each row its own size', () => {
    const datasets = [
      dataset({ datasource_ref: 'orders.1_day' }),
      dataset({ datasource_ref: 'orders_druid' }),
    ];
    const metrics = [
      {
        dataset_id: 'orders',
        datasource_ref: 'orders.1_day',
        health: 'Healthy',
        unhealthy_components: [],
        metrics: {
          total_events: 5,
          events_today: 0,
          events_yesterday: 0,
          failed_today: 0,
          storage_size_bytes: 100,
        },
      },
      {
        dataset_id: 'orders',
        datasource_ref: 'orders_druid',
        health: 'Healthy',
        unhealthy_components: [],
        metrics: {
          total_events: 5,
          events_today: 0,
          events_yesterday: 0,
          failed_today: 0,
          storage_size_bytes: 7,
        },
      },
    ];
    const merged = mergeDatasetMetrics(datasets, metrics);
    expect(merged.map((row) => row.metrics?.storage_size_bytes)).toEqual([
      100, 7,
    ]);
  });

  it('gives a card without a datasource_ref the first row for its dataset', () => {
    const merged = mergeDatasetMetrics(
      [dataset({ datasource_ref: undefined })],
      [
        {
          dataset_id: 'orders',
          datasource_ref: 'orders.1_day',
          health: 'UnHealthy',
          unhealthy_components: ['kafka'],
          metrics: null,
        },
        {
          dataset_id: 'orders',
          datasource_ref: 'orders_druid',
          health: 'Healthy',
          unhealthy_components: [],
          metrics: null,
        },
      ],
    );
    expect(merged[0]).toMatchObject({
      health: 'UnHealthy',
      unhealthy_components: ['kafka'],
    });
  });

  it("does not give a card another datasource's metrics when its own datasource_ref has no row", () => {
    const card = dataset({ datasource_ref: 'orders_rollup' });
    const merged = mergeDatasetMetrics(
      [card],
      [
        {
          dataset_id: 'orders',
          datasource_ref: 'orders.1_day',
          health: 'Healthy',
          unhealthy_components: [],
          metrics: {
            total_events: 5,
            events_today: 0,
            events_yesterday: 0,
            failed_today: 0,
            storage_size_bytes: 100,
          },
        },
      ],
    );
    expect(merged[0]).toBe(card);
  });

  it('does not give a Draft or ReadyToPublish card the metrics of its Live dataset', () => {
    const live = dataset({ datasource_ref: 'orders.1_day' });
    const draft = dataset({ status: 'Draft' });
    const readyToPublish = dataset({ status: 'ReadyToPublish' });
    const merged = mergeDatasetMetrics(
      [draft, live, readyToPublish],
      [
        {
          dataset_id: 'orders',
          datasource_ref: 'orders.1_day',
          health: 'Healthy',
          unhealthy_components: [],
          metrics: {
            total_events: 5,
            events_today: 0,
            events_yesterday: 0,
            failed_today: 0,
            storage_size_bytes: 100,
          },
        },
      ],
    );
    expect(merged[0]).toBe(draft);
    expect(merged[2]).toBe(readyToPublish);
    expect(merged[1]).toMatchObject({
      health: 'Healthy',
      metrics: { total_events: 5 },
    });
  });

  it('leaves rows without metrics unchanged, and returns the input when metrics are not loaded yet', () => {
    const draft = dataset({ dataset_id: 'draft-1', status: 'Draft' });
    expect(mergeDatasetMetrics([draft], [])[0]).toBe(draft);
    const datasets = [dataset({})];
    expect(mergeDatasetMetrics(datasets, undefined)).toBe(datasets);
  });
});

const includeMetricsRejected = {
  response: {
    status: 400,
    data: {
      error: {
        code: 'DATASET_LIST_INPUT_INVALID',
        message:
          '#/properties/request/additionalProperties must NOT have additional properties',
      },
    },
  },
};

describe('dataset list service', () => {
  beforeEach(() => {
    post.mockReset();
    resetDatasetListApiProbe();
  });

  it('asks for the list without metrics when includeMetrics is false, and makes no per-dataset health calls', async () => {
    post.mockReturnValueOnce(
      okResponse([dataset({}), dataset({ dataset_id: 'users' })]),
    );
    const response = await fetchDatasetList({ includeMetrics: false });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe('/config/v2/datasets/list');
    expect(post.mock.calls[0][1].request).toMatchObject({
      include_metrics: false,
    });
    expect(response).toMatchObject({ metricsIncluded: false });
    expect(response.datasets).toHaveLength(2);
  });

  it('falls back to the full list when an older API rejects include_metrics with a 400', async () => {
    post.mockReturnValueOnce(Promise.reject(includeMetricsRejected));
    post.mockReturnValueOnce(okResponse([dataset({ health: 'Healthy' })]));
    const response = await fetchDatasetList({ includeMetrics: false });
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].request).not.toHaveProperty('include_metrics');
    expect(response).toMatchObject({ metricsIncluded: true });
  });

  it('stops asking for the list without metrics once an older API has rejected it', async () => {
    post.mockReturnValueOnce(Promise.reject(includeMetricsRejected));
    post.mockReturnValue(okResponse([]));
    await fetchDatasetList({ includeMetrics: false });
    await fetchDatasetList({ includeMetrics: false });
    expect(post).toHaveBeenCalledTimes(3);
    expect(post.mock.calls[2][1].request).not.toHaveProperty('include_metrics');
  });

  it('does not fall back for other 400 errors', async () => {
    const otherBadRequest = {
      response: {
        status: 400,
        data: {
          error: {
            code: 'DATASET_LIST_INPUT_INVALID',
            message: 'Status filter array length exceeds the allowed limit',
          },
        },
      },
    };
    post.mockReturnValueOnce(Promise.reject(otherBadRequest));
    await expect(fetchDatasetList({ includeMetrics: false })).rejects.toEqual(
      otherBadRequest,
    );
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('does not retry for errors other than 400', async () => {
    post.mockReturnValueOnce(Promise.reject({ response: { status: 504 } }));
    await expect(fetchDatasetList({ includeMetrics: false })).rejects.toEqual({
      response: { status: 504 },
    });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('requests page metrics for the given dataset ids', async () => {
    post.mockReturnValueOnce(okResponse([{ dataset_id: 'orders' }]));
    const rows = await fetchDatasetListMetrics(['orders', 'users']);
    expect(post.mock.calls[0][0]).toBe('/config/v2/datasets/list/metrics');
    expect(post.mock.calls[0][1]).toMatchObject({
      id: 'api.datasets.list.metrics',
      request: { dataset_ids: ['orders', 'users'] },
    });
    expect(rows).toEqual([{ dataset_id: 'orders' }]);
  });

  it('splits a large page into requests of at most 20 ids and merges the results', async () => {
    const ids = Array.from({ length: 45 }, (_unused, index) => `ds-${index}`);
    post.mockImplementation(
      (_url: string, body: { request: { dataset_ids: string[] } }) =>
        okResponse(
          body.request.dataset_ids.map((id: string) => ({ dataset_id: id })),
        ),
    );
    const rows = await fetchDatasetListMetrics(ids);
    expect(
      post.mock.calls.map((call) => call[1].request.dataset_ids.length),
    ).toEqual([20, 20, 5]);
    expect(rows.map((row) => row.dataset_id)).toEqual(ids);
  });

  it('shows only the datasets of a failed batch as unavailable', async () => {
    const ids = Array.from({ length: 25 }, (_unused, index) => `ds-${index}`);
    post.mockImplementation(
      (_url: string, body: { request: { dataset_ids: string[] } }) =>
        body.request.dataset_ids.length === 20
          ? Promise.reject({ response: { status: 500 } })
          : okResponse(
              body.request.dataset_ids.map((id: string) => ({
                dataset_id: id,
                health: 'Healthy',
              })),
            ),
    );
    const rows = await fetchDatasetListMetrics(ids);
    expect(rows).toHaveLength(25);
    expect(rows[0]).toEqual({
      dataset_id: 'ds-0',
      health: null,
      unhealthy_components: [],
      metrics: null,
      unavailable: true,
    });
    expect(rows[24]).toMatchObject({ dataset_id: 'ds-24', health: 'Healthy' });
  });

  it('fails when every batch fails, so the page can offer a retry', async () => {
    post.mockReturnValue(Promise.reject({ response: { status: 500 } }));
    await expect(fetchDatasetListMetrics(['a', 'b'])).rejects.toEqual({
      response: { status: 500 },
    });
  });
});

describe('useDatasetListMetrics', () => {
  // Same defaults as the app's queryClient, which drops unused queries immediately (gcTime 0).
  const appClient = () =>
    new QueryClient({
      defaultOptions: {
        queries: {
          refetchOnWindowFocus: false,
          refetchOnMount: 'always',
          gcTime: 0,
          retry: false,
        },
      },
    });
  const withClient = (client: QueryClient) =>
    function QueryWrapper({ children }: { children: React.ReactNode }) {
      return React.createElement(QueryClientProvider, { client }, children);
    };

  beforeEach(() => post.mockReset());

  it('does not request anything when there are no ids or it is disabled', async () => {
    const client = appClient();
    renderHook(() => useDatasetListMetrics([], true), {
      wrapper: withClient(client),
    });
    renderHook(() => useDatasetListMetrics(['orders'], false), {
      wrapper: withClient(client),
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(post).not.toHaveBeenCalled();
  });

  it("keeps a page's metrics when the user goes to another page and back within the stale time", async () => {
    post.mockImplementation(
      (_url: string, body: { request: { dataset_ids: string[] } }) =>
        okResponse(
          body.request.dataset_ids.map((id: string) => ({ dataset_id: id })),
        ),
    );
    const client = appClient();
    const { result, rerender } = renderHook(
      ({ ids }) => useDatasetListMetrics(ids, true),
      {
        wrapper: withClient(client),
        initialProps: { ids: ['a'] },
      },
    );
    await waitFor(() =>
      expect(result.current.data).toEqual([{ dataset_id: 'a' }]),
    );
    rerender({ ids: ['b'] });
    await waitFor(() =>
      expect(result.current.data).toEqual([{ dataset_id: 'b' }]),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));

    rerender({ ids: ['a'] });

    expect(result.current.data).toEqual([{ dataset_id: 'a' }]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('requests again when the page ids change', async () => {
    post.mockImplementation(
      (_url: string, body: { request: { dataset_ids: string[] } }) =>
        okResponse(
          body.request.dataset_ids.map((id: string) => ({ dataset_id: id })),
        ),
    );
    const client = appClient();
    const { result, rerender } = renderHook(
      ({ ids }) => useDatasetListMetrics(ids, true),
      {
        wrapper: withClient(client),
        initialProps: { ids: ['a'] },
      },
    );
    await waitFor(() =>
      expect(result.current.data).toEqual([{ dataset_id: 'a' }]),
    );
    rerender({ ids: ['b'] });
    await waitFor(() =>
      expect(result.current.data).toEqual([{ dataset_id: 'b' }]),
    );
    expect(post).toHaveBeenCalledTimes(2);
  });
});
