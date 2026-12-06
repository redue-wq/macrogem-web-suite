// Domain groups: Google-style grouping of web results. Results from the same site are pulled up
// under the first (best-ranked) result from that site and shown as compact rows with a chevron.
// Results over the cap collapse into a "More results from site »" link (a site: search).
// The grouping itself runs in the browser (script.js + style.css); this file only registers
// the plugin (degoog only loads script/style/settings for plugins that register a command)
// and serves the settings to script.js.

const DEFAULTS = { maxChildren: 5, exclude: [], nearTop: 4 };

let cfg = { ...DEFAULTS };

export default {
  name: "Domain groups",
  description:
    "Groups web results from the same site under the best one, as compact rows with a 'More results from site' link (Google style).",

  // No-op bang, see the note at the top of the file.
  trigger: "domaingroups",
  async execute() {
    return {
      title: "Domain groups",
      html: "<p>Domain groups is active on web results. Configure it in Settings &gt; Plugins.</p>",
    };
  },

  settingsSchema: [
    {
      key: "maxChildren",
      label: "Max rows per site",
      type: "number",
      description:
        "How many extra results from the same site are shown as rows under the first one (default 5). Further results from that site are collapsed into a 'More results from site' link. 0 turns grouping off.",
    },
    {
      key: "exclude",
      label: "Never group these sites",
      type: "textarea",
      description:
        "One domain per line (example.com). Subdomains are included. Results from these sites are always listed on their own.",
    },
    {
      key: "nearTop",
      label: "Single-engine rows only in the top N",
      type: "number",
      description:
        "A result from a site that only one engine returned is shown as an extra row only if it ranks in the top N (default 4). Results that more than one engine returned can show anywhere. 0 means only multi-engine results get rows.",
    },
  ],

  configure(settings) {
    const n = parseInt(settings?.maxChildren, 10);
    const top = parseInt(settings?.nearTop, 10);
    cfg = {
      maxChildren: Number.isFinite(n) && n >= 0 ? n : DEFAULTS.maxChildren,
      nearTop: Number.isFinite(top) && top >= 0 ? top : DEFAULTS.nearTop,
      exclude: String(settings?.exclude || "")
        .split(/[\n,]/)
        .map((l) => l.trim().toLowerCase().replace(/^www\./, ""))
        .filter(Boolean),
    };
  },

  routes: [
    {
      method: "get",
      path: "/config",
      handler: async () =>
        new Response(JSON.stringify(cfg), {
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        }),
    },
  ],
};
