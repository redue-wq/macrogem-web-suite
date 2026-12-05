import { buildHeaders, buildResolveUrl, buildSearchUrl } from "./request.js";
import { parseItems } from "./parse.js";
import { covers, headMatches, matchedExactly, splitWords } from "./const/text.js";
import { SETTINGS_SCHEMA } from "./settings.js";

export { filters } from "./const/filters.js";

export const type = "images";

const _nameWords = (taxon) => [
  ...splitWords(taxon?.preferred_common_name),
  ...splitWords(taxon?.name),
];

const _heads = (taxon) =>
  [splitWords(taxon?.preferred_common_name).at(-1), splitWords(taxon?.name).at(-1)].filter(Boolean);

export default class InaturalistImagesEngine {
  isClientExposed = false;
  name = "iNaturalist";
  bangShortcut = "nat";
  settingsSchema = SETTINGS_SCHEMA;

  quality = "any";
  evidence = "any";
  lifeStatus = "any";

  configure(settings) {
    if (typeof settings?.quality === "string") this.quality = settings.quality;
    if (typeof settings?.evidence === "string") this.evidence = settings.evidence;
    if (typeof settings?.lifeStatus === "string") this.lifeStatus = settings.lifeStatus;
  }

  // query -> taxon id | null ("not resolvable, use text search")
  _resolutions = new Map();

  // Pick the taxon a searcher means from the autocomplete candidates:
  //  - the head noun of a name (common or scientific) matches a query token,
  //    with plural/spelling variants normalised ("Butterflies" for
  //    "butterfly"); this keeps "Domestic Cat" and "Gray Fox" ahead of
  //    "Fox Squirrels", "Catchflies" and "Foxgloves";
  //  - otherwise use iNat's own matched_term, which links broader names
  //    ("tree" -> Vascular Plants, "mushroom" -> Mushrooms and Allies).
  // Survivors are ranked by observation volume.
  static _pick(results, query) {
    const tokens = splitWords(query);
    if (tokens.length === 0) return null;
    const candidates = (results ?? []).filter((t) => _nameWords(t).length > 0);
    if (candidates.length === 0) return null;

    let pool = candidates.filter(
      (t) => _heads(t).some((head) => headMatches(head, tokens)) && covers(_nameWords(t), tokens),
    );

    if (pool.length === 0) {
      pool = candidates.filter((t) => matchedExactly(t?.matched_term, tokens));
    }

    let best = null;
    let bestObs = -1;
    for (const t of pool) {
      const obs = t?.observations_count ?? 0;
      if (obs > bestObs) {
        bestObs = obs;
        best = t;
      }
    }
    return best?.id ?? null;
  }

  // A whole query often isn't a taxon name ("wahlbergi mantis" matches no
  // autocomplete phrase). Try each word separately and keep only taxa whose
  // common or scientific name contains every word. Nothing here is tied to a
  // particular species or query.
  static async _resolveByTokens(query, doFetch, context, headers) {
    const tokens = splitWords(query).filter((t) => t.length >= 3);
    if (tokens.length === 0) return null;
    const found = new Map();
    for (const token of tokens.slice(0, 4)) {
      try {
        const res = await doFetch(buildResolveUrl(token), { headers });
        for (const t of (await res.json())?.results ?? []) found.set(t.id, t);
      } catch {
        // a failed word lookup just leaves fewer candidates
      }
    }
    if (found.size === 0) return "none";
    const matches = [...found.values()].filter((t) => covers(_nameWords(t), tokens));
    if (matches.length === 0) return null;
    return (
      InaturalistImagesEngine._pick(matches, query) ??
      matches.reduce((best, t) =>
        (t?.observations_count ?? 0) > (best?.observations_count ?? 0) ? t : best,
      ).id
    );
  }

  async _resolveTaxon(query, doFetch, context) {
    if (this._resolutions.has(query)) return this._resolutions.get(query);
    let verdict = null;
    try {
      const headers = buildHeaders(context);
      const res = await doFetch(buildResolveUrl(query), { headers });
      const candidates = (await res.json())?.results ?? [];
      if (candidates.length === 0) {
        // No name matches the whole phrase. Word-level matching may still
        // find a taxon; if even that finds nothing, the query has no named
        // subject and the text search could only hit stray metadata.
        verdict = await InaturalistImagesEngine._resolveByTokens(
          query,
          doFetch,
          context,
          headers,
        );
      } else {
        verdict = InaturalistImagesEngine._pick(candidates, query);
      }
    } catch {
      // resolution is best-effort; fall back to text search
    }
    this._resolutions.set(query, verdict);
    return verdict;
  }

  executeSearch = async (query, page = 1, _timeFilter, context) => {
    const doFetch = context?.fetch ?? fetch;

    try {
      const taxonId = await this._resolveTaxon(query, doFetch, context);
      if (taxonId === "none") return [];
      const response = await doFetch(buildSearchUrl(query, page, taxonId, { quality: this.quality, evidence: this.evidence, lifeStatus: this.lifeStatus }), {
        headers: buildHeaders(context),
      });
      context?.sentinel?.(response, this.name);
      // When a taxon resolved, results are already taxon-scoped; only the
      // text-search fallback needs the name-relevance filter.
      return parseItems(await response.json(), this.name, taxonId ? "" : query);
    } catch (e) {
      if (e?.name === "SentinelBreach") throw e;
      return [];
    }
  };
}
