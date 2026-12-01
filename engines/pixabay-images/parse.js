// Pixabay's `previewURL` is only 150px, which is blurry in the image grid.
// `webformatURL` is ~640px and is the right thumbnail. The lightbox uses the
// configured larger rendition, falling back when the account isn't approved
// for full-resolution URLs.
const _fullImage = (hit, fullImage) => {
  const candidates =
    fullImage === "original"
      ? ["imageURL", "fullHDURL", "largeImageURL", "webformatURL"]
      : fullImage === "fullHD"
        ? ["fullHDURL", "largeImageURL", "webformatURL"]
        : ["largeImageURL", "webformatURL"];
  for (const key of candidates) {
    if (typeof hit?.[key] === "string" && hit[key]) return hit[key];
  }
  return "";
};

const _tags = (hit) =>
  typeof hit?.tags === "string"
    ? hit.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 4)
        .join(", ")
    : "";

export const parseItems = (data, source, fullImage = "large") =>
  (Array.isArray(data?.hits) ? data.hits : [])
    .map((hit) => {
      const thumb = hit?.webformatURL || hit?.previewURL;
      const full = _fullImage(hit, fullImage);
      if (!thumb || !hit?.pageURL) return null;

      const who = hit.user || "Pixabay";
      const width = hit.imageWidth || hit.webformatWidth;
      const height = hit.imageHeight || hit.webformatHeight;
      const dims = width && height ? `${width}x${height}` : "";
      return {
        title: _tags(hit) || `Image by ${who}`,
        // Pixabay asks that users can see where the images come from.
        url: hit.pageURL,
        snippet: `Image by ${who} on Pixabay${dims ? ` · ${dims}` : ""}`,
        source,
        thumbnail: thumb,
        imageUrl: full,
      };
    })
    .filter(Boolean);
