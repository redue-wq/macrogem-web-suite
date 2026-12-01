export const API_URL = "https://pixabay.com/api/";

// Pixabay accepts 3–200 results per page.
export const MIN_PAGE_SIZE = 3;
export const MAX_PAGE_SIZE = 200;
export const PAGE_SIZE = 30;

// Pixabay asks API clients to cache responses for 24 hours. Slightly less so a
// cached `webformatURL` (valid for 24h) is never served near its expiry.
export const CACHE_TTL_MS = 23 * 60 * 60 * 1000;
export const CACHE_MAX_ENTRIES = 200;
