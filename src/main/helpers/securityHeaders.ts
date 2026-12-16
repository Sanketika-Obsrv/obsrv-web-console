import { HelmetOptions } from 'helmet';

export const helmetOptions: HelmetOptions = {
    hsts: {
        maxAge: 31536000, // 1 year in seconds
        includeSubDomains: true,
        preload: true,
    },
    contentSecurityPolicy: {
        directives: {
            // Served over plain HTTP too; see docs/adr/0002-bundle-monaco.md.
            upgradeInsecureRequests: null,
            // Connector forms compile their JSON schema at runtime; see docs/adr/0007-connector-form-csp.md.
            scriptSrc: ["'self'", "'unsafe-eval'"],
        },
    },
};
