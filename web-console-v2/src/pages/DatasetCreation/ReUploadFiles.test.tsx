import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReUploadFiles from './ReUploadFiles';

const mockUploadUrls = jest.fn();
const mockUploadToUrl = jest.fn();
const mockGenerateSchema = jest.fn();
let mockFileUploadEnabled = true;

jest.mock('../../services/dataset', () => ({
  useUploadUrls: () => ({ mutateAsync: mockUploadUrls }),
  useUploadToUrl: () => ({ mutate: mockUploadToUrl }),
  useGenerateJsonSchema: () => ({
    mutate: mockGenerateSchema,
    data: undefined,
  }),
  useUpdateDataset: () => ({ mutate: jest.fn() }),
  getDatasetSaveErrorMessage: () => '',
}));

jest.mock('../../services/configData', () => ({
  isFileUploadEnabled: () => mockFileUploadEnabled,
}));

jest.mock('../../contexts/AlertContextProvider', () => ({
  useAlert: () => ({ showAlert: jest.fn() }),
}));

jest.mock('react-router-dom', () => ({
  useParams: () => ({ datasetId: 'demo' }),
}));

jest.mock('../../components/AlertDialog/AlertDialog', () => {
  const MockAlertDialog = ({
    open,
    action,
  }: {
    open: boolean;
    action: () => void;
  }) => (open ? <button onClick={action}>confirm</button> : null);
  return MockAlertDialog;
});

jest.mock('components/Dropzone/FilesPreview', () => {
  const MockFilesPreview = () => null;
  return MockFilesPreview;
});

const mockSampleEvent = { id: 'e1', value: 1 };
jest.mock('./UploadFiles', () => {
  const MockUploadFiles = ({
    setFiles,
    setData,
  }: {
    setFiles: (files: File[]) => void;
    setData: (data: unknown[]) => void;
  }) => {
    const { useEffect } = jest.requireActual('react');
    useEffect(() => {
      setFiles([new File(['{}'], 'sample.json', { type: 'application/json' })]);
      setData([mockSampleEvent]);
    }, [setFiles, setData]);
    return null;
  };
  return MockUploadFiles;
});

const submitNewFile = async () => {
  render(
    <ReUploadFiles
      resetColumns={jest.fn()}
      setUploadLoading={jest.fn()}
      setIsErrorUpload={jest.fn()}
      setUploadError={jest.fn()}
    />,
  );
  fireEvent.click(screen.getByText('Upload'));
  fireEvent.click(screen.getByText('confirm'));
  fireEvent.click(await screen.findByText('Submit'));
};

describe('ReUploadFiles', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('generates the schema without asking for an upload URL when file upload is disabled', async () => {
    mockFileUploadEnabled = false;
    await submitNewFile();

    await waitFor(() => expect(mockGenerateSchema).toHaveBeenCalledTimes(1));
    expect(mockGenerateSchema).toHaveBeenCalledWith({
      _data: {},
      payload: { data: [mockSampleEvent], config: { dataset: 'demo' } },
    });
    expect(mockUploadUrls).not.toHaveBeenCalled();
    expect(mockUploadToUrl).not.toHaveBeenCalled();
  });

  it('uploads the file before generating the schema when file upload is enabled', async () => {
    mockFileUploadEnabled = true;
    mockUploadUrls.mockResolvedValue([
      { preSignedUrl: 'http://store/put', filePath: 'demo/sample.json' },
    ]);
    await submitNewFile();

    await waitFor(() => expect(mockGenerateSchema).toHaveBeenCalledTimes(1));
    expect(mockUploadUrls).toHaveBeenCalledTimes(1);
    expect(mockUploadToUrl).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'http://store/put' }),
    );
  });
});
