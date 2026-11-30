import { fireEvent, render, screen } from '@testing-library/react';
import NoteAltOutlinedIcon from '@mui/icons-material/NoteAltOutlined';
import DatasetlistCard from './DatasetlistCard';
import { Dataset } from 'types/dataset';

// The real theme imports @fontsource CSS, which jest can't parse.
jest.mock('theme', () => ({
  theme: jest.requireActual('@mui/material/styles').createTheme(),
}));

jest.mock('services/dataset', () => {
  const empty = () => ({ data: undefined });
  return {
    useDruidDatasource: empty,
    useTotalEvents: empty,
    useTotalEventsToday: empty,
    useTotalEventsYesterday: empty,
    useEventsFailedToday: empty,
  };
});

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
