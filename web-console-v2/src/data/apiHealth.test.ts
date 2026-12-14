import {
  API_HEALTH_UNHEALTHY_PERCENT,
  apiFailureRatioQuery,
  formatFailurePercent,
  parseApiHealth,
} from './apiHealth';
import promql from './promql';
import chartsV1Api from './chartsV1/api';

const prom = (value?: string) => ({
  data: { result: value === undefined ? [] : [{ value: [0, value] }] },
});

describe('API health', () => {
  it('is green at 0%, orange above 0% up to 5%, red above 5%', () => {
    expect(parseApiHealth(prom('0'))).toEqual(['Healthy', 'primary']);
    expect(parseApiHealth(prom('0.01'))).toEqual(['Healthy', 'warning']);
    expect(parseApiHealth(prom('5'))).toEqual(['Healthy', 'warning']);
    expect(parseApiHealth(prom('5.01'))).toEqual(['UnHealthy', 'error']);
    expect(API_HEALTH_UNHEALTHY_PERCENT).toBe(5);
  });

  it('is green when there were no calls in the window', () => {
    expect(parseApiHealth(prom())).toEqual(['Healthy', 'primary']);
    expect(parseApiHealth(prom('NaN'))).toEqual(['Healthy', 'primary']);
  });

  it('uses the last 15 minutes with no minimum number of calls', () => {
    const query = apiFailureRatioQuery('data-in');
    expect(query).toContain('[15m]');
    expect(query).not.toContain('60m');
    expect(query).not.toContain('>=');
    expect(promql.api_failure_ratio_data_in.query).toBe(query);
    expect(promql.api_failure_ratio_data_out.query).toBe(
      apiFailureRatioQuery('data-out'),
    );
  });
});

describe('API failure % card', () => {
  it('shows the 15-minute failure % with 2 decimals, so small values are not shown as 0%', () => {
    expect(formatFailurePercent(prom('0.38461'))).toBe('0.38%');
    expect(formatFailurePercent(prom('2.5641'))).toBe('2.56%');
    expect(formatFailurePercent(prom())).toBe('0.00%');
    expect(formatFailurePercent(prom('NaN'))).toBe('0.00%');
  });
});

describe('API health rule has one copy', () => {
  it('keeps no old API health entries or queries next to the live ones', () => {
    expect(
      Object.keys(chartsV1Api).filter((key) =>
        /^api_(health|failure_percent)_data_/.test(key),
      ),
    ).toEqual([]);
    expect(
      Object.keys(promql).filter((key) =>
        key.startsWith('api_failure_percentage_'),
      ),
    ).toEqual([]);
  });
});
