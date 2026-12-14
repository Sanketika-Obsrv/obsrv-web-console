import { checkHealthStatus } from './transformers';
import { parseApiHealth } from '../data/apiHealth';

const at = (percent: string) =>
  parseApiHealth({ data: { result: [{ value: [0, percent] }] } });

describe('API health badge (Data In + Data Out)', () => {
  it('is green when no calls failed', () => {
    expect(checkHealthStatus([at('0'), at('0')])).toEqual([
      'Healthy',
      'success',
    ]);
  });

  it('is orange when some calls failed but no API is above 5%', () => {
    expect(checkHealthStatus([at('2'), at('0')])).toEqual([
      'Healthy',
      'warning',
    ]);
  });

  it('is red when one API is above 5%', () => {
    expect(checkHealthStatus([at('2'), at('7.5')])).toEqual([
      'Unhealthy',
      'error',
    ]);
  });
});
