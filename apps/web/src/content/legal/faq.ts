import type { FaqDoc } from "./types";

export const faq: FaqDoc = {
  kind: "faq",
  slug: "faq",
  title: "Frequently asked questions",
  description: "Answers to common questions about accounts, communities and privacy on AreSocial.",
  version: "faq-2026-12-20-draft",
  updated: "2026-12-20",
  draft: true,
  entries: [
    { question: "Who can join AreSocial?", answer: "Placeholder answer. The final answer is being written." },
    { question: "How do I create a community?", answer: "Placeholder answer. The final answer is being written." },
    { question: "How do I report a post or comment?", answer: "Placeholder answer. The final answer is being written." },
    { question: "Can I download or delete my data?", answer: "Placeholder answer. The final answer is being written." },
  ],
};
