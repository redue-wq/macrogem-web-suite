export const FALLBACK_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';

export const DOMAIN = 'rightdao.com';
export const ORIGIN = `https://${DOMAIN}`;
export const SEARCH_PATH = '/search';
export const RESULTS_PER_PAGE = 12;
export const MAX_PAGE = 5;

export const BLOCKED_STATUSES = [403, 429];

// Right Dao pages through a "start" offset: page 1 has none, page 2 has start=13,
// page 3 has start=25, and so on.
export const buildUrl = (query, page = 1) => {
  const params = new URLSearchParams({ q: query });
  const pageNumber = Math.max(1, Number(page) || 1);
  if (pageNumber > 1) params.set('start', String(RESULTS_PER_PAGE * (pageNumber - 1) + 1));
  return `${ORIGIN}${SEARCH_PATH}?${params.toString()}`;
};

export const buildHeaders = (context) => ({
  'User-Agent': context?.userAgent?.() ?? FALLBACK_UA,
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': context?.buildAcceptLanguage?.() ?? 'en-US,en;q=0.9',
});
