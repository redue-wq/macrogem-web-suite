// iNaturalist observation photos come from two CDNs; photo.url is always the
// square thumbnail. Swapping the size token in the path gives larger renditions.
import { splitWords, wordHits } from "./const/text.js";

const _sizeUrl = (url, size) =>
  typeof url === "string" ? url.replace(/\/(square|small|medium|large|original)\./, `/${size}.`) : "";

const _title = (observation) => {
  const taxon = observation?.taxon ?? null;
  const common = taxon?.preferred_common_name ?? "";
  const scientific = taxon?.name ?? "";
  if (common && scientific) {
    return common === scientific ? scientific : `${common} (${scientific})`;
  }
  return scientific || common || observation?.species_guess || "Unidentified organism";
};

const _snippet = (observation) => {
  const parts = [];
  const grade = observation?.quality_grade;
  if (grade === "research") parts.push("research grade");
  else if (grade === "needs_id") parts.push("needs ID");
  const who = observation?.user?.login;
  if (who) parts.push(`observed by ${who}`);
  const where = observation?.place_guess;
  if (where) parts.push(where);
  const when = observation?.observed_on_details?.date ?? observation?.observed_on;
  if (when) parts.push(when);
  return parts.join(" · ");
};

// For text-search fallbacks (no taxon resolved): drop observations whose taxon
// only matches the query through stray metadata in iNat's whole-text index
// ("trump" -> 36k unrelated observations). Require a query token (>= 3 chars)
// to word-hit the taxon's common or scientific name; plural forms are
// normalised so "cats" still matches "Cat". The loose two-way prefix lets
// "opiliones" match *Phalangium opilio*.
const _nameRelevant = (query, observation) => {
  const tokens = String(query || "")
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  if (tokens.length === 0) return true;
  const taxon = observation?.taxon ?? {};
  const words = [
    ...splitWords(taxon.preferred_common_name),
    ...splitWords(taxon.name),
    ...splitWords(observation?.species_guess),
  ].filter((w) => w.length >= 3);
  return words.length > 0 && tokens.some((token) => words.some((word) => wordHits(word, token)));
};

export const parseItems = (data, source, query) =>
  (data?.results ?? [])
    .filter((observation) => _nameRelevant(query, observation))
    .map((observation) => {
      const photo = (observation?.photos ?? []).find((p) => p?.url);
      if (!photo) return null;

      const id = observation?.id ?? observation?.uuid ?? "";
      const pageUrl = id ? `https://www.inaturalist.org/observations/${encodeURIComponent(id)}` : _sizeUrl(photo.url, "medium");
      // The image grid renders thumbs at roughly 300px wide; the 75x75 square
      // rendition is visibly blurry there (and gets stretched to 4:3). The
      // medium rendition is ~500px and keeps the photo's native aspect ratio.
      // The lightbox still opens the original.
      const thumb = _sizeUrl(photo.url, "medium");
      const full = _sizeUrl(photo.url, "original");

      return {
        title: _title(observation),
        url: pageUrl,
        snippet: _snippet(observation),
        source,
        thumbnail: thumb,
        imageUrl: full || thumb,
      };
    })
    .filter((r) => r && r.thumbnail && r.url);
