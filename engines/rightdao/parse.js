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

// A results page always has the search form, so an empty page is a real "no results", not a
// changed page.
export const isSearchPage = ($) => $('form[action="/search"], div.results').length > 0;

export const parseWeb = ($, name) => {
  const results = [];
  const seen = new Set();
  $('div.results > div.item').each((_, el) => {
    const item = $(el);
    const link = item.find('div.title a').first();
    const url = webUrl(link.attr('href'));
    const title = cleanText(link.text());
    if (!url || !title || seen.has(url)) return;
    seen.add(url);
    // Always a string: degoog's scorer calls .replace() on the snippet, so undefined crashes it.
    const snippet = truncate(cleanText(item.find('div.description').first().text()), SNIPPET_MAX);
    results.push({ title, url, snippet, source: name });
  });
  return results;
};
