export const SETTINGS_SCHEMA = [
  {
    key: "apiKey",
    label: "API Key",
    type: "password",
    secret: true,
    required: true,
    placeholder: "Pexels API key",
    description: "Free API key from pexels.com/api — required for this engine to work.",
  },
  {
    key: "orientation",
    label: "Orientation",
    type: "select",
    options: ["any", "landscape", "portrait", "square"],
    default: "any",
    description: "Only show photos with this orientation (default: any).",
  },
  {
    key: "size",
    label: "Minimum size",
    type: "select",
    options: ["any", "small", "medium", "large"],
    default: "any",
    description: "Minimum photo resolution: small (4MP), medium (12MP), large (24MP).",
  },
  {
    key: "perPage",
    label: "Results per page",
    type: "number",
    default: "30",
    description: "Photos fetched per page, 1–80 (default 30). Pexels caps this at 80.",
  },
  {
    key: "fullImage",
    label: "Full image",
    type: "select",
    options: ["original", "large", "large2x"],
    default: "original",
    description:
      "Image opened in the lightbox. Original is full resolution and can be several MB; large is ~940x650 and loads faster.",
  },
];
