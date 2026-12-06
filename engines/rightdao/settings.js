export const SETTINGS_SCHEMA = [
  {
    key: 'outgoingTransport',
    label: 'Outgoing HTTP client transport',
    type: 'select',
    options: ['fetch', 'curl', 'curl-fallback', 'camoufox'],
    default: 'curl-fallback',
    description:
      'Right Dao serves its results as plain HTML, so curl-fallback works. Camoufox is only needed if plain requests get blocked.',
  },
];
