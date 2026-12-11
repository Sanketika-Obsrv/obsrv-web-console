import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import NoteAltOutlinedIcon from '@mui/icons-material/NoteAltOutlined';
import DatasetlistCard from './DatasetlistCard';
import { Dataset } from 'types/dataset';

// The real theme imports @fontsource CSS, which jest can't parse.
jest.mock('theme', () => ({
  theme: jest.requireActual('@mui/material/styles').createTheme(),
}));

jest.mock('pretty-bytes', () => (value: number) => `${value} B`);

const draft = {
  dataset_id: 'orders',
  name: 'orders',
  status: 'Draft',
  type: 'event',
  tags: [],
} as unknown as Dataset;

// A Live and a Draft card can share a dataset_id, so the action must say which one was clicked.
test('onMenuAction receives the clicked card status', () => {
  const onMenuAction = jest.fn();
  render(
    <DatasetlistCard
      dataset={draft}
      draftDatasetConfigStatus={{
        isIngestionFilled: true,
        isProcessingFilled: false,
        isStorageFilled: false,
        progress: 25,
        isConnectorFilled: false,
      }}
      actions={() => [
        { label: 'Edit Tags', icon: NoteAltOutlinedIcon, type: 'Edit_tag' },
      ]}
      onMenuAction={onMenuAction}
    />,
  );
  fireEvent.click(screen.getByTestId('MoreVertIcon'));
  fireEvent.click(screen.getByText('Edit Tags'));
  expect(onMenuAction).toHaveBeenCalledWith(
    expect.anything(),
    'orders',
    'Edit_tag',
    'Draft',
  );
});

const metrics = {
  total_events: 1234,
  events_today: 12,
  events_yesterday: 34,
  failed_today: 1,
  storage_size_bytes: 2048,
};
const renderCard = (
  dataset: Partial<Dataset>,
  metricsState?: 'ready' | 'loading' | 'unavailable',
) =>
  render(
    <DatasetlistCard
      dataset={
        {
          dataset_id: 'orders',
          name: 'orders',
          status: 'Live',
          health: 'Healthy',
          unhealthy_components: [],
          metrics,
          ...dataset,
        } as Dataset
      }
      draftDatasetConfigStatus={{
        isIngestionFilled: true,
        isProcessingFilled: true,
        isStorageFilled: true,
        progress: 100,
        isConnectorFilled: true,
      }}
      actions={() => []}
      onMenuAction={jest.fn()}
      metricsState={metricsState}
    />,
  );

describe('DatasetlistCard metrics states', () => {
  it('shows health and metrics from the dataset when ready', () => {
    renderCard({});
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(screen.getByText('1234')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('2048 B')).toBeInTheDocument();
    expect(screen.queryByTestId('metric-loading')).not.toBeInTheDocument();
  });

  it('falls back to current_health when the list has no health field', () => {
    renderCard({ health: undefined, current_health: 'UnHealthy' });
    expect(screen.getByText('UnHealthy')).toBeInTheDocument();
  });

  it('shows placeholders while the page metrics are loading', () => {
    renderCard({ health: null, metrics: null }, 'loading');
    expect(screen.getByTestId('health-loading')).toBeInTheDocument();
    expect(screen.getAllByTestId('metric-loading')).toHaveLength(5);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('shows a dash instead of zeros when metrics could not be loaded', () => {
    renderCard({ health: null, metrics: null }, 'unavailable');
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(6);
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('shows a dash for metrics the API returned as null', () => {
    renderCard({
      metrics: { ...metrics, total_events: null, storage_size_bytes: null },
    });
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('shows Purged datasets like Retired ones, without a health column', () => {
    renderCard({ status: 'Purged', health: null });
    expect(screen.queryByText('Current Health')).not.toBeInTheDocument();
    expect(screen.getByText('1234')).toBeInTheDocument();
  });

  it('shows Volume and Size for Retired datasets', () => {
    renderCard({ status: 'Retired', health: null });
    expect(screen.getByText('1234')).toBeInTheDocument();
    expect(screen.getByText('2048 B')).toBeInTheDocument();
  });
});
