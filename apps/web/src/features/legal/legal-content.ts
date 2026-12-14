export interface LegalContentSection {
  id: string;
  heading: string;
  paragraphs: string[];
}

export interface LegalContent {
  lastUpdated: string;
  disclaimer: string;
  sections: LegalContentSection[];
}

const PLACEHOLDER_DISCLAIMER =
  "This page is a structural placeholder. The content below is illustrative and has not been reviewed by legal counsel — do not treat it as binding until it has been finalized.";

export const termsContent: LegalContent = {
  lastUpdated: "August 30, 2026",
  disclaimer: PLACEHOLDER_DISCLAIMER,
  sections: [
    {
      id: "who-this-applies-to",
      heading: "1. Who this applies to",
      paragraphs: [
        "These terms apply to anyone who accesses Bhetly, whether as a guest or as a signed-in member.",
      ],
    },
    {
      id: "acceptable-use",
      heading: "2. Acceptable use",
      paragraphs: [
        "You agree not to use Bhetly to harass, threaten, or exploit others, to share sexually explicit content involving minors, or to attempt to circumvent moderation, blocking, or reporting features.",
      ],
    },
    {
      id: "account-and-content-ownership",
      heading: "3. Account and content ownership",
      paragraphs: [
        "You retain ownership of anything you send through Bhetly. We do not claim ownership of your messages or media; our role is limited to transmitting and, where necessary, moderating them.",
      ],
    },
    {
      id: "termination",
      heading: "4. Termination",
      paragraphs: [
        "We may suspend or ban an account that violates these terms or our Community Guidelines, at our discretion, with or without prior notice.",
      ],
    },
    {
      id: "governing-law",
      heading: "5. Governing law",
      paragraphs: ["These terms are governed by the laws of Nepal."],
    },
  ],
};

export const privacyContent: LegalContent = {
  lastUpdated: "August 30, 2026",
  disclaimer: PLACEHOLDER_DISCLAIMER,
  sections: [
    {
      id: "data-we-collect",
      heading: "Data we collect",
      paragraphs: [
        "When you sign in with Google, we collect your name and email address. We also record usage data such as chat duration needed to enforce daily free-time limits.",
      ],
    },
    {
      id: "how-we-use-it",
      heading: "How we use it",
      paragraphs: [
        "We use your data to operate matching, moderation, and billing, and to keep the service safe for everyone.",
      ],
    },
    {
      id: "data-retention",
      heading: "Data retention",
      paragraphs: [
        "We keep data only as long as needed for the purposes above, and delete it on a retention schedule.",
      ],
    },
    {
      id: "your-rights",
      heading: "Your rights",
      paragraphs: [
        "You can request deletion of your account and associated data at any time by contacting support.",
      ],
    },
    {
      id: "contact",
      heading: "Contact",
      paragraphs: ["Questions about this policy can be directed to our support channel."],
    },
  ],
};

export const communityGuidelinesContent: LegalContent = {
  lastUpdated: "August 30, 2026",
  disclaimer: PLACEHOLDER_DISCLAIMER,
  sections: [
    {
      id: "respectful-behavior",
      heading: "Respectful behavior",
      paragraphs: [
        "Treat the person on the other side of the chat the way you'd want to be treated. Harassment, hate speech, and unwanted sexual content are never acceptable.",
      ],
    },
    {
      id: "zero-tolerance",
      heading: "Zero tolerance for exploitation",
      paragraphs: [
        "Content involving or targeting minors, and any attempt to solicit or exploit another person, results in an immediate, permanent ban and may be reported to authorities.",
      ],
    },
    {
      id: "reporting-and-enforcement",
      heading: "Reporting and enforcement",
      paragraphs: [
        "Use the report button in any chat to flag a problem. Reports are reviewed, and repeat offenders are automatically suspended.",
      ],
    },
  ],
};
