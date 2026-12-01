import { API_URL } from "./const/api.js";

export const buildSearchUrl = (query, page, cfg) => {
  const params = new URLSearchParams({
    query,
    page: String(Math.max(1, page || 1)),
    per_page: String(cfg.perPage),
  });
  if (cfg.orientation !== "any") params.set("orientation", cfg.orientation);
  if (cfg.size !== "any") params.set("size", cfg.size);
  return `${API_URL}?${params.toString()}`;
};

export const buildHeaders = (apiKey) => ({
  Accept: "application/json",
  // Pexels uses a bare Authorization header, not a Bearer token.
  Authorization: apiKey,
});
