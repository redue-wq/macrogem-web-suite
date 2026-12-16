const SNIPPET_MAX = 280;

const cleanText = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '');

const truncate = (value, max) => {
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).trimEnd()}…`;
};

const webUrl = (value) => {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
};

const publishedDate = (item) => {
  const raw = item?.publish_time ?? item?.published_date;
  if (typeof raw !== 'string') return undefined;
  const match = raw.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : undefined;
};

export const isSearchResponse = (data) =>
  Boolean(data) && typeof data === 'object' && Array.isArray(data.results);

export const parseResults = (data, name) => {
  const results = [];
  const seen = new Set();
  for (const item of data?.results ?? []) {
    if (!item || typeof item !== 'object') continue;
    const url = webUrl(item.url);
    const title = cleanText(item.title);
    if (!url || !title || seen.has(url)) continue;
    seen.add(url);
    const snippet = truncate(cleanText(item.description), SNIPPET_MAX);
    const publishedAt = publishedDate(item);
    results.push({
      title,
      url,
      snippet,
      source: name,
      ...(publishedAt ? { publishedAt } : {}),
    });
  }
  return results;
};
