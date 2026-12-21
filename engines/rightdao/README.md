# Right Dao

Right Dao web search, scraped from `rightdao.com`. No key needed.

## What it does

Loads `https://rightdao.com/search?q=...` and reads each `div.item` result: the title link, the description and the URL. Pages are 12 results each, up to 5 pages, requested with a `start` offset.

Bang: `!rdao`.

Time filters and safe search are not passed through, because Right Dao's parameters for them aren't known yet.

## What to expect

Right Dao is very fast, and it has its own index: in testing, most of its results per query did not appear in other engines' results.

Across 26 queries on political, election, and health topics, its results leaned more toward mainstream and fact-check sources than other engines' did, with no clear sign of bias toward views associated with Falun Gong or Epoch Times. That testing used the native ranking of the top results, so it isn't a full audit.

Its web index appears to stop around late October 2023: in testing, no dated web result came from 2024 or later, so web searches about recent events can return outdated pages. News search (`type=news`) is a separate index that stops at January 2026. Very short or ambiguous queries can also fail: "Shen Yun" returned pages about Chen Yun, while "Shen Yun Performing Arts" worked. It is strongest on historical and general questions, so it works best as a second opinion next to your other engines, with recent queries going to them.

Right Dao describes itself as an independent search engine that doesn't track searches, collect or sell personal data, or censor results. These are the site's own claims, which we haven't verified. Its Terms of Service (`/search/tos`) also contain internal contradictions—for example, claiming zero IP tracking or data collection in Section 1 while telling non-U.S. users their data is transferred and processed in the United States, and using recycled user-generated-content boilerplate.

### Operators & infrastructure

Right Dao does not name an operator on its `/search/about` or Terms of Service pages (the About page is also served at `search-e1.theepochtimes.com/search/about`). In a December 2020 [Epoch Times article](https://www.theepochtimes.com/tech/new-search-engine-develops-tech-to-display-uncensored-results-without-tracking-user-data-3605096), a developer identified as Steve Smith said Right Dao had no clear profit plan and took no funding from any consortium or business group. Public network, backend and tax records nonetheless show links to **Dynaweb Foundation** and Epoch Times infrastructure.

- **IP / ASN chain:** `rightdao.com` (`64.62.202.94`) sits in a `/27` block held in ARIN by **Century Data Service, Inc.** (`AS27291`), a New York corporation that shares a Middletown, NY PO box with the foundation. Hurricane Electric's downstream `rwhois` record for the same subnet assigns the customer contact to **Dynaweb Foundation** (EIN `36-4489245`).
- **Backend match:** Right Dao shares the same search API endpoint (`/customsearch/eet/search`) and session cookie pattern (`expand=2; sfmk=32`) as `search-e1.theepochtimes.com` (*The Epoch Times*). Epoch Times' search-e1 host serves Right Dao's interface, including its About page. Web search is disabled there. News search is live but returns only Epoch Times links, while on rightdao.com it covers many sources and stops at January 2026.
- **Funding context:** **Friends of Falun Gong** reported $1.29M in grants to **Dynaweb Foundation** across fiscal years 2018, 2019 and 2022. Dynaweb's officers are Peter Li and Chungeng "Bill" Xia; Xia also heads Dynamic Internet Technology. From 2019 to 2025, about $861k of $1.095M in outflows went to "internet services" or "charitable project", with no vendor named. None of these records mentions Right Dao.

## Transport

Right Dao's results are plain HTML, so the default `curl-fallback` transport is enough. The transport setting is the same as the other engines'.

## Troubleshooting

### "changed its results page"

Right Dao changed its markup. Check the search page for `div.results > div.item`.

### "blocked the request"

Slow down, or wait before searching again.
