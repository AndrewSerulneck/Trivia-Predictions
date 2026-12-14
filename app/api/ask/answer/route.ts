import { handleSurvey } from "@/lib/crowdSourced/server/surveyHttp";
import { answerSurvey } from "@/lib/crowdSourced/server/surveyService";

// The survey page (docs/crowd-sourced-plan.md S1). 404 while its switch is off (lib/crowdSourced/flags.ts).
export const dynamic = "force-dynamic";

export const POST = (request: Request): Promise<Response> => handleSurvey(request, (input) => answerSurvey(request, input));
