// Wikipedia summary card, shown below results when a Wikipedia article is in
// them. Modelled on the official GitHub slot: it keys off result URLs rather
// than guessing from the query, so it works on any language Wikipedia.
// Wikimedia asks for a UA that identifies the app and a way to contact its maintainer.
const UA = "degoog-wikipedia-slot/1.0 (https://github.com/redue-wq/macrogem-web-suite)";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // articles change rarely; the infobox request is slow
const CACHE_MAX_ENTRIES = 100; // fallback map only, when degoog's cache isn't passed in

const cache = new Map(); // fallback: key -> { at, summary, rows }
let store = null; // degoog's shared cache (Valkey when enabled, memory otherwise)
let template = "";
let maxArticles = 1;
let showInfobox = true;
let showImage = true;

const _esc = (s) =>
  typeof s === "string"
    ? s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
    : "";

const _plain = (s, list = true) =>
  String(s ?? "")
    // Wikipedia inlines TemplateStyles <style> blocks inside infobox cells; without
    // this their CSS survives tag-stripping and shows up as text.
    .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    // Hidden machine-readable dates (display:none), invisible on the real page.
    .replace(/<span[^>]*display:\s*none[^>]*>(?:<span[^>]*>[^<]*<\/span>|[^<])*<\/span>/gi, "")
    // Keep list items and line breaks from running together ("a" + "b" -> "a, b").
    .replace(/<br\s*\/?>/gi, list ? ", " : " ")
    .replace(/<\/(?:li|p|div|dd|dt)>/gi, list ? ", " : " ")
    // Wikipedia encodes reference brackets as numeric entities.
    .replace(/&#91;|&#x5b;/gi, "[")
    .replace(/&#93;|&#x5d;/gi, "]")
    .replace(/<[^>]+>/g, "")
    // Footnote markers: "[1]", "[‡ 1]", "[† 2]".
    .replace(/\[(?:\d+|[‡†*]\s*\d+)\]/g, "")
    .replace(/&nbsp;|&#x0*a0;|&#0*160;/gi, " ")
    // Hex and decimal numeric entities (Wikipedia uses both: "&#x20;", "&#x200b;").
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    // Zero-width spaces are invisible but break word wrapping and look like gaps.
    .replace(/[\u200b\u200c\u200d\u2060\ufeff]/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    // &amp; last, so "&amp;#x20;" stays as the literal text "&#x20;".
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    // Collapse separators left by adjacent block elements, and drop the one that
    // a closing </div>/</li> at the end of a value leaves behind.
    .replace(/(?:\s*,\s*){2,}/g, ", ")
    .replace(/^[\s,]+|[\s,]+$/g, "")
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

const _get = async (key) => {
  if (store) return (await store.get(key)) ?? null;
  const e = cache.get(key);
  if (!e) return null;
  if (Date.now() - e.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return e;
};

const _set = async (key, value) => {
  if (store) return store.set(key, value);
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

// Wikipedia infoboxes are full of nested tables (images, lists, sub-tables),
// so a regex that stops at the first </table> cuts them short. Scan the tags
// instead, tracking depth, and keep only the rows that belong to the infobox
// itself.
const _infoboxRows = (html) => {
  const s = String(html ?? "");
  const start = s.match(/<table\b[^>]*class=["'][^"']*\b(?:infobox|taxobox)\b[^"']*["'][^>]*>/i);
  if (!start) return [];
  const tagRe = /<(\/?)table\b[^>]*>/gi;
  tagRe.lastIndex = start.index + start[0].length;
  let tableDepth = 0;
  let inner = null;
  let t;
  while ((t = tagRe.exec(s))) {
    if (t[1] !== "/") {
      tableDepth++;
    } else if (tableDepth === 0) {
      inner = s.slice(start.index + start[0].length, t.index);
      break;
    } else {
      tableDepth--;
    }
  }
  if (inner == null) return [];

  // Split one row into its own cells, ignoring any cells of a nested table.
  const cellsOf = (row) => {
    const cells = [];
    const re = /<(\/?)(table|td|th)\b[^>]*>/gi;
    let depth = 0;
    let open = -1;
    let tag = "";
    let c;
    while ((c = re.exec(row))) {
      const closing = c[1] === "/";
      const name = c[2].toLowerCase();
      if (name === "table") {
        depth += closing ? -1 : 1;
      } else if (depth === 0) {
        if (!closing) {
          if (open < 0) {
            open = c.index + c[0].length;
            tag = name;
          }
        } else if (open >= 0 && name === tag) {
          cells.push([tag, row.slice(open, c.index)]);
          open = -1;
        }
      }
    }
    return cells;
  };

  // Walk the infobox's own rows (depth 0 relative to the infobox), skipping
  // the rows of any nested table.
  const rows = [];
  const rowRe = /<(\/?)(table|tr)\b[^>]*>/gi;
  let depth = 0;
  let open = -1;
  let x;
  while ((x = rowRe.exec(inner))) {
    const closing = x[1] === "/";
    const name = x[2].toLowerCase();
    if (name === "table") {
      depth += closing ? -1 : 1;
    } else if (depth === 0) {
      if (!closing) open = x.index + x[0].length;
      else if (open >= 0) {
        const row = inner.slice(open, x.index);
        open = -1;
        // Standard infoboxes use <th>label</th><td>value</td>; taxonomic ones
        // (infobox biota, taxobox) use <td>Kingdom:</td><td>Animalia</td>.
        const cells = cellsOf(row);
        const th = cells.find(([t]) => t === "th");
        const tds = cells.filter(([t]) => t === "td");
        let key = "";
        let value = "";
        if (th && tds.length) [key, value] = [th[1], tds[0][1]];
        else if (tds.length === 2) [key, value] = [tds[0][1], tds[1][1]];
        key = _plain(key, false).replace(/[:\s]+$/, "");
        value = _plain(value);
        if (key && value && key.length <= 40 && value.length <= 240) rows.push([key, value]);
      }
    }
  }
  return rows.slice(0, 30);
};


const _rows = async (host, title, fetchFn) => {
  const url =
    `https://${host}/w/api.php?action=parse&page=${encodeURIComponent(title)}` +
    `&prop=text&format=json&formatversion=2`;
  const res = await fetchFn(url, { headers: { Accept: "application/json", "User-Agent": UA } });
  // null (not []) when the request failed, so the caller doesn't cache a missing infobox
  if (!res.ok) return null;
  const data = await res.json();
  return _infoboxRows(data?.parse?.text);
};

const _render = (data) => template.replace(/\{\{(\w+)\}\}/g, (_, key) => data[key] ?? "");

export const slot = {
  isClientExposed: false,
  id: "redue-wikipedia-with-infobox",
  name: "Wikipedia with Infobox",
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
    if (typeof ctx.useCache === "function") {
      store = ctx.useCache("ext:redue-wikipedia-with-infobox:articles", CACHE_TTL_MS);
    }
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
      // The infobox mode is part of the key, so an entry cached with the infobox off never
      // stands in for one with it on (and vice versa).
      const key = `${host}|${title.toLowerCase()}|${showInfobox ? "info" : "plain"}`;
      let entry = await _get(key);
      if (!entry) {
        try {
          const [summary, rows] = await Promise.all([
            _summary(host, title, fetchFn),
            showInfobox ? _rows(host, title, fetchFn) : Promise.resolve([]),
          ]);
          if (!summary) continue;
          entry = { summary, rows: rows ?? [] };
          // Cache only a complete result. A throttled infobox request is retried on the next search
          // instead of being remembered as "no infobox" for the whole cache lifetime.
          if (rows !== null) await _set(key, entry);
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
      const titleHtml = `<a class="wiki-slot-title" href="${_esc(href)}" target="_blank" rel="noopener">${_esc(_plain(d.displaytitle) || d.title || title)}</a>`;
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
