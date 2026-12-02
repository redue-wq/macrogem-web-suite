// Wikipedia summary card, shown below results when a Wikipedia article is in
// them. Modelled on the official GitHub slot: it keys off result URLs rather
// than guessing from the query, so it works on any language Wikipedia.
const UA = "degoog-wikipedia-slot/1.0";
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 100;

const cache = new Map(); // host|title -> { at, summary, rows }
let template = "";
let maxArticles = 1;
let showInfobox = true;
let showImage = true;

const _esc = (s) =>
  typeof s === "string"
    ? s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    : "";

const _plain = (s) =>
  String(s ?? "")
    // Wikipedia encodes reference brackets as numeric entities.
    .replace(/&#91;|&#x5b;/gi, "[")
    .replace(/&#93;|&#x5d;/gi, "]")
    .replace(/<[^>]+>/g, "")
    .replace(/\[\d+\]/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ")
    .trim();

const _articles = (results) => {
  const found = new Map();
  if (!Array.isArray(results)) return [];
  for (const r of results) {
    let url;
    try {
      url = new URL(String(r?.url ?? ""));
    } catch {
      continue;
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    // Only real Wikipedia subdomains; avoids arbitrary hosts reaching the API.
    if (!/^[a-z]{2,3}\.wikipedia\.org$/.test(host)) continue;
    if (!url.pathname.startsWith("/wiki/")) continue;
    let title;
    try {
      title = decodeURIComponent(url.pathname.slice(6)).replace(/_/g, " ").trim();
    } catch {
      continue;
    }
    if (!title || title.startsWith("Special:") || title.startsWith("File:")) continue;
    const key = `${host}|${title.toLowerCase()}`;
    if (!found.has(key)) found.set(key, { host, title, pageUrl: url.toString() });
  }
  return [...found.values()].slice(0, maxArticles);
};

const _get = (key) => {
  const e = cache.get(key);
  if (!e) return null;
  if (Date.now() - e.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return e;
};

const _set = (key, value) => {
  if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), ...value });
};

const _summary = async (host, title, fetchFn) => {
  const url = `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`;
  const res = await fetchFn(url, { headers: { Accept: "application/json", "User-Agent": UA } });
  if (!res.ok) return null;
  const d = await res.json();
  if (!d || d.type === "disambiguation") return null;
  return d;
};

const _infoboxRows = (html) => {
  const table = String(html ?? "").match(
    /<table[^>]*class=["'][^"']*infobox[^"']*["'][^>]*>([\s\S]*?)<\/table>/i,
  );
  if (!table) return [];
  const rows = [];
  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let m;
  while ((m = rowRe.exec(table[1])) && rows.length < 12) {
    const th = m[1].match(/<th\b[^>]*>([\s\S]*?)<\/th>/i);
    const td = m[1].match(/<td\b[^>]*>([\s\S]*?)<\/td>/i);
    if (!th || !td) continue;
    const key = _plain(th[1]);
    const value = _plain(td[1]);
    if (key && value && key.length <= 40 && value.length <= 180) rows.push([key, value]);
  }
  return rows;
};

const _rows = async (host, title, fetchFn) => {
  const url =
    `https://${host}/w/api.php?action=parse&page=${encodeURIComponent(title)}` +
    `&prop=text&format=json&formatversion=2`;
  const res = await fetchFn(url, { headers: { Accept: "application/json", "User-Agent": UA } });
  if (!res.ok) return [];
  const data = await res.json();
  return _infoboxRows(data?.parse?.text);
};

const _render = (data) => template.replace(/\{\{(\w+)\}\}/g, (_, key) => data[key] ?? "");

export const slot = {
  isClientExposed: false,
  id: "redue-wikipedia-summary",
  name: "Wikipedia Summary",
  position: "knowledge-panel",
  waitForResults: true,
  description:
    "When the results include a Wikipedia article, shows a Kagi-style knowledge-panel card near the top with the lead paragraph, image and infobox facts. No API key needed.",

  settingsSchema: [
    {
      key: "maxArticles",
      label: "Max articles",
      type: "text",
      placeholder: "1",
      description: "How many Wikipedia results may produce a card (1–3, default 1).",
    },
    {
      key: "showImage",
      label: "Show image",
      type: "toggle",
      default: "true",
    },
    {
      key: "showInfobox",
      label: "Show infobox facts",
      type: "toggle",
      default: "true",
    },
  ],

  init(ctx) {
    template = ctx.template;
  },

  configure(settings) {
    const n = parseInt(settings?.maxArticles ?? "1", 10);
    maxArticles = Number.isFinite(n) ? Math.max(1, Math.min(3, n)) : 1;
    showImage = settings?.showImage !== "false";
    showInfobox = settings?.showInfobox !== "false";
  },

  trigger() {
    return true;
  },

  async execute(_query, context) {
    const fetchFn = context?.fetch || fetch;
    const cards = [];

    for (const { host, title, pageUrl } of _articles(context?.results)) {
      const key = `${host}|${title.toLowerCase()}`;
      let entry = _get(key);
      if (!entry) {
        try {
          const [summary, rows] = await Promise.all([
            _summary(host, title, fetchFn),
            _rows(host, title, fetchFn),
          ]);
          if (!summary) continue;
          entry = { summary, rows };
          _set(key, entry);
        } catch {
          continue;
        }
      }

      const d = entry.summary;
      const href = d.content_urls?.desktop?.page || pageUrl;
      const imageUrl = d.originalimage?.source || d.thumbnail?.source || "";
      const signed = imageUrl && context?.signProxyUrl ? context.signProxyUrl(imageUrl) : imageUrl;
      const image = showImage && signed
        ? `<a class="wiki-slot-image" href="${_esc(href)}" target="_blank" rel="noopener"><img src="${_esc(signed)}" alt="" loading="lazy"></a>`
        : "";
      const titleHtml = `<a class="wiki-slot-title" href="${_esc(href)}" target="_blank" rel="noopener">${_esc(d.displaytitle || d.title || title)}</a>`;
      const subtitle = d.description ? `<div class="wiki-slot-subtitle">${_esc(d.description)}</div>` : "";
      const extract = d.extract ? `<p class="wiki-slot-extract">${_esc(d.extract)}</p>` : "";
      const rows = showInfobox ? entry.rows : [];
      const table = rows.length
        ? `<table class="wiki-slot-infobox"><tbody>${rows
            .map(([k, v]) => `<tr><th>${_esc(k)}</th><td>${_esc(v)}</td></tr>`)
            .join("")}</tbody></table>`
        : "";
      cards.push(
        `<article class="wiki-slot-card"><div class="wiki-slot-head">` +
          `<div class="wiki-slot-text">${titleHtml}${subtitle}</div>${image}` +
          `</div>${extract}${table}` +
          `<a class="wiki-slot-source" href="${_esc(href)}" target="_blank" rel="noopener">Wikipedia ↗</a>` +
          `</article>`,
      );
    }

    if (cards.length === 0) return { title: "", html: "" };
    return { title: "Wikipedia", html: _render({ content: cards.join("") }) };
  },
};
