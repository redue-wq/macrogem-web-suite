import { buildHeaders, buildSearchUrl } from "./request.js";
import { parseItems } from "./parse.js";
import { SETTINGS_SCHEMA } from "./settings.js";
import { CACHE_MAX_ENTRIES, CACHE_TTL_MS, MAX_PAGE_SIZE, MIN_PAGE_SIZE, PAGE_SIZE } from "./const/api.js";

export { filters } from "./const/filters.js";

export const type = "images";

const IMAGE_TYPES = ["photo", "illustration", "vector", "all"];
const ORIENTATIONS = ["all", "horizontal", "vertical"];
const FULL_IMAGES = ["large", "fullHD", "original"];

// Pixabay's guidelines ask API clients to cache responses for 24 hours.
const responseCache = new Map(); // URL (includes the key) -> { at, data }

const cachedData = (url) => {
  const entry = responseCache.get(url);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    responseCache.delete(url);
    return null;
  }
  return entry.data;
};

const remember = (url, data) => {
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (oldest !== undefined) responseCache.delete(oldest);
  }
  responseCache.set(url, { at: Date.now(), data });
};

export default class PixabayImagesEngine {
  isClientExposed = false;
  name = "Pixabay";
  bangShortcut = "pixabay";
  settingsSchema = SETTINGS_SCHEMA;

  apiKey = "";
  imageType = "photo";
  orientation = "all";
  safesearch = "false";
  perPage = PAGE_SIZE;
  fullImage = "large";
  hideAiImages = "hide";

  configure(settings) {
    const before = [this.apiKey, this.imageType, this.orientation, this.safesearch, this.perPage].join("|");
    this.apiKey = String(settings?.apiKey ?? "").trim();
    if (IMAGE_TYPES.includes(settings?.imageType)) this.imageType = settings.imageType;
    if (ORIENTATIONS.includes(settings?.orientation)) this.orientation = settings.orientation;
    if (settings?.safesearch === "true" || settings?.safesearch === true) this.safesearch = "true";
    else if (settings?.safesearch === "false" || settings?.safesearch === false) this.safesearch = "false";
    if (FULL_IMAGES.includes(settings?.fullImage)) this.fullImage = settings.fullImage;
    if (settings?.hideAiImages === "show" || settings?.hideAiImages === "hide") {
      this.hideAiImages = settings.hideAiImages;
    }
    const n = parseInt(settings?.perPage, 10);
    this.perPage = Number.isFinite(n)
      ? Math.min(Math.max(n, MIN_PAGE_SIZE), MAX_PAGE_SIZE)
      : PAGE_SIZE;
    const after = [this.apiKey, this.imageType, this.orientation, this.safesearch, this.perPage].join("|");
    if (before !== after) responseCache.clear();
  }

  _fail(status, message, context, httpStatus) {
    const err =
      context?.engineError?.(status, message, {
        engine: this.name,
        ...(typeof httpStatus === "number" ? { httpStatus } : {}),
      }) ?? new Error(message);
    // Mark it so the generic catch below doesn't swallow an intentional error.
    err.pixabayEngineError = true;
    return err;
  }

  executeSearch = async (query, page = 1, _timeFilter, context) => {
    // No key yet: stay quiet instead of showing an engine error on every search.
    if (!this.apiKey) return [];

    const url = buildSearchUrl(query, page, {
      apiKey: this.apiKey,
      perPage: this.perPage,
      imageType: this.imageType,
      orientation: this.orientation,
      safesearch: this.safesearch,
    });

    const cached = cachedData(url);
    if (cached) return parseItems(cached, this.name, this.fullImage, this.hideAiImages === "hide");

    const doFetch = context?.fetch ?? fetch;
    try {
      const response = await doFetch(url, { headers: buildHeaders() });
      context?.sentinel?.(response, this.name);

      if (!response.ok) {
        if ([400, 401, 403].includes(response.status)) {
          throw this._fail("unavailable", "Pixabay rejected the API key.", context, response.status);
        }
        if (response.status === 429) {
          throw this._fail("rate-limited", "Pixabay API rate limit reached.", context, response.status);
        }
        throw this._fail("upstream-error", `Pixabay returned HTTP ${response.status}.`, context, response.status);
      }

      const data = await response.json();
      if (!Array.isArray(data?.hits)) {
        throw this._fail("parse-error", "Pixabay returned an unreadable response.", context);
      }
      remember(url, data);
      return parseItems(data, this.name, this.fullImage, this.hideAiImages === "hide");
    } catch (e) {
      if (e?.name === "SentinelBreach" || e?.pixabayEngineError) throw e;
      return [];
    }
  };
}
