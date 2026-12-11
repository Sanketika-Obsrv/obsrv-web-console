import _ from 'lodash';

export const API_HEALTH_WINDOW = '15m';
export const API_HEALTH_UNHEALTHY_PERCENT = 5;

// Failed calls as a percentage of all calls over the last 15 minutes. `entity` is a regex, e.g. "data-in" or "data-in|data-out".
const apiCallsInWindow = (metric: string, entity: string) =>
  `sum(increase(${metric}{entity=~"${entity}"}[${API_HEALTH_WINDOW}]))`;
export const apiFailureRatioQuery = (entity: string) =>
  `(${apiCallsInWindow('node_failed_api_calls', entity)} / ${apiCallsInWindow('node_total_api_calls', entity)})*100`;

// 0% green, above 0% up to 5% orange, above 5% red. No calls in the window (no data or 0/0) counts as 0%.
export const parseApiHealth = (response: unknown) => {
  const value = Number(_.get(response, 'data.result[0].value[1]')) || 0;
  if (value > API_HEALTH_UNHEALTHY_PERCENT) return ['UnHealthy', 'error'];
  if (value > 0) return ['Healthy', 'warning'];
  return ['Healthy', 'primary'];
};

// Failure % for the same 15-minute window as the badge, with 2 decimals so small values don't show as 0%.
export const formatFailurePercent = (response: unknown) =>
  `${(Number(_.get(response, 'data.result[0].value[1]')) || 0).toFixed(2)}%`;
