# Domain groups

Google-style grouping of web results. Results from the same site are shown together
under the best-ranked one as compact rows (title + one-line snippet + chevron). Results over
the cap collapse into a **More results from site »** link, which re-runs the search with
`site:thatsite` appended.

<div align="center">
    <img width="700" src="./screenshots/1.webp" />
</div>

## How it works

Grouping is **visual only**. The results list becomes a flex column and each result gets a
CSS `order`; the DOM order degoog produces is never touched. That matters while results
stream in: degoog checks that its rows sit at the end of the list in its own order and
re-appends every row on every update if they don't, so physically moving rows made the
plugin and degoog fight each other (flicker). Regrouping runs synchronously from a
`MutationObserver` and the `degoog-results-ready` / `degoog-results-settled` events, i.e.
before the browser paints, so streamed batches never show ungrouped.

Grouping key is the hostname without `www.`, so `docs.example.com` and `forum.example.com`
are separate groups. Image and video tabs are left alone.

Side effect of the visual-only approach: keyboard shortcuts and Tab order follow degoog's
own result order, not the grouped on-screen order.

## Settings

- **Max rows per site** — how many extra results from the same site are shown as rows
  under the first one (default 5). Further results from that site are collapsed into the
  "More results" link. `0` turns grouping off.
- **Never group these sites** — one domain per line, subdomains included.

The plugin registers a no-op `!domaingroups` bang only because degoog loads a plugin's
script, styles and settings only for plugins that register a command.
