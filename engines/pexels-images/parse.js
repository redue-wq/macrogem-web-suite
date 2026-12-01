// Pexels' `src` object has several renditions. Medium (~350px tall) is sharp
// for the image grid; the lightbox uses the configured full-size rendition.
const _dimensions = (photo) =>
  Number.isFinite(photo?.width) && Number.isFinite(photo?.height)
    ? `${photo.width}x${photo.height}`
    : "";

export const parseItems = (data, source, fullImage = "original") =>
  (Array.isArray(data?.photos) ? data.photos : [])
    .map((photo) => {
      const src = photo?.src ?? {};
      const thumb = src.medium || src.large || src.small || src.tiny;
      const full = src[fullImage] || src.original || src.large || thumb;
      if (!thumb || !photo?.url) return null;

      const who = photo.photographer || "Pexels";
      const dims = _dimensions(photo);
      return {
        title: photo.alt || `Photo by ${who}`,
        // Every result links back to its Pexels photo page, crediting the
        // photographer as required by the Pexels API guidelines.
        url: photo.url,
        snippet: `Photo by ${who} on Pexels${dims ? ` · ${dims}` : ""}`,
        source,
        thumbnail: thumb,
        imageUrl: full,
      };
    })
    .filter(Boolean);
