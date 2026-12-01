import { API_URL } from "./const/api.js";

export const buildSearchUrl = (query, page, cfg) => {
  const params = new URLSearchParams({
    // Pixabay authenticates with a query parameter, not a header.
    key: cfg.apiKey,
    q: query,
    page: String(Math.max(1, page || 1)),
    per_page: String(cfg.perPage),
    image_type: cfg.imageType,
    orientation: cfg.orientation,
    safesearch: cfg.safesearch,
  });
  return `${API_URL}?${params.toString()}`;
};

export const buildHeaders = () => ({ Accept: "application/json" });
