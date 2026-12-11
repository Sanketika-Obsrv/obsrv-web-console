import { http } from './http';
import {
  fetchDatasetList,
  fetchDatasetListMetrics,
  mergeDatasetMetrics,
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

  it('falls back to the dataset id when the datasource does not match', () => {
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
      ],
    );
    expect(merged[0]).toMatchObject({
      health: 'UnHealthy',
      unhealthy_components: ['kafka'],
    });
  });

  it('leaves rows without metrics unchanged, and returns the input when metrics are not loaded yet', () => {
    const draft = dataset({ dataset_id: 'draft-1', status: 'Draft' });
    expect(mergeDatasetMetrics([draft], [])[0]).toBe(draft);
    const datasets = [dataset({})];
    expect(mergeDatasetMetrics(datasets, undefined)).toBe(datasets);
  });
});

describe('dataset list service', () => {
  beforeEach(() => post.mockReset());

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
    post.mockReturnValueOnce(Promise.reject({ response: { status: 400 } }));
    post.mockReturnValueOnce(okResponse([dataset({ health: 'Healthy' })]));
    const response = await fetchDatasetList({ includeMetrics: false });
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].request).not.toHaveProperty('include_metrics');
    expect(response).toMatchObject({ metricsIncluded: true });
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
});
