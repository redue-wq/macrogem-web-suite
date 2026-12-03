# Image gate

Topic-routing for specialist image engines, on the Images tab. Results from
topic-specific engines (iNaturalist, GBIF, NASA Images...) only appear, and keep
their ranking boost, when a small embedding model (bge-small, 34 MB, runs as
WebAssembly **in the browser**) says the query is actually about their topic.
Generic engines are never filtered, and ambiguous queries ("python", "apple")
fade toward normal ranking and show everything.

Secondarily, it hides results from a bundled list of AI-slop domains, plus any
extra domains you add in settings. This part is independent of the classifier
and applies to every image result.

## Why browser-side

The classifier runs on the visitor's machine via WebGPU-less WASM, so the server
stays stateless and no query text is sent anywhere. The model and runtime are
served from the plugin's own `vendor/` directory.

## Setup

`vendor/` is not stored in git (three binaries + a 34 MB model). After
installing/cloning, run:

    ./fetch-vendor.sh

Pinned versions: transformers.js 4.3.2, onnxruntime-web 1.31.0-dev.20260914
(byte-identical to the tested build), model `Xenova/bge-small-en-v1.5` q8.

## Settings

- **Topic engines** — one row per topic: engine names (as shown in the results
  sidebar) + example phrases, `;`-separated. **Leave the examples empty to use
  the built-in template for those engines** (iNaturalist/GBIF → wildlife, NASA
  Images → space); written examples always override the template. A row for an
  engine without a template and without examples is dropped.
- **Everything else** — phrases for non-topic searches; the topics compete
  against this group. Empty → built-in general-image default set.
- **Uncertainty softness** — temperature of the softmax over topic scores:
  lower decides sooner, higher stays undecided longer (default 0.03).
- **Hide below weight** — hide a topic engine's results once its weight falls
  under this; `0` never hides (default 0.05).
- **Max wait before searching (ms)** — skip engines that would be hidden in the
  search request itself, waiting at most this long for the classifier; `0`
  disables skipping (default 400).
- **Extra blocked domains** — one domain per line, added to the bundled AI-slop
  blocklist. Subdomains are included.
