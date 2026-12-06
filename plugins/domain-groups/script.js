// Domain groups (browser side).
// Results from the same site are shown together under the first result from that site, as
// Google-style rows (up to "max rows per site"); the rest of that site's results collapse into a
// "More results from site »" link.
//
// Grouping is VISUAL ONLY: the list becomes a flex column and each child gets a CSS `order`.
// The DOM order stays exactly what degoog put there. This matters while results stream in:
// degoog checks that its rows sit at the end of #results-list in its own order and, if not,
// re-appends every row on every update. Physically moving rows made it fight this plugin
// (the flicker). The "more" link lives inside the last row for the same reason (no extra
// children in the list).
//
// Idempotent and synchronous: every pass starts from clean state, and MutationObserver
// callbacks run before the browser paints, so streamed rows never show ungrouped.
(() => {
  const ID = __PLUGIN_ID__;
  const BASE = `/api/plugin/${ID}`;
  const LOG = (...a) => console.debug("[domain-groups]", ...a);

  const CLASSES = ["hg-head", "hg-has-kids", "hg-child", "hg-last", "hg-hidden"];
  let cfg = { maxChildren: 5, exclude: [], nearTop: 4 };
  let cfgPromise = null;
  let cfgLoaded = false;
  let observed = null;

  const loadCfg = () =>
    (cfgPromise ||= fetch(`${BASE}/config`)
      .then((r) => r.json())
      .then((c) => {
        cfg = {
          maxChildren: Number.isFinite(c.maxChildren) ? c.maxChildren : 5,
          nearTop: Number.isFinite(c.nearTop) ? c.nearTop : 4,
          exclude: Array.isArray(c.exclude) ? c.exclude : [],
        };
        cfgLoaded = true;
      })
      .catch(() => {
        cfgPromise = null; // retry on the next render; defaults apply meanwhile
      }));

  const hostOf = (item) => {
    const a = item.querySelector("a.result-title");
    if (!a) return "";
    try {
      return new URL(a.href).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return "";
    }
  };

  const excluded = (host) => cfg.exclude.some((d) => host === d || host.endsWith(`.${d}`));

  // How many engines returned a result. degoog renders one engine tag per engine in each row.
  const engineCount = (item) =>
    Math.max(1, item.querySelectorAll(".result-engines .result-engine-tag").length);

  // Same search with " site:host" appended (any earlier site: filter replaced), page reset.
  const moreHref = (host) => {
    const u = new URL(window.location.href);
    const q = (u.searchParams.get("q") || "").replace(/\s*\bsite:\S+/gi, "").trim();
    u.searchParams.set("q", `${q} site:${host}`.trim());
    u.searchParams.delete("page");
    return u.toString();
  };

  function group() {
    const list = document.getElementById("results-list");
    if (!list) return;

    // clean slate
    const kids = Array.from(list.children);
    list.querySelectorAll(".hg-more").forEach((el) => el.remove());
    for (const el of kids) {
      el.classList.remove(...CLASSES);
      el.style.order = "";
    }
    list.classList.remove("hg-on");

    if (list.querySelector(".image-grid, .video-grid")) return; // media tabs: nothing to group
    if (!cfg.maxChildren || kids.length < 2) return;

    const out = []; // the visual sequence
    const heads = new Map(); // host -> first result from that site
    const tails = new Map(); // host -> last row of that site's group so far
    const counts = new Map(); // host -> rows placed
    const overflow = new Map(); // host -> results collapsed into the "more" link

    for (const [i, el] of kids.entries()) {
      const host = el.classList.contains("result-item") ? hostOf(el) : "";
      if (!host || excluded(host)) {
        out.push(el);
        continue;
      }
      if (!heads.has(host)) {
        heads.set(host, el);
        tails.set(host, el);
        counts.set(host, 0);
        overflow.set(host, 0);
        el.classList.add("hg-head");
        out.push(el);
        continue;
      }
      // A repeat from a site gets a row only if several engines returned it, or it ranks near the top.
      const earnsRow = engineCount(el) >= 2 || i < cfg.nearTop;
      if (!earnsRow || counts.get(host) >= cfg.maxChildren) {
        el.classList.add("hg-hidden");
        overflow.set(host, overflow.get(host) + 1);
        out.push(el);
        continue;
      }
      out.splice(out.indexOf(tails.get(host)) + 1, 0, el);
      el.classList.add("hg-child");
      counts.set(host, counts.get(host) + 1);
      tails.set(host, el);
    }

    for (const [host, head] of heads) {
      if (!counts.get(host)) continue;
      head.classList.add("hg-has-kids");
      const tail = tails.get(host);
      tail.classList.add("hg-last");
      if (overflow.get(host) > 0) {
        const a = document.createElement("a");
        a.className = "hg-more";
        a.href = moreHref(host);
        a.textContent = `More results from ${host} \u00bb`;
        tail.appendChild(a);
      }
    }

    list.classList.add("hg-on");
    out.forEach((el, i) => {
      el.style.order = String(i);
    });
  }

  // --- scheduling ------------------------------------------------------------
  // Synchronous on purpose (see the note at the top): runs before the browser paints.
  const observer = new MutationObserver(() => run());

  function attach() {
    const list = document.getElementById("results-list");
    if (list === observed) return;
    observer.disconnect();
    observed = list;
    if (list) observer.observe(list, { childList: true });
  }

  function run() {
    attach();
    try {
      group();
    } catch (e) {
      console.warn("[domain-groups] grouping failed", e);
    }
    observer.takeRecords(); // drop any mutations we caused ourselves
    if (!cfgLoaded) loadCfg().then(() => cfgLoaded && run()); // defaults until settings arrive
  }

  window.addEventListener("degoog-results-ready", run);
  window.addEventListener("degoog-results-settled", run);
  run();
  LOG("ready");
})();
