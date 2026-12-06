# Right Dao

Right Dao web search, scraped from `rightdao.com`. No key needed.

## What it does

Loads `https://rightdao.com/search?q=...` and reads each `div.item` result: the title link, the description and the URL. Pages are 12 results each, up to 5 pages, requested with a `start` offset.

Bang: `!rdao`.

Time filters and safe search are not passed through, because Right Dao's parameters for them aren't known yet.

## What to expect

Right Dao is very fast, and it has its own index: in testing, most of its results per query did not appear in other engines' results.

Across 26 queries on political, election, and health topics, its results leaned more toward mainstream and fact-check sources than other engines' did, with no clear sign of bias toward its owners' views. That testing used the native ranking of the top results, so it isn't a full audit.

Its index appears to stop around late 2023. In testing, none of the dated results came from 2024 or later, so searches about recent events or products can return outdated pages. Very short or ambiguous queries can also fail: "Shen Yun" returned pages about Chen Yun, while "Shen Yun Performing Arts" worked. It is strongest on historical and general questions, so it works best as a second opinion next to your other engines, with recent queries going to them.

Right Dao describes itself as an independent search engine that doesn't track searches, collect or sell personal data, or censor results. These are the site's own claims, which we haven't verified.

Its owners have not been publicly identified, and there is little independent reporting about it. When asked how it earns money, its operators said it has no monetization for now because its costs are manageable. Its search pages match an Epoch Times–hosted search site, and The Epoch Times has indirect ties to the Falun Gong movement.

## Transport

Right Dao's results are plain HTML, so the default `curl-fallback` transport is enough. The transport setting is the same as the other engines'.

## Troubleshooting

### "changed its results page"

Right Dao changed its markup. Check the search page for `div.results > div.item`.

### "blocked the request"

Slow down, or wait before searching again.
