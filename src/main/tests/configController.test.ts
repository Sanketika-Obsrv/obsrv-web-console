const loadConfigResponse = async (fileUploadEnabled?: string) => {
    jest.resetModules();
    if (fileUploadEnabled === undefined) delete process.env.FILE_UPLOAD_ENABLED;
    else process.env.FILE_UPLOAD_ENABLED = fileUploadEnabled;
    const controller = (await import('../controllers/config')).default;
    const json = jest.fn();
    const response: any = { setHeader: jest.fn(), json };
    await controller.handler()({} as any, response, jest.fn());
    return json.mock.calls[0][0];
};

describe('config:vars FILE_UPLOAD_ENABLED', () => {
    const original = process.env.FILE_UPLOAD_ENABLED;
    afterAll(() => {
        if (original === undefined) delete process.env.FILE_UPLOAD_ENABLED;
        else process.env.FILE_UPLOAD_ENABLED = original;
    });

    it('is true when the env var is not set', async () => {
        expect((await loadConfigResponse()).FILE_UPLOAD_ENABLED).toBe(true);
    });

    it('is true when the env var is "true"', async () => {
        expect((await loadConfigResponse('true')).FILE_UPLOAD_ENABLED).toBe(true);
    });

    it('is false when the env var is "false"', async () => {
        expect((await loadConfigResponse('false')).FILE_UPLOAD_ENABLED).toBe(false);
    });

    it('is false for "FALSE" and " false "', async () => {
        expect((await loadConfigResponse('FALSE')).FILE_UPLOAD_ENABLED).toBe(false);
        expect((await loadConfigResponse(' false ')).FILE_UPLOAD_ENABLED).toBe(false);
    });
});
