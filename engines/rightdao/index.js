import * as cheerio from 'cheerio';
import { SETTINGS_SCHEMA } from './settings.js';
import { BLOCKED_STATUSES, buildHeaders, buildUrl, MAX_PAGE, ORIGIN } from './request.js';
import { isSearchPage, parseWeb } from './parse.js';

export const type = 'web';
export const description = 'Right Dao web search, scraped from rightdao.com. Fast, with its own index. Its results appear to stop around late 2023, and its owners are not publicly identified.';
export const site = `${ORIGIN}/`;

const NAME = 'Right Dao';

export default class RightDaoEngine {
  isClientExposed = false;
  name = NAME;
  bangShortcut = 'rdao';
  settingsSchema = SETTINGS_SCHEMA;

  _blocked(context, message) {
    return context?.engineError?.('blocked', message, { engine: NAME }) ?? new Error(message);
  }

  async executeSearch(query, page = 1, _timeFilter, context) {
    const text = String(query ?? '').trim();
    if (!text) return [];
    if (page > MAX_PAGE) return [];

    const doFetch = context?.fetch ?? fetch;
    const response = await doFetch(buildUrl(text, page), {
      headers: buildHeaders(context),
      redirect: 'follow',
    });
    context?.sentinel?.(response, this.name);

    if (BLOCKED_STATUSES.includes(response.status)) {
      throw this._blocked(context, `${NAME} blocked the request (HTTP ${response.status}). Slow down.`);
    }
    if (!response.ok) {
      throw this._blocked(context, `${NAME} returned HTTP ${response.status}`);
    }

    const $ = cheerio.load(await response.text());
    if (!isSearchPage($)) {
      throw new Error(`${NAME} changed its results page`);
    }
    return parseWeb($, NAME);
  }
}
