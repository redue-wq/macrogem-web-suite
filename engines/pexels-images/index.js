import { buildHeaders, buildSearchUrl } from "./request.js";
import { parseItems } from "./parse.js";
import { SETTINGS_SCHEMA } from "./settings.js";
import { MAX_PAGE_SIZE, PAGE_SIZE } from "./const/api.js";

export { filters } from "./const/filters.js";

export const type = "images";

const ORIENTATIONS = ["any", "landscape", "portrait", "square"];
const SIZES = ["any", "small", "medium", "large"];
const FULL_IMAGES = ["original", "large", "large2x"];

export default class PexelsImagesEngine {
  isClientExposed = false;
  name = "Pexels";
  bangShortcut = "pexels";
  settingsSchema = SETTINGS_SCHEMA;

  apiKey = "";
  orientation = "any";
  size = "any";
  perPage = PAGE_SIZE;
  fullImage = "original";

  configure(settings) {
    this.apiKey = String(settings?.apiKey ?? "").trim();
    if (ORIENTATIONS.includes(settings?.orientation)) this.orientation = settings.orientation;
    if (SIZES.includes(settings?.size)) this.size = settings.size;
    if (FULL_IMAGES.includes(settings?.fullImage)) this.fullImage = settings.fullImage;
    const n = parseInt(settings?.perPage, 10);
    this.perPage = Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_PAGE_SIZE) : PAGE_SIZE;
  }

  _fail(status, message, context, httpStatus) {
    const err =
      context?.engineError?.(status, message, {
        engine: this.name,
        ...(typeof httpStatus === "number" ? { httpStatus } : {}),
      }) ?? new Error(message);
    // Mark it so the generic catch below doesn't swallow an intentional error.
    err.pexelsEngineError = true;
    return err;
  }

  executeSearch = async (query, page = 1, _timeFilter, context) => {
    if (!this.apiKey) {
      throw this._fail(
        "unavailable",
        "Pexels needs an API key (Settings > Engines > Pexels).",
        context,
      );
    }

    const doFetch = context?.fetch ?? fetch;
    const url = buildSearchUrl(query, page, {
      perPage: this.perPage,
      orientation: this.orientation,
      size: this.size,
    });

    try {
      const response = await doFetch(url, { headers: buildHeaders(this.apiKey) });
      context?.sentinel?.(response, this.name);

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw this._fail("unavailable", "Pexels rejected the API key.", context, response.status);
        }
        if (response.status === 429) {
          throw this._fail("rate-limited", "Pexels API rate limit reached.", context, response.status);
        }
        throw this._fail("upstream-error", `Pexels returned HTTP ${response.status}.`, context, response.status);
      }

      const data = await response.json();
      if (!Array.isArray(data?.photos)) {
        throw this._fail("parse-error", "Pexels returned an unreadable response.", context);
      }
      return parseItems(data, this.name, this.fullImage);
    } catch (e) {
      if (e?.name === "SentinelBreach" || e?.pexelsEngineError) throw e;
      return [];
    }
  };
}
