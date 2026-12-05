import { API_URL, TAXA_URL, FALLBACK_UA, PAGE_SIZE } from "./const/api.js";

// iNaturalist annotation IDs: 22 = Evidence of Presence, 17 = Alive or Dead.
const EVIDENCE_IDS = {
  organism: 24, feather: 23, scat: 25, track: 26, bone: 27, molt: 28,
  gall: 29, egg: 30, hair: 31, leafmine: 32, construction: 35,
};
const LIFE_STATUS_IDS = { alive: 18, dead: 19 };

// Text search over observations matches descriptions, tags and places, so a
// plain word like "cat" surfaces skunks and squirrels. The engine therefore
// resolves the query to a taxon first and searches within that taxon only.
export const buildResolveUrl = (query) => {
  const params = new URLSearchParams({
    q: query,
    per_page: "20",
  });
  return `${TAXA_URL}?${params.toString()}`;
};

export const buildSearchUrl = (query, page, taxonId, filter) => {
  const params = new URLSearchParams({
    photos: "true",
    page: String(Math.max(1, page || 1)),
    per_page: String(PAGE_SIZE),
    order_by: "observations",
    order: "desc",
  });
  if (taxonId) params.set("taxon_id", String(taxonId));
  else params.set("q", query);
  if (filter?.quality && filter.quality !== "any") params.set("quality_grade", filter.quality);
  const evidence = EVIDENCE_IDS[filter?.evidence];
  if (evidence) {
    params.append("term_id", "22");
    params.append("term_value_id", String(evidence));
  }
  const life = LIFE_STATUS_IDS[filter?.lifeStatus];
  if (life) {
    params.append("term_id", "17");
    params.append("term_value_id", String(life));
  }
  return `${API_URL}?${params.toString()}`;
};

export const buildHeaders = (context) => ({
  Accept: "application/json",
  "Accept-Language": context?.buildAcceptLanguage?.() ?? "en,en-US;q=0.9",
  "User-Agent": context?.userAgent?.() || FALLBACK_UA,
});
