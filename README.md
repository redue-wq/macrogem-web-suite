# macrogem-web-suite

Plugins I made for fun and personal use that started as a parody of Microsoft.

Community plugins and themes for [degoog](https://github.com/degoog-org/degoog) 

## Taxonomy Panel — `plugins/taxonomy-panel`

When a query matches a taxon in the Catalogue of Life (GBIF's primary taxonomy), shows a card above the results with the full classification tree, IUCN status, occurrence stats and a range map.

<div align="center">
    <img width="700" src="./plugins/taxonomy-panel/screenshots/1.webp" />
</div>

## Domain Groups — `plugins/domain-groups`

Google-style grouping of web results. Results from the same site are shown together under the best-ranked one as compact rows (title, one-line snippet, chevron), and anything over the cap collapses into a "More results from site »" link that re-runs the search with `site:`. Grouping is visual only (CSS `order`), so it doesn't fight degoog's streaming updates. Max rows per site and a never-group list are settings.

<div align="center">
    <img width="700" src="./plugins/domain-groups/screenshots/1.webp" />
</div>

## Wikipedia with Infobox — `plugins/wikipedia-slot`

When the results include a Wikipedia article, shows a Kagi-style knowledge-panel card near the top with the lead paragraph, image and infobox facts. No API key needed; settings for how many articles may produce a card, the image and the infobox.

<div align="center">
    <img width="360" src="./plugins/wikipedia-slot/screenshots/1.webp" />
</div>

## Marginalia — `engines/marginalia`

Marginalia Search, the indie engine indexing the small, old and text-heavy web.

<div align="center">
    <img width="700" src="./engines/marginalia/screenshots/1.webp" />
</div>

## GBIF — `engines/gbif-images`

Photos of life on Earth from the Global Biodiversity Information Facility: field observations, herbarium sheets, museum specimens and fossils, through the official GBIF API. No key needed.

<div align="center">
    <img width="400" src="./engines/gbif-images/screenshots/1.webp" />
</div>

## iNaturalist — `engines/inaturalist-images`

Species photos from iNaturalist observations, with taxon names, observer and research-grade info, on the Images tab or with `!nat`. No key needed.

<div align="center">
    <img width="400" src="./engines/inaturalist-images/screenshots/1.webp" />
</div>

## Pixabay — `engines/pixabay-images`

Royalty-free images from Pixabay on the Images tab or with `!pixabay`. Requires a free API key from your [Pixabay account](https://pixabay.com/api/docs/), entered in Settings > Engines > Pixabay. Settings for image type, orientation, safe search, results per page and lightbox image size. AI-generated images are hidden by default with a tag-based filter (Pixabay's API has no AI flag), toggleable in settings. Every result credits the contributor and links back to its Pixabay page, as asked by the Pixabay API guidelines; responses are cached for 23 hours.

## Right Dao — `engines/rightdao`

Right Dao web search, scraped from `rightdao.com`. Fast, with its own index. Its results appear to stop around late 2023, and its owners are not publicly identified. Use it with `!rdao` as a second opinion. No key needed.

## Yep — `engines/yep`

Yep is an engine with its own index and it is made by the Search engine optimization company Ahrefs. Scraped from `yep.com`'s `/web/v1/search` JSON endpoint. No key needed. Bang: `!yep`. Defaults to the built-in `curl-impersonate` transport because Cloudflare challenges plain requests. Returns up to 20 results on page 1; safe search and time filters are not exposed by the endpoint.

<div align="center">
    <img width="165" src="./engines/yep/screenshots/1.webp" />
</div>

## Bong — `themes/bong`

- Bong theme.

<div align="center">
    <img width="700" src="./themes/bong/screenshots/home.png" />
</div>

<div align="center">
    <img width="700" src="./themes/bong/screenshots/home-dark.png" />
</div>

<div align="center">
    <img width="700" src="./themes/bong/screenshots/results.png" />
</div>
