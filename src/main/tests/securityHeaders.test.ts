import helmet from 'helmet';
import { helmetOptions } from '../helpers/securityHeaders';

const cspHeader = (): string => {
    const headers: Record<string, string> = {};
    const response: any = {
        setHeader: (name: string, value: string) => {
            headers[name.toLowerCase()] = value;
        },
        removeHeader: jest.fn(),
    };
    helmet(helmetOptions)({} as any, response, () => undefined);
    return headers['content-security-policy'];
};

describe('console Content Security Policy', () => {
    it("allows 'unsafe-eval' in script-src so connector forms can compile their schema", () => {
        expect(cspHeader()).toContain("script-src 'self' 'unsafe-eval'");
    });

    it('keeps the rest of the default policy', () => {
        const csp = cspHeader();
        expect(csp).toContain("default-src 'self'");
        expect(csp).toContain("object-src 'none'");
        expect(csp).not.toContain('upgrade-insecure-requests');
    });
});
