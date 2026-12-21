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

Right Dao describes itself as an independent search engine that doesn't track searches, collect or sell personal data, or censor results. These are the site's own claims, which we haven't verified. Its Terms of Service (`/search/tos`) also contain internal contradictions—for example, claiming zero IP tracking or data collection in Section 1 while telling non-U.S. users their data is transferred and processed in the United States, and using recycled user-generated-content boilerplate.

### Operators & infrastructure

Right Dao does not name an operator on its `/search/about` or Terms of Service pages, and when asked how it earns money, its operators said it has no monetization for now because its costs are manageable. However, public network, backend, and tax records link it to the **Dynaweb Foundation** and **Epoch Media Group** ecosystem:

- **IP / ASN chain:** `rightdao.com` (`64.62.202.94`) sits in a `/27` block held in ARIN by **Century Data Service, Inc.** (`AS27291`), a New York corporation that shares a Middletown, NY PO box with the foundation. Hurricane Electric's downstream `rwhois` record for the same subnet assigns the customer contact to **Dynaweb Foundation** (EIN `36-4489245`).
- **Backend match:** Right Dao shares the same search API endpoint (`/customsearch/eet/search`) and session cookie pattern (`expand=2; sfmk=32`) as `search-e1.theepochtimes.com` (*The Epoch Times*).
- **Funding context:** IRS Form 990-PF filings show Dynaweb Foundation's unpaid officers (**Peter Li** and **Chungeng "Bill" Xia**) hold roles at **Fei Tian College** and **Dynamic Internet Technology (DynaWeb)**. Public grant records show a $150,000 grant from **Friends of Falun Gong** (FY2022) and grants from Dynaweb Foundation to **Sound of Hope Radio Network** ($62,000, 2022) and **Fei Tian College** ($15,000, 2021). In FY2024–FY2025, the foundation reported ~$87k–$97k/year in qualifying distributions with $0 in itemized grants; what those expenses cover is not itemized in public summaries.

## Transport

Right Dao's results are plain HTML, so the default `curl-fallback` transport is enough. The transport setting is the same as the other engines'.

## Troubleshooting

### "changed its results page"

Right Dao changed its markup. Check the search page for `div.results > div.item`.

### "blocked the request"

Slow down, or wait before searching again.
