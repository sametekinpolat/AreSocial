import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { LEGAL_DOCS } from "@/content/legal";

const doc = LEGAL_DOCS.privacy;

export const metadata: Metadata = { title: doc.title, description: doc.description };

export default function Page() {
  return <LegalPage doc={doc} />;
}
