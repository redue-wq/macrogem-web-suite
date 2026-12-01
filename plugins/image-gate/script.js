// Image gate (browser side).
// 1) hides results from blocklisted domains
// 2) hides topic-specific engine results when a small embedding model (served from this
//    instance, runs as WebAssembly in your browser) says the query is about another topic.
// 3) (optional, "Max wait") skips those topic engines in the search request itself, so they
//    are never even called for an off-topic query. The classifier gets a short time budget:
//    if it isn't ready in time the request goes out untouched and (2) still covers it.
(() => {
  const ID = __PLUGIN_ID__;
  const BASE = `/api/plugin/${ID}`;
  const LOG = (...a) => console.debug("[image-gate]", ...a);
  const USED_KEY = "image-gate:used"; // set once the Images tab has been used (enables preloading)

  let cfg = null;
  let cfgPromise = null;
  let modelPromise = null;
  let protos = null; // [{ name, vecs: Float32Array[] }]
  const verdicts = new Map(); // query -> { group, margin } | "pending" | "failed"
  const inflight = new Map(); // query -> Promise<verdict>
  let ranked = null; // search number the ranking is set for
  const origFetch = window.fetch.bind(window);

  const loadCfg = () =>
    (cfgPromise ||= origFetch(`${BASE}/config`)
      .then((r) => r.json())
      .then((c) => {
        cfg = {
          groups: c.groups || [],
          engines: c.engines || {},
          margin: typeof c.margin === "number" ? c.margin : 0.05,
          maxWaitMs: typeof c.maxWaitMs === "number" ? c.maxWaitMs : 400,
          blocked: new Set(c.blocked || []),
        };
        cfg.groupNames = new Set(cfg.groups.map((g) => g.name));
        return cfg;
      })
      .catch(() => {
        cfgPromise = null;
        return null;
      }));

  // --- model --------------------------------------------------------------
  const loadModel = () =>
    (modelPromise ||= (async () => {
      const t0 = performance.now();
      const { pipeline, env } = await import(`${BASE}/v/transformers.min.js`);
      env.allowRemoteModels = false;
      env.allowLocalModels = true;
      env.localModelPath = `${BASE}/v/models/`;
      env.backends.onnx.wasm.numThreads = 1;
      env.backends.onnx.wasm.wasmPaths = {
        mjs: `${BASE}/v/ort-wasm-simd-threaded.mjs`,
        wasm: `${BASE}/v/ort-wasm-simd-threaded.wasm`,
      };
      const extractor = await pipeline("feature-extraction", "bge-small", {
        dtype: "q8",
        device: "wasm",
      });
      LOG(`model ready in ${Math.round(performance.now() - t0)}ms`);
      return extractor;
    })().catch((e) => {
      console.warn("[image-gate] model failed to load; showing everything", e);
      modelPromise = null;
      return null;
    }));

  const embed = async (extractor, texts) => {
    const out = await extractor(texts, { pooling: "mean", normalize: true });
    const [n, d] = out.dims;
    const data = out.data;
    return Array.from({ length: n }, (_, i) => data.slice(i * d, (i + 1) * d));
  };
  const dot = (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  };

  async function ensureProtos(extractor) {
    if (protos) return;
    // Embedding all example phrases takes ~2s, so cache the result per config in localStorage.
    const sig = JSON.stringify(cfg.groups) + "|bge-small-q8";
    let h = 0;
    for (let i = 0; i < sig.length; i++) h = (Math.imul(31, h) + sig.charCodeAt(i)) | 0;
    const KEY = "image-gate:protos";
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && saved.h === h) protos = saved.p.map((g) => ({ name: g.name, vecs: g.vecs.map((v) => Float32Array.from(v)) }));
    } catch {}
    if (protos) return;
    const built = [];
    for (const g of cfg.groups) built.push({ name: g.name, vecs: await embed(extractor, g.phrases) });
    protos = built;
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          h,
          p: protos.map((g) => ({ name: g.name, vecs: g.vecs.map((v) => Array.from(v, (x) => +x.toFixed(5))) })),
        }),
      );
    } catch {}
  }

  async function classify(query) {
    const extractor = await loadModel();
    if (!extractor || !cfg || cfg.groups.length < 2) return null; // can't compare: fail open
    await ensureProtos(extractor);
    const [q] = await embed(extractor, [query]);
    const scores = protos
      .map((p) => ({ name: p.name, s: Math.max(...p.vecs.map((v) => dot(q, v))) }))
      .sort((a, b) => b.s - a.s);
    if (scores.length < 2) return { group: scores[0]?.name ?? null, margin: 1 };
    return { group: scores[0].name, margin: scores[0].s - scores[1].s, scores };
  }

  // One shared classification per query, used by both the result hiding and the request gate.
  const getVerdict = (q) => {
    const have = verdicts.get(q);
    if (have && have !== "pending") return Promise.resolve(have);
    if (inflight.has(q)) return inflight.get(q);
    verdicts.set(q, "pending");
    const p = (async () => {
      try {
        await loadCfg();
        const v = await classify(q);
        verdicts.set(q, v || "failed");
        if (v) LOG(q, "->", v.group, "margin", v.margin.toFixed(3));
        return v || "failed";
      } catch (e) {
        console.warn("[image-gate] classify failed", e);
        verdicts.set(q, "failed");
        return "failed";
      } finally {
        inflight.delete(q);
      }
    })();
    inflight.set(q, p);
    return p;
  };

  // --- filtering ----------------------------------------------------------
  const isBlocked = (url) => {
    let host;
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch {
      return false;
    }
    const parts = host.split(".");
    for (let i = 0; i < parts.length - 1; i++) if (cfg.blocked.has(parts.slice(i).join("."))) return true;
    return false;
  };

  const keep = (r, q) => {
    if (!cfg) return true;
    if (r.url && isBlocked(r.url)) return false;
    const group = cfg.engines[String(r.source || "").toLowerCase()];
    if (!group || !cfg.groupNames.has(group)) return true; // engine isn't gated
    const v = verdicts.get(q);
    if (v === "failed") return true; // model unavailable: fail open
    if (!v || v === "pending") return false; // wait for the verdict
    if (v.margin < cfg.margin) return true; // ambiguous query: show everything
    return v.group === group;
  };

  async function ensure() {
    const api = window.degoog && window.degoog.results;
    if (!api) return;
    const cur = api.current();
    if (!cur || cur.type !== "images") return;
    try {
      localStorage.setItem(USED_KEY, "1");
    } catch {}
    const q = cur.query || "";
    await loadCfg();
    if (!cfg) return;
    if (ranked !== cur.search) {
      ranked = cur.search;
      api.setRanking(ID, {
        hidden: (r) => !keep(r, (api.current() || {}).query || q),
        // Streaming places fast engines first; keep the server's score order
        // after hiding gated engines so later, higher-scored results can rise.
        compare: (a, b) => b.score - a.score,
      });
    }
    if (Object.keys(cfg.engines).length > 0) await getVerdict(q);
    api.refresh();
  }

  // --- skip gated engines in the search request ---------------------------
  // degoog decides which engines run from the engine list in the request, and has no server
  // hook for dropping one per query. The plugin script loads before degoog's own script, so
  // wrapping fetch here sees every search request, including the very first one.
  const SEARCH_PATH = /\/api\/search(\/stream)?$/;
  let registryPromise = null;
  const registry = () =>
    (registryPromise ||= origFetch("/api/engines")
      .then((r) => r.json())
      .then((j) => (Array.isArray(j.engines) ? j.engines : []))
      .catch(() => {
        registryPromise = null;
        return null;
      }));

  const parseSearch = (input, init) => {
    if (typeof input !== "string" && !(input instanceof URL)) return null;
    const url = new URL(String(input), window.location.href);
    if (!SEARCH_PATH.test(url.pathname)) return null;
    if (String((init && init.method) || "GET").toUpperCase() === "POST") {
      if (!init || typeof init.body !== "string") return null;
      let body;
      try {
        body = JSON.parse(init.body);
      } catch {
        return null;
      }
      if (!body || body.type !== "images" || body.image || typeof body.query !== "string") return null;
      return { kind: "post", url, body, query: body.query };
    }
    if (url.searchParams.get("type") !== "images") return null;
    const q = url.searchParams.get("q");
    return q ? { kind: "get", url, query: q } : null;
  };

  // Resolves to a Response from a trimmed request, or null to send the original untouched.
  async function gateSearch(req, input, init) {
    const c = await loadCfg();
    if (!c || !c.maxWaitMs || Object.keys(c.engines).length === 0) return null;
    let timer;
    const v = await Promise.race([
      getVerdict(req.query),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), c.maxWaitMs);
      }),
    ]);
    clearTimeout(timer);
    if (!v || v === "failed" || v.margin < c.margin) return null; // not ready / unsure: hide afterwards as before
    const reg = await registry();
    if (!reg) return null;
    const drop = new Set(
      reg
        .filter((e) => {
          const g = c.engines[String(e.displayName || "").toLowerCase()];
          return g && c.groupNames.has(g) && g !== v.group;
        })
        .map((e) => e.id),
    );
    if (!drop.size) return null;
    LOG(req.query, "-> not calling", [...drop].join(", "));
    if (req.kind === "get") {
      for (const id of drop) req.url.searchParams.set(id, "false");
      return origFetch(req.url.toString(), init);
    }
    const engines = (req.body.engines || []).filter((id) => !drop.has(id));
    if (!engines.length) return null; // never send an empty engine list
    return origFetch(input, { ...init, body: JSON.stringify({ ...req.body, engines }) });
  }

  window.fetch = function (input, init) {
    let req = null;
    try {
      req = parseSearch(input, init);
    } catch {
      req = null;
    }
    if (!req) return origFetch(input, init);
    return gateSearch(req, input, init)
      .then((res) => res || origFetch(input, init))
      .catch(() => origFetch(input, init));
  };

  // Load the model in the background once the Images tab has been used, so the first image search
  // of a visit usually finds it ready. Never on a fresh install, and never for web-only users.
  const warm = () => {
    let used = false;
    try {
      used = localStorage.getItem(USED_KEY) === "1";
    } catch {}
    if (!used) return;
    loadCfg()
      .then((c) => (c && c.maxWaitMs && Object.keys(c.engines).length ? loadModel() : null))
      .then((extractor) => extractor && cfg && cfg.groups.length >= 2 && ensureProtos(extractor))
      .catch(() => {});
  };
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(warm, { timeout: 3000 });
  else setTimeout(warm, 1500);

  const start = () => {
    window.addEventListener("degoog-results-ready", ensure);
    window.addEventListener("degoog-results-settled", ensure);
    ensure();
  };
  if (window.degoog && window.degoog.results) start();
  else window.addEventListener("degoog-results-api-ready", start, { once: true });
})();
