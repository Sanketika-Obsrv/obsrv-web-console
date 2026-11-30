import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import EditDatasetTags from './EditDatasetTags';
import { Dataset } from '../../types/dataset';

const dataset = {
  dataset_id: 'a',
  status: 'Draft',
  tags: ['old'],
  version_key: '1',
} as unknown as Dataset;

const neverSettles = () => new Promise<void>(() => undefined);

const openTagEditor = (handleSave: jest.Mock, handleClose = jest.fn()) => {
  render(
    <EditDatasetTags
      open
      anchorEl={document.body}
      dataset={dataset}
      handleSave={handleSave}
      handleClose={handleClose}
    />,
  );
  return handleClose;
};

const addTagAndSave = () => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'new' } });
  fireEvent.click(screen.getByRole('button', { name: 'add item' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
};

// The real parent catches save errors and leaves the popover open, so a failure resolves without closing.
test('a failed save keeps the edits on screen and re-enables Save', async () => {
  const handleSave = jest.fn().mockResolvedValue(undefined);
  const handleClose = openTagEditor(handleSave);
  addTagAndSave();
  expect(handleSave).toHaveBeenCalledWith(dataset, ['old', 'NEW'], ['old']);
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled(),
  );
  expect(screen.getByText('NEW')).toBeInTheDocument();
  expect(screen.getByRole('textbox')).toBeEnabled();
  expect(handleClose).not.toHaveBeenCalled();
});

test('Save is disabled while saving, so a double click sends one save', () => {
  const handleSave = jest.fn(neverSettles);
  openTagEditor(handleSave);
  addTagAndSave();
  const saving = screen.getByRole('button', { name: 'Saving…' });
  expect(saving).toBeDisabled();
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
  fireEvent.click(saving);
  expect(handleSave).toHaveBeenCalledTimes(1);
});

test('tag input, Add and chip delete are disabled while saving', () => {
  openTagEditor(jest.fn(neverSettles));
  expect(screen.getByTestId('CancelIcon')).toBeInTheDocument();
  addTagAndSave();
  expect(screen.getByRole('textbox')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'add item' })).toBeDisabled();
  expect(screen.queryByTestId('CancelIcon')).not.toBeInTheDocument();
});

test('Discard still closes the popover while a save is in flight', () => {
  const handleClose = openTagEditor(jest.fn(neverSettles));
  addTagAndSave();
  const discard = screen.getByRole('button', { name: 'Discard' });
  expect(discard).toBeEnabled();
  fireEvent.click(discard);
  expect(handleClose).toHaveBeenCalledTimes(1);
});

test('Escape still closes the popover while a save is in flight', () => {
  const handleClose = openTagEditor(jest.fn(neverSettles));
  addTagAndSave();
  fireEvent.keyDown(screen.getByRole('presentation'), { key: 'Escape' });
  expect(handleClose).toHaveBeenCalledTimes(1);
});
