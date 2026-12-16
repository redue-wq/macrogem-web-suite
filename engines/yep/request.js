export const FALLBACK_UA =
  'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';

export const DOMAIN = 'yep.com';
export const ORIGIN = `https://${DOMAIN}`;
export const SEARCH_PATH = '/web/v1/search';
export const RESULTS_PER_PAGE = 20;
export const MAX_PAGE = 1;

export const BLOCKED_STATUSES = [403, 429];
export const CHALLENGE_MARKERS = [
  'just a moment',
  'attention required! | cloudflare',
  'cf-mitigated',
  'challenges.cloudflare.com',
];

export const isCloudflareChallenge = (response, body) => {
  if (response?.headers?.get?.('cf-mitigated') === 'challenge') return true;
  const text = String(body ?? '').toLowerCase();
  return CHALLENGE_MARKERS.some(marker => text.includes(marker));
};

export const buildUrl = (query, page = 1, options = {}) => {
  if (Math.max(1, Number(page) || 1) > MAX_PAGE) return '';
  const params = new URLSearchParams({
    q: query,
    limit: String(RESULTS_PER_PAGE),
  });
  const language = String(options.lang ?? '').trim();
  if (language) {
    params.set('language', language);
    params.set('lang', language);
  }
  return `${ORIGIN}${SEARCH_PATH}?${params.toString()}`;
};

export const buildHeaders = (context) => ({
  'User-Agent': context?.userAgent?.() ?? FALLBACK_UA,
  Accept: 'application/json',
  'Accept-Language': context?.buildAcceptLanguage?.() ?? 'en-US,en;q=0.9',
  Referer: `${ORIGIN}/`,
});
