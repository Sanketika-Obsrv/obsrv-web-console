import { fireEvent, render, screen } from '@testing-library/react';
import EditDatasetTags from './EditDatasetTags';
import { Dataset } from '../../types/dataset';

const dataset = {
  dataset_id: 'a',
  status: 'Draft',
  tags: ['old'],
  version_key: '1',
} as unknown as Dataset;

test('Save leaves closing to the caller, so a failed save keeps the edits on screen', () => {
  const handleSave = jest.fn();
  const handleClose = jest.fn();
  render(
    <EditDatasetTags
      open
      anchorEl={document.body}
      dataset={dataset}
      handleSave={handleSave}
      handleClose={handleClose}
    />,
  );
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'new' } });
  fireEvent.click(screen.getByRole('button', { name: 'add item' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(handleSave).toHaveBeenCalledWith(dataset, ['old', 'NEW'], ['old']);
  expect(handleClose).not.toHaveBeenCalled();
});
