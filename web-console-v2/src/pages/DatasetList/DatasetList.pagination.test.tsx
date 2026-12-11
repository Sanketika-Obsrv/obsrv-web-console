import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import DatasetList from './DatasetList';

const mockFetchDatasetList = jest.fn();
const mockUseDatasetListMetrics = jest.fn();

jest.mock('theme', () => ({
  theme: jest.requireActual('@mui/material/styles').createTheme(),
}));
jest.mock('pretty-bytes', () => (value: number) => `${value} B`);
jest.mock('data/chartsComponents', () => ({}));
jest.mock('services/druid', () => ({ druidQueries: {} }));
jest.mock('services/clusterMetrics', () => ({ fetchChartData: jest.fn() }));
jest.mock(
  '../../components/Loader',
  () =>
    function Loader() {
      return <div>Loading</div>;
    },
);
jest.mock(
  '../../components/Error/Error',
  () =>
    function ErrorPage() {
      return <div>Error</div>;
    },
);
jest.mock(
  '../../components/FilterdropDown/FilterdropDown',
  () =>
    function FilterdropDown() {
      return <div />;
    },
);
jest.mock('./ImportDataset', () => () => null);
jest.mock('./EditDatasetTags', () => () => null);
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('react-intl', () => ({
  FormattedMessage: ({ id }: { id: string }) => <span>{id}</span>,
}));
jest.mock('../../contexts/AlertContextProvider', () => ({
  useAlert: () => ({ showAlert: jest.fn() }),
}));
jest.mock('services/dataset', () => {
  const actual = jest.requireActual('services/dataset');
  return {
    ...actual,
    fetchDatasetList: (args: unknown) => mockFetchDatasetList(args),
    useDatasetListMetrics: (ids: string[], enabled: boolean) =>
      mockUseDatasetListMetrics(ids, enabled),
    useUpdateDataset: () => ({ mutateAsync: jest.fn() }),
    useDatasetExport: () => ({ mutate: jest.fn() }),
    usePublishDataset: () => ({ mutate: jest.fn() }),
  };
});

const pad = (n: number) => String(n).padStart(2, '0');
const liveDatasets = Array.from({ length: 23 }, (_unused, index) => ({
  dataset_id: `ds-${pad(index)}`,
  name: `ds-${pad(index)}`,
  status: 'Live',
  type: 'event',
  updated_date: new Date(Date.UTC(2026, 11, 1) - index * 60000).toISOString(),
}));
const draftDataset = {
  dataset_id: 'draft-1',
  name: 'draft-1',
  status: 'Draft',
  type: 'event',
  updated_date: new Date(Date.UTC(2026, 11, 2)).toISOString(),
};

const lastCall = () =>
  mockUseDatasetListMetrics.mock.calls[
    mockUseDatasetListMetrics.mock.calls.length - 1
  ];

describe('DatasetList pagination with per-page metrics', () => {
  beforeEach(() => {
    mockFetchDatasetList.mockReset();
    mockUseDatasetListMetrics.mockReset();
    mockUseDatasetListMetrics.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
      refetch: jest.fn(),
    });
  });

  it('lists without metrics, shows 20 datasets per page by default and requests metrics only for the visible Live datasets', async () => {
    mockFetchDatasetList.mockResolvedValue({
      datasets: [draftDataset, ...liveDatasets],
      metricsIncluded: false,
    });
    render(<DatasetList />);

    await waitFor(() => expect(screen.getByText('ds-00')).toBeInTheDocument());
    expect(mockFetchDatasetList).toHaveBeenCalledWith({
      includeMetrics: false,
    });
    expect(screen.getByText('draft-1')).toBeInTheDocument();
    expect(screen.getByText('ds-18')).toBeInTheDocument();
    expect(screen.queryByText('ds-19')).not.toBeInTheDocument();
    expect(lastCall()[0]).toEqual(
      liveDatasets.slice(0, 19).map((dataset) => dataset.dataset_id),
    );
    expect(lastCall()[1]).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /next page/i }));

    await waitFor(() => expect(screen.getByText('ds-19')).toBeInTheDocument());
    expect(screen.queryByText('ds-00')).not.toBeInTheDocument();
    expect(lastCall()[0]).toEqual(
      liveDatasets.slice(19, 23).map((dataset) => dataset.dataset_id),
    );
  });

  it('fills the cards with the page metrics once they load', async () => {
    mockFetchDatasetList.mockResolvedValue({
      datasets: liveDatasets.slice(0, 2),
      metricsIncluded: false,
    });
    mockUseDatasetListMetrics.mockReturnValue({
      data: [
        {
          dataset_id: 'ds-00',
          health: 'UnHealthy',
          unhealthy_components: ['kafka'],
          metrics: {
            total_events: 77,
            events_today: 0,
            events_yesterday: 0,
            failed_today: 0,
            storage_size_bytes: 0,
          },
        },
      ],
      isPending: false,
      isError: false,
      refetch: jest.fn(),
    });
    render(<DatasetList />);

    await waitFor(() =>
      expect(screen.getByText('UnHealthy')).toBeInTheDocument(),
    );
    expect(screen.getByText('77')).toBeInTheDocument();
  });

  it('shows a retry notice when the page metrics fail', async () => {
    const refetch = jest.fn();
    mockFetchDatasetList.mockResolvedValue({
      datasets: liveDatasets.slice(0, 2),
      metricsIncluded: false,
    });
    mockUseDatasetListMetrics.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch,
    });
    render(<DatasetList />);

    await waitFor(() =>
      expect(
        screen.getByText('Could not load health and metrics for this page.'),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('keeps showing the last metrics without a warning when only a background refresh fails', async () => {
    mockFetchDatasetList.mockResolvedValue({
      datasets: liveDatasets.slice(0, 1),
      metricsIncluded: false,
    });
    mockUseDatasetListMetrics.mockReturnValue({
      data: [
        {
          dataset_id: 'ds-00',
          health: 'Healthy',
          unhealthy_components: [],
          metrics: {
            total_events: 77,
            events_today: 0,
            events_yesterday: 0,
            failed_today: 0,
            storage_size_bytes: 0,
          },
        },
      ],
      isPending: false,
      isError: true,
      refetch: jest.fn(),
    });
    render(<DatasetList />);

    await waitFor(() => expect(screen.getByText('77')).toBeInTheDocument());
    expect(
      screen.queryByText('Could not load health and metrics for this page.'),
    ).not.toBeInTheDocument();
  });

  it('uses the metrics from the list and does not request page metrics when an older API returned them', async () => {
    mockFetchDatasetList.mockResolvedValue({
      datasets: [
        {
          ...liveDatasets[0],
          health: 'Healthy',
          metrics: {
            total_events: 9,
            events_today: 0,
            events_yesterday: 0,
            failed_today: 0,
            storage_size_bytes: 0,
          },
        },
      ],
      metricsIncluded: true,
    });
    render(<DatasetList />);

    await waitFor(() =>
      expect(screen.getByText('Healthy')).toBeInTheDocument(),
    );
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(lastCall()[1]).toBe(false);
  });
});
