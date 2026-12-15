/**
 * Site-wide reasons to report something (#113). These apply everywhere,
 * whatever community the content is in, so reports in these categories also
 * reach the global moderators. Breaking one community's own rules is the
 * separate COMMUNITY_RULE choice and goes to that community only.
 *
 * The keys must match the `ReportCategory` enum in prisma/schema.prisma
 * (a unit test checks this). Safe to import from client components.
 */

export type FollowUp = {
  question: string;
  options: readonly { value: string; label: string }[];
};

export type CategoryDefinition = {
  label: string;
  description: string;
  /** Asked after the category is picked. Its answer is required. */
  followUp?: FollowUp;
  /** Shown in the form when the category is picked. */
  notice?: string;
  /** The category says too little on its own: the reporter must explain. */
  requiresNote?: boolean;
};

const ME_OR_SOMEONE = (question: string): FollowUp => ({
  question,
  options: [
    { value: "ME", label: "Me" },
    { value: "SOMEONE_ELSE", label: "Someone else" },
  ],
});

export const REPORT_CATEGORIES = {
  HARASSMENT: {
    label: "Harassment or bullying",
    description: "Insulting, threatening or targeting someone again and again.",
    followUp: ME_OR_SOMEONE("Who is being harassed?"),
  },
  HATE: {
    label: "Hate",
    description: "Attacks people for who they are: ethnicity, religion, gender, sexuality, disability.",
  },
  VIOLENCE: {
    label: "Threats of violence",
    description: "Threatens, encourages or celebrates violence against someone.",
    followUp: ME_OR_SOMEONE("Who is threatened?"),
  },
  PERSONAL_INFO: {
    label: "Sharing personal information",
    description: "Phone numbers, addresses, ID numbers, private photos or messages shared without consent.",
    followUp: {
      question: "Whose information is it?",
      options: [
        { value: "ME", label: "Mine" },
        { value: "SOMEONE_ELSE", label: "Someone else's" },
      ],
    },
  },
  SEXUAL_CONTENT: {
    label: "Sexual content without consent",
    description: "Intimate images shared without consent, or any sexual content involving minors.",
    followUp: ME_OR_SOMEONE("Who is shown or affected?"),
  },
  SELF_HARM: {
    label: "Self-harm or suicide",
    description: "Someone may be at risk of hurting themselves.",
    notice:
      "If someone is in immediate danger, call 112. You don't have to handle this alone: your university's counselling service can help too.",
  },
  IMPERSONATION: {
    label: "Impersonation",
    description: "Pretends to be someone else.",
    followUp: {
      question: "Who is being impersonated?",
      options: [
        { value: "ME", label: "Me" },
        { value: "SOMEONE_ELSE", label: "Someone else" },
        { value: "ORGANIZATION", label: "A club or organisation" },
      ],
    },
  },
  SPAM: {
    label: "Spam",
    description: "Ads, scams, or the same thing posted again and again.",
  },
  ILLEGAL: {
    label: "Something illegal",
    description: "Selling drugs or weapons, fraud, or other illegal activity.",
  },
  OTHER: {
    label: "Other",
    description: "Something else that breaks AreSocial's rules. Tell us what's wrong.",
    requiresNote: true,
  },
} as const satisfies Record<string, CategoryDefinition>;

export type ReportCategoryKey = keyof typeof REPORT_CATEGORIES;

/** In the order the form lists them; "Other" stays last. */
export const REPORT_CATEGORY_KEYS = Object.keys(REPORT_CATEGORIES) as [ReportCategoryKey, ...ReportCategoryKey[]];

/**
 * Reports moderators hear about at once, one alert each, instead of in the
 * grouped "N reports waiting" alert (#146).
 */
export const URGENT_REPORT_CATEGORIES: readonly ReportCategoryKey[] = ["VIOLENCE", "SELF_HARM", "SEXUAL_CONTENT"];

export const isUrgentReportCategory = (category: string | null | undefined): boolean =>
  !!category && (URGENT_REPORT_CATEGORIES as readonly string[]).includes(category);

/** The extra choice for "breaks this community's own rules". */
export const COMMUNITY_RULE = "COMMUNITY_RULE" as const;

export function categoryDefinition(key: ReportCategoryKey): CategoryDefinition {
  return REPORT_CATEGORIES[key];
}

/** Label for a stored follow-up answer, e.g. "Who is being harassed? Me". */
export function describeDetail(key: ReportCategoryKey, detail: string | null): string | null {
  const followUp = categoryDefinition(key).followUp;
  if (!followUp || !detail) return null;
  const option = followUp.options.find((o) => o.value === detail);
  return option ? `${followUp.question} ${option.label}` : null;
}
