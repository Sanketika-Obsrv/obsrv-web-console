const mockSetupLoaded = jest.fn();

jest.mock('./monacoSetup', () => {
  mockSetupLoaded();
  return {};
});
jest.mock('@monaco-editor/react', () => ({
  __esModule: true,
  default: () => null,
  loader: { config: jest.fn() },
}));
jest.mock('react-split-pane', () => ({
  __esModule: true,
  default: () => null,
}));

// CRA's resetMocks clears calls before each test, so record the import-time call first.
let setupCalls = 0;
beforeAll(() => {
  jest.isolateModules(() => {
    jest.requireActual('./JSONataPlayground');
  });
  setupCalls = mockSetupLoaded.mock.calls.length;
});

test('the playground loads monacoSetup, so Monaco is bundled instead of fetched from the CDN', () => {
  expect(setupCalls).toBe(1);
});

export {};
