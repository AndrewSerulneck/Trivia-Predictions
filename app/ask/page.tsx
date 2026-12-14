import type { Metadata, Viewport } from "next";
import { SurveyPage } from "@/components/ask/SurveyPage";
import { SURVEY_COPY } from "@/lib/crowdSourced/survey/page";
import { SURVEY_THEME } from "@/lib/themeTokens";

// The public survey page (docs/crowd-sourced-plan.md S3). Static: nothing is read until someone taps "I'm 18 or older",
// so a visit, or a link preview, costs no function call. The switch and noindex are in layout.tsx.

// What iMessage, WhatsApp and Reddit show. /brand/web/ is cached forever: new artwork gets a new file name
// (`npm run brand:ask-preview`).
const PICTURE = "/brand/web/ask-link-preview-v1.png";

export const metadata: Metadata = {
  title: { absolute: SURVEY_COPY.headline },
  description: SURVEY_COPY.subline,
  openGraph: {
    type: "website",
    siteName: "Hightop Challenge",
    title: SURVEY_COPY.headline,
    description: SURVEY_COPY.subline,
    images: [{ url: PICTURE, width: 1200, height: 630, alt: SURVEY_COPY.headline }],
  },
  twitter: { card: "summary_large_image", title: SURVEY_COPY.headline, description: SURVEY_COPY.subline, images: [PICTURE] },
};

export const viewport: Viewport = { themeColor: SURVEY_THEME.canvas.bottom };

const AskPage = () => <SurveyPage />;

export default AskPage;
