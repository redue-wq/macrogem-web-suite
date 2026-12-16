export const SETTINGS_SCHEMA = [
  {
    key: 'outgoingTransport',
    label: 'Outgoing HTTP client transport',
    type: 'select',
    options: ['curl-impersonate', 'fetch', 'curl', 'curl-fallback'],
    default: 'curl-impersonate',
    description:
      'Yep is an engine with its own index and it is made by the Search engine optimization company Ahrefs. Yep is behind Cloudflare, which challenges plain fetch and curl requests. The built-in curl-impersonate transport works without installing anything else.',
  },
];
