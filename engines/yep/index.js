import { SETTINGS_SCHEMA } from './settings.js';
import {
  BLOCKED_STATUSES,
  buildHeaders,
  buildUrl,
  isCloudflareChallenge,
  MAX_PAGE,
  ORIGIN,
} from './request.js';
import { isSearchResponse, parseResults } from './parse.js';

export const type = 'web';
export const description = 'Yep web search, scraped from yep.com. Uses the JSON endpoint behind the Yep search page.';
export const site = `${ORIGIN}/`;

const NAME = 'Yep';

export default class YepEngine {
  isClientExposed = false;
  name = NAME;
  bangShortcut = 'yep';
  settingsSchema = SETTINGS_SCHEMA;

  _blocked(context, message) {
    return context?.engineError?.('blocked', message, { engine: NAME }) ?? new Error(message);
  }

  _challenge(context, message) {
    return context?.engineError?.('captcha', message, { engine: NAME }) ?? new Error(message);
  }

  async executeSearch(query, page = 1, _timeFilter, context) {
    const text = String(query ?? '').trim();
    if (!text) return [];
    if (Math.max(1, Number(page) || 1) > MAX_PAGE) return [];

    const doFetch = context?.fetch ?? fetch;
    const response = await this._run(doFetch, buildUrl(text, page, { lang: context?.lang }), context);
    const body = await response.text();

    if (isCloudflareChallenge(response, body)) {
      throw this._challenge(
        context,
        `${NAME} is showing a Cloudflare challenge. Use the built-in curl-impersonate transport.`,
      );
    }
    if (BLOCKED_STATUSES.includes(response.status)) {
      throw this._blocked(context, `${NAME} blocked the request (HTTP ${response.status}). Slow down.`);
    }
    if (!response.ok) {
      throw this._blocked(context, `${NAME} returned HTTP ${response.status}`);
    }

    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw new Error(`${NAME} changed its results response`);
    }
    if (!isSearchResponse(data)) {
      throw new Error(`${NAME} changed its results response`);
    }
    return parseResults(data, NAME);
  }

  async _run(doFetch, url, context) {
    const response = await doFetch(url, {
      headers: buildHeaders(context),
      redirect: 'follow',
    });
    context?.sentinel?.(response, this.name);
    return response;
  }
}
