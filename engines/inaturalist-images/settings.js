export const SETTINGS_SCHEMA = [
  {
    key: "quality",
    label: "Quality grade",
    type: "select",
    options: ["any", "research", "needs_id"],
    default: "any",
    description:
      "Research grade is community-verified; needs ID is still waiting for an identification.",
  },
  {
    key: "evidence",
    label: "Evidence of presence",
    type: "select",
    options: ["any", "organism", "feather", "scat", "track", "bone", "molt", "gall", "egg", "hair", "leafmine", "construction"],
    default: "any",
    description: "Only show observations of a particular sign, like scat, tracks, or a gall.",
  },
  {
    key: "lifeStatus",
    label: "Alive or dead",
    type: "select",
    options: ["any", "alive", "dead"],
    default: "any",
    description: "Only show observations marked alive or dead.",
  },
];
