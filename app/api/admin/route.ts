import { speedTriviaError } from "@/lib/speedTriviaAdmission";
import { NextResponse } from "next/server";
import { venueHasActivePos } from "@/lib/pos/connections";
import { listStuckSquareClaims, retrySquareFunding } from "@/lib/pos/squareStuckClaims";
import {
  applyPlaceholderAdToAllInlineSlots,
  bulkDeleteAdminAdvertisements,
  bulkSetAdminAdvertisementsActive,
  createAdminAdvertisement,
  createAdminVenueScreenSponsor,
  deleteAdminAccount,
  deleteAdminVenue,
  getAdminVenueDeletionSummary,
  repairOrphanedVenueOwnerLink,
  listOrphanedOwnerAccounts,
  deleteOrphanedOwnerAccount,
  listHiddenVenues,
  restoreLapsedVenue,
  deleteAdminVenueScreenSponsor,
  createAdminVenue,
  autoSettleResolvedPredictionMarkets,
  createAdminTriviaQuestion,
  deleteAdminAdvertisement,
  deleteAdminTriviaQuestion,
  deleteAdminLiveTriviaQuestionInFile,
  deleteAdminSpeedTriviaQuestionInFile,
  getAdminAdsDebugSnapshot,
  getAdminAdvertisementById,
  getAdminGeographicHierarchy,
  bulkUpdateAdminTriviaQuestions,
  listAdminAccounts,
  listPendingPredictionSummaries,
  listAdminAdvertisements,
  listAdminAdvertisementsByIds,
  listAdminPickEmMatchupsByDate,
  listAdminPickEmUnsettledGames,
  listAdminTriviaQuestions,
  listAdminVenueScreenSponsors,
  listAllLiveTriviaCategories,
  listAllSpeedTriviaCategories,
  listAdminLiveTriviaQuestionsFromFiles,
  listAdminSpeedTriviaQuestionsFromFiles,
  resolvePendingPredictionMarket,
  setAccountGodMode,
  settleAdminPickEmGame,
  updateAdminVenue,
  updateAdminAdvertisement,
  updateAdminVenueScreenSponsor,
  updateAdminTriviaQuestion,
  updateAdminLiveTriviaQuestionInFile,
  updateAdminSpeedTriviaQuestionInFile,
  updateAdPlacements,
} from "@/lib/admin";
import type { PlaceholderAdTemplateInput } from "@/lib/admin";
import { requireAdminAuth } from "@/lib/adminAuth";
import { isPartnerMessagesEnabled } from "@/lib/partnerMessageRules";
import { listVenueMessagesForAdmin, setVenueMessagesPaused, VenueMessagesUnavailableError } from "@/lib/push/venueMessages";
import {
  RETIRED_BINGO_INLINE_AD_MESSAGE,
  isRetiredBingoInlinePlacement,
} from "@/lib/adPlacements";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  createChallengeCampaign,
  deleteChallengeCampaign,
  getChallengeCampaignDefinitionId,
  getChallengeCampaignRedemptionCounts,
  getChallengeFinalizedPrize,
  listChallengeCampaignProgress,
  listChallengeCampaigns,
  listChallengeCycleSettlements,
  listChallengeCycleWinners,
  updateChallengeCampaign,
} from "@/lib/challengeCampaigns";
import {
  REWARD_GAME_WINNER_UNSUPPORTED_MESSAGE,
  REWARD_INVALID_PRIZE_MESSAGE,
  REWARD_PICKEM_ADMIN_EDIT_MESSAGE,
  REWARD_INVALID_QUANTITY_MESSAGE,
  REWARD_INVALID_THRESHOLD_MESSAGE,
  REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE,
  REWARD_SQUARES_UNAVAILABLE_MESSAGE,
  REWARD_BRACKET_UNAVAILABLE_MESSAGE,
  REWARD_NIGHT_UNAVAILABLE_MESSAGE,
  REWARD_CATCHPHRASE_UNAVAILABLE_MESSAGE,
  REWARD_BRACKET_LOCKED_MESSAGE,
  REWARD_REQUIRES_SCHEDULED_GAME_MESSAGE,
  REWARD_UNKNOWN_DEFINITION_MESSAGE,
  REWARD_UNSUPPORTED_CADENCE_MESSAGE,
  RewardConflictError,
  RewardTermsError,
  createReward,
  attachRewardDescriptions,
  resolveRewardCreationContext,
  type RewardPrizeInput,
} from "@/lib/rewards";
import type { NFLRewardWeekScope } from "@/lib/nflPickEmRewardWeeks";
import { PICKEM_PRIZE_DEFINITION_ID, pickemPrizeAdminPatchRefusal } from "@/lib/pickemPrizes";
import { recordAdClick, recordAdImpression } from "@/lib/ads";
import type {
  AdDisplayTrigger,
  AdPageKey,
  AdSlot,
  AdType,
  CampaignRecurringType,
  ChallengeScheduleType,
  ChallengeImageFitMode,
  ChallengeGameWinnerSlot,
  ChallengeLeaderboardTiebreaker,
  ChallengeMode,
  ChallengeWinCondition,
  PrizeType,
} from "@/types";
import {
  createAdminLiveShowdownSchedule,
  deleteAdminLiveShowdownSchedule,
  forceAdvanceLiveShowdownToNextQuestion,
  getAdminLiveShowdownSessionQuestions,
  getLiveShowdownRoundCategories,
  listAdminLiveShowdownSchedules,
  previewLiveShowdownScheduleChange,
  replaceRoundQuestionsWithCategory,
  replaceSingleSessionQuestion,
  swapSessionQuestion,
  resetLiveShowdownAnswersForSchedule,
  updateAdminLiveShowdownSchedule,
  updateAdminLiveShowdownSessionQuestions,
} from "@/lib/liveShowdownAdmin";
import {
  describeCascadeReport,
  describeScheduleChangePreview,
  isScheduleChangeSettlementError,
} from "@/lib/rewardGameSlotCascade";

export async function GET(request: Request) {
  try {
    const auth = await requireAdminAuth(request);
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const resource = searchParams.get("resource");

    if (resource === "trivia") {
      const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
      const pageSize = Math.min(10000, Math.max(1, parseInt(searchParams.get("pageSize") ?? "25", 10)));
      const questionTypeRaw = String(searchParams.get("questionType") ?? "").trim().toLowerCase();
      const category = String(searchParams.get("category") ?? "").trim() || undefined;
      const answerFormatFilter = String(searchParams.get("answerFormat") ?? "").trim() || undefined;
      const sortByRaw = String(searchParams.get("sortBy") ?? "").trim();
      const sortDirectionRaw = String(searchParams.get("sortDirection") ?? "").trim().toLowerCase();
      const sortBy =
        sortByRaw === "category" || sortByRaw === "difficulty" || sortByRaw === "question_pool" || sortByRaw === "answer_format" || sortByRaw === "created_at"
          ? sortByRaw
          : undefined;
      const sortDirection = sortDirectionRaw === "asc" || sortDirectionRaw === "desc" ? sortDirectionRaw : undefined;

      // File-based question banks for live and speed trivia
      if (questionTypeRaw === "live") {
        const result = await listAdminLiveTriviaQuestionsFromFiles({
          page,
          pageSize,
          category,
          sortBy,
          sortDirection,
          answerFormat: answerFormatFilter,
        });
        return NextResponse.json({ ok: true, ...result });
      }
      if (questionTypeRaw === "speed") {
        const result = await listAdminSpeedTriviaQuestionsFromFiles({
          page,
          pageSize,
          category,
          sortBy,
          sortDirection,
          answerFormat: answerFormatFilter,
        });
        return NextResponse.json({ ok: true, ...result });
      }

      // Supabase fallback (no questionType param)
      const rawPool = String(searchParams.get("questionPool") ?? "").trim();
      const questionPool = rawPool || undefined;
      const answerFormat = String(searchParams.get("answerFormat") ?? "").trim() || undefined;
      const startDate = String(searchParams.get("startDate") ?? "").trim() || undefined;
      const endDate = String(searchParams.get("endDate") ?? "").trim() || undefined;
      const result = await listAdminTriviaQuestions({
        page,
        pageSize,
        questionPool,
        answerFormat,
        category,
        startDate,
        endDate,
        sortBy,
        sortDirection,
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (resource === "apply-placeholder-inline") {
      return NextResponse.json(
        { ok: false, error: "Method not allowed. Use POST for apply-placeholder-inline." },
        { status: 405 }
      );
    }

    if (resource === "trivia-categories") {
      const questionTypeRaw = String(searchParams.get("questionType") ?? "").trim().toLowerCase();
      if (questionTypeRaw === "live") {
        const categories = await listAllLiveTriviaCategories();
        return NextResponse.json({ ok: true, categories });
      }
      if (questionTypeRaw === "speed") {
        const categories = await listAllSpeedTriviaCategories();
        return NextResponse.json({ ok: true, categories });
      }
      return NextResponse.json({ ok: false, error: "questionType is required (live or speed)" }, { status: 400 });
    }

    if (resource === "ads") {
      const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
      const pageSize = Math.min(200, Math.max(1, parseInt(searchParams.get("pageSize") ?? "25", 10)));
      const search = String(searchParams.get("search") ?? "").trim() || undefined;
      const parseCsv = (value: string | null) =>
        String(value ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
      const venueIds = parseCsv(searchParams.get("venueIds"));
      const cities = parseCsv(searchParams.get("cities"));
      const zipCodes = parseCsv(searchParams.get("zipCodes"));
      const states = parseCsv(searchParams.get("states"));
      const regions = parseCsv(searchParams.get("regions"));
      const pageKeyRaw = String(searchParams.get("pageKey") ?? "").trim();
      const adTypeRaw = String(searchParams.get("adType") ?? "").trim();
      const activeRaw = String(searchParams.get("active") ?? "").trim().toLowerCase();
      const pageKey =
        pageKeyRaw === "join" ||
        pageKeyRaw === "venue" ||
        pageKeyRaw === "trivia" ||
        pageKeyRaw === "sports-bingo" ||
        pageKeyRaw === "pickem" ||
        pageKeyRaw === "fantasy" ||
        pageKeyRaw === "global" ||
        pageKeyRaw === "all"
          ? (pageKeyRaw as any)
          : undefined;
      const adType =
        adTypeRaw === "popup" || adTypeRaw === "banner" || adTypeRaw === "inline" || adTypeRaw === "all"
          ? (adTypeRaw as any)
          : undefined;
      const active =
        activeRaw === "active" || activeRaw === "inactive" || activeRaw === "all"
          ? (activeRaw as "active" | "inactive" | "all")
          : undefined;
      const result = await listAdminAdvertisements({
        page,
        pageSize,
        search,
        pageKey,
        adType,
        active,
        venueIds,
        cities,
        zipCodes,
        states,
        regions,
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (resource === "ads-geography") {
      const hierarchy = await getAdminGeographicHierarchy();
      return NextResponse.json({ ok: true, hierarchy });
    }

    if (resource === "pickem-unsettled") {
      const items = await listAdminPickEmUnsettledGames();
      return NextResponse.json({ ok: true, items });
    }

    if (resource === "pickem-matchups") {
      const date = String(searchParams.get("date") ?? "").trim();
      const tzOffsetMinutes = String(searchParams.get("tzOffsetMinutes") ?? "").trim();
      if (!date) {
        return NextResponse.json({ ok: false, error: "date is required (YYYY-MM-DD)." }, { status: 400 });
      }
      const items = await listAdminPickEmMatchupsByDate({ date, tzOffsetMinutes });
      return NextResponse.json({ ok: true, items, date });
    }

    if (resource === "ads-debug") {
      const rawWindow = Number.parseInt(searchParams.get("windowHours") ?? "24", 10);
      const windowHours = Number.isFinite(rawWindow) ? rawWindow : 24;
      const startDate = String(searchParams.get("startDate") ?? "").trim() || undefined;
      const endDate = String(searchParams.get("endDate") ?? "").trim() || undefined;
      const snapshot = await getAdminAdsDebugSnapshot({ startDate, endDate, windowHours });
      return NextResponse.json({ ok: true, snapshot });
    }

    if (resource === "predictions-pending") {
      const items = await listPendingPredictionSummaries();
      return NextResponse.json({ ok: true, items });
    }

    if (resource === "venue-screen-sponsors") {
      const venueId = String(searchParams.get("venueId") ?? "").trim();
      if (!venueId) {
        return NextResponse.json({ ok: false, error: "venueId is required." }, { status: 400 });
      }
      const items = await listAdminVenueScreenSponsors(venueId);
      return NextResponse.json({ ok: true, items });
    }

    if (resource === "venue-deletion-summary") {
      const venueId = String(searchParams.get("id") ?? "").trim();
      if (!venueId) {
        return NextResponse.json({ ok: false, error: "id is required." }, { status: 400 });
      }
      try {
        const summary = await getAdminVenueDeletionSummary(venueId);
        return NextResponse.json({ ok: true, summary });
      } catch (error) {
        if (error instanceof Error && error.message === "Venue not found.") {
          return NextResponse.json({ ok: false, error: error.message }, { status: 404 });
        }
        throw error;
      }
    }

    if (resource === "orphaned-owner-accounts") {
      const accounts = await listOrphanedOwnerAccounts();
      return NextResponse.json({ ok: true, accounts });
    }

    // Display codes for Admin → Venues (one bounded read). A rep types the code on the Hightop Challenge TV app's
    // Connect screen (Option 2) to show any venue's display without the partner signing in (docs/fire-tv-app-plan.md).
    if (resource === "venue-display-codes") {
      const { data, error } = await supabaseAdmin!.from("venues").select("id, display_code");
      if (error) throw new Error(error.message ?? "Failed to load display codes.");
      const codes: Record<string, string> = {};
      for (const row of (data ?? []) as Array<{ id: string; display_code: string | null }>) {
        if (row.display_code) codes[row.id] = row.display_code;
      }
      return NextResponse.json({ ok: true, codes }, { headers: { "Cache-Control": "no-store" } });
    }

    if (resource === "hidden-venues") {
      const venues = await listHiddenVenues();
      return NextResponse.json({ ok: true, venues });
    }

    // Square gift card attempts that never finished (POS plan Phase 2c). On demand only.
    if (resource === "pos-stuck-claims") {
      const { claims, needsAction } = await listStuckSquareClaims();
      return NextResponse.json({ ok: true, claims, needsAction });
    }

    // Partner-written push messages + paused bars (native app plan Phase 5.5). On demand only.
    if (resource === "partner-messages") {
      if (!isPartnerMessagesEnabled()) return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
      try {
        const { messages, pauses } = await listVenueMessagesForAdmin();
        return NextResponse.json({ ok: true, messages, pauses });
      } catch (error) {
        if (!(error instanceof VenueMessagesUnavailableError)) throw error;
        return NextResponse.json({ ok: false, error: error.message }, { status: 503 });
      }
    }

    if (resource === "challenge-campaigns") {
      const venueId = String(searchParams.get("venueId") ?? "").trim() || undefined;
      const includeInactive = String(searchParams.get("includeInactive") ?? "true").trim().toLowerCase() !== "false";
      const includeResolved = String(searchParams.get("includeResolved") ?? "true").trim().toLowerCase() !== "false";
      const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
      const pageSize = Math.min(200, Math.max(1, parseInt(searchParams.get("pageSize") ?? "100", 10)));
      const allItems = await listChallengeCampaigns({ venueId, includeInactive, includeResolved });
      const total = allItems.length;
      const from = (page - 1) * pageSize;
      // Described per page, not per list: the cost stays bounded by pageSize.
      // A null venueId ("All venues") describes each reward against its own venue.
      const items = await attachRewardDescriptions(allItems.slice(from, from + pageSize), venueId ?? null);
      return NextResponse.json({ ok: true, items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
    }

    // The prize counts behind the reward delete confirm, so an admin is told what
    // a hard delete would cost before choosing it.
    if (resource === "challenge-campaign-redemption-counts") {
      const challengeId = String(searchParams.get("challengeId") ?? "").trim();
      if (!challengeId) {
        return NextResponse.json({ ok: false, error: "challengeId is required." }, { status: 400 });
      }
      const counts = await getChallengeCampaignRedemptionCounts(challengeId);
      return NextResponse.json({ ok: true, counts });
    }

    if (resource === "challenge-campaign-progress") {
      const challengeId = String(searchParams.get("challengeId") ?? "").trim() || undefined;
      const venueId = String(searchParams.get("venueId") ?? "").trim() || undefined;
      const userId = String(searchParams.get("userId") ?? "").trim() || undefined;
      const items = await listChallengeCampaignProgress({ challengeId, venueId, userId });
      return NextResponse.json({ ok: true, items });
    }

    if (resource === "challenge-cycle-winners") {
      const challengeId = String(searchParams.get("challengeId") ?? "").trim();
      if (!challengeId) {
        return NextResponse.json({ ok: false, error: "challengeId is required." }, { status: 400 });
      }
      const items = await listChallengeCycleWinners(challengeId);
      // A weekly places reward also records weeks nobody won (no scorers / below the minimum), which
      // have no winner row. Bounded: one row per settled week of this one reward.
      const settlements = await listChallengeCycleSettlements({ challengeIds: [challengeId], cycleStartFrom: new Date(0) });
      return NextResponse.json({ ok: true, items, settlements });
    }

    if (resource === "challenge-finalized-prize") {
      const challengeId = String(searchParams.get("challengeId") ?? "").trim();
      if (!challengeId) {
        return NextResponse.json({ ok: false, error: "challengeId is required." }, { status: 400 });
      }
      const prize = await getChallengeFinalizedPrize(challengeId);
      return NextResponse.json({ ok: true, prize });
    }

    if (resource === "reward-context") {
      const venueId = String(searchParams.get("venueId") ?? "").trim();
      const definitionId = String(searchParams.get("definitionId") ?? "").trim();
      if (!venueId) {
        return NextResponse.json({ ok: false, error: "venueId is required." }, { status: 400 });
      }
      try {
        // posConnected (POS plan Phase 1): the wizard asks a percent-off prize's value at the
        // register only when the venue has a live POS connection.
        const [resolved, posConnected] = await Promise.all([
          resolveRewardCreationContext(venueId, definitionId),
          venueHasActivePos(venueId),
        ]);
        return NextResponse.json({ ok: true, context: { ...resolved, posConnected } });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to resolve prize context.";
        const status = message === REWARD_UNKNOWN_DEFINITION_MESSAGE ? 400 : 500;
        return NextResponse.json({ ok: false, error: message }, { status });
      }
    }

    if (resource === "session") {
      return NextResponse.json({ ok: true, isAdmin: true, scope: "join" });
    }

    if (resource === "accounts") {
      const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
      const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") ?? "25", 10)));
      const search = String(searchParams.get("search") ?? "").trim();
      const result = await listAdminAccounts({ page, pageSize, search });
      return NextResponse.json({ ok: true, ...result, page, pageSize, totalPages: Math.max(1, Math.ceil(result.total / pageSize)) });
    }

    if (resource === "username-moderation-log") {
      const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
      const pageSize = Math.min(200, Math.max(1, parseInt(searchParams.get("pageSize") ?? "50", 10)));
      const blockedOnly = searchParams.get("blockedOnly") === "1";
      if (!supabaseAdmin) {
        return NextResponse.json({ ok: false, error: "Supabase admin not configured." }, { status: 500 });
      }
      let query = supabaseAdmin
        .from("username_change_attempts")
        .select("id, requested_username, failure_reason, success, requester_ip, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);
      if (blockedOnly) {
        query = query.eq("failure_reason", "moderation-blocked");
      }
      const { data, error: qErr, count } = await query;
      if (qErr) {
        return NextResponse.json({ ok: false, error: qErr.message }, { status: 500 });
      }
      const total = count ?? 0;
      const items = (data ?? []).map((row: {
        id: string;
        requested_username: string | null;
        failure_reason: string | null;
        success: boolean;
        requester_ip: string | null;
        created_at: string;
      }) => ({
        id: row.id,
        requestedUsername: row.requested_username ?? "",
        failureReason: row.failure_reason,
        success: row.success,
        requesterIp: row.requester_ip,
        createdAt: row.created_at,
      }));
      return NextResponse.json({ ok: true, items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
    }

    if (resource === "live-showdown-session-questions") {
      const scheduleId = String(searchParams.get("scheduleId") ?? "").trim();
      if (!scheduleId) {
        return NextResponse.json({ ok: false, error: "scheduleId is required." }, { status: 400 });
      }
      const items = await getAdminLiveShowdownSessionQuestions(scheduleId);
      return NextResponse.json({ ok: true, items });
    }

    if (resource === "live-showdown-categories") {
      const categories = await getLiveShowdownRoundCategories();
      return NextResponse.json({ ok: true, categories });
    }

    if (resource === "live-showdown-schedule-impact") {
      // Phase A3 warning, mirroring GET /api/owner/schedule/[id]/cancel-impact: a dry
      // run (no writes, no payouts). With only `id` it previews a delete; with the
      // PATCH fields (targetDate, startTime, …; recurringDays comma-separated) an edit.
      const id = String(searchParams.get("id") ?? "").trim();
      if (!id) return NextResponse.json({ ok: false, error: "id is required." }, { status: 400 });
      const targetDate = String(searchParams.get("targetDate") ?? "").trim();
      const edit = targetDate
        ? {
            targetDate,
            startTime: String(searchParams.get("startTime") ?? "").trim(),
            timezone: String(searchParams.get("timezone") ?? "").trim(),
            recurringType: String(searchParams.get("recurringType") ?? "none").trim(),
            recurringDays: String(searchParams.get("recurringDays") ?? "").split(",").filter(Boolean),
            numRounds: Number(searchParams.get("numRounds")),
            venueId: String(searchParams.get("venueId") ?? "").trim(),
          }
        : null;
      const preview = await previewLiveShowdownScheduleChange({ scheduleId: id, edit });
      return NextResponse.json({ ok: true, notice: describeScheduleChangePreview(preview) });
    }

    if (resource === "live-showdown-schedules") {
      const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
      const pageSize = Math.min(200, Math.max(1, parseInt(searchParams.get("pageSize") ?? "25", 10)));
      const allItems = await listAdminLiveShowdownSchedules(500);
      const total = allItems.length;
      const from = (page - 1) * pageSize;
      const items = allItems.slice(from, from + pageSize);
      return NextResponse.json({ ok: true, items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) });
    }

    return NextResponse.json(
      {
        ok: false,
        error:
          "Unknown resource. Use resource=trivia, resource=ads, resource=ads-geography, resource=ads-debug, resource=pickem-unsettled, resource=pickem-matchups, resource=predictions-pending, resource=challenge-campaigns, resource=reward-context, resource=venue-screen-sponsors, or resource=live-showdown-schedules.",
      },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to load admin resource." },
      { status: speedTriviaError(error).status }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminAuth(request);
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const resourceFromQuery = String(searchParams.get("resource") ?? "").trim();

    const body = (await request.json()) as
      | {
          resource: "trivia";
          question: string;
          options?: string[];
          acceptableAnswers?: string[];
          correctAnswer?: number;
          category?: string;
          difficulty?: string;
          questionPool?: "anytime_blitz" | "live_showdown";
          answerFormat?: "multiple_choice" | "write_in" | "numeric" | "true_false";
        }
      | {
          resource: "ads";
          slot: AdSlot;
          isPlaceholder?: boolean;
          pageKey?: AdPageKey;
          adType?: AdType;
          displayTrigger?: AdDisplayTrigger;
          placementKey?: string;
          roundNumber?: number;
          sequenceIndex?: number;
          venueIds?: string[];
          targetAllVenues?: boolean;
          cities?: string[];
          zipCodes?: string[];
          counties?: string[];
          states?: string[];
          regions?: string[];
          /** Backward-compat aliases while older clients migrate. */
          venueId?: string;
          targetCities?: string[];
          targetZipCodes?: string[];
          targetCounties?: string[];
          targetStates?: string[];
          targetRegions?: string[];
          advertiserName: string;
          frequencyInterval?: number;
          imageUrl: string;
          clickUrl: string;
          altText: string;
          width: number;
          height: number;
          dismissDelaySeconds?: number;
          popupCooldownSeconds?: number;
          active: boolean;
          startDate: string;
          endDate?: string;
        }
      | {
          resource: "venues";
          name: string;
          street?: string;
          address?: string;
          radius?: number;
          latitude?: number;
          longitude?: number;
          displayName?: string;
          logoText?: string;
          iconEmoji?: string;
          city?: string;
          state?: string;
          zipCode?: string;
          country?: string;
          county?: string;
          region?: string;
          placeId?: string;
          screenEnabled?: boolean;
          screenBrandImageUrl?: string;
          screenBrandPrimary?: string;
          screenBrandSecondary?: string;
          screenSponsorRotationEnabled?: boolean;
        }
      | {
          resource: "venue-screen-sponsors";
          venueId: string;
          title: string;
          imageUrl: string;
          linkUrl?: string;
          displayOrder?: number;
          isActive?: boolean;
          startsAt?: string;
          endsAt?: string;
        }
      | {
          resource: "ads-track";
          adId: string;
          eventType: "impression" | "click";
        }
      | {
          resource: "predictions-settle";
          predictionId: string;
          winningOutcomeId?: string;
          settleAsCanceled?: boolean;
        }
      | {
          resource: "predictions-auto-settle";
        }
      | {
          resource: "pickem-settle";
          gameId: string;
          winningTeamId: string;
        }
      | {
          resource: "challenge-campaigns";
          name: string;
          imageUrl?: string;
          imageScale?: number;
          imageFocusX?: number;
          imageFocusY?: number;
          imageFit?: ChallengeImageFitMode;
          rules: string;
          venueIds?: string[];
          scheduleType?: ChallengeScheduleType;
          activeDays?: string[];
          startDate?: string;
          startTime?: string;
          endDay?: string;
          endTime?: string;
          endDate?: string;
          gameTypes?: string[];
          challengeMode?: ChallengeMode;
          leaderboardDisplayLimit?: number;
          leaderboardTiebreaker?: ChallengeLeaderboardTiebreaker;
          pointMultiplier?: number;
          pointsRequiredToWin?: number;
          recurringType?: CampaignRecurringType;
          prizeType?: PrizeType | null;
          prizeGiftCertificateAmount?: number | null;
          isActive?: boolean;
        }
      | {
          resource: "rewards";
          venueId: string;
          definitionId: string;
          cadence?: CampaignRecurringType;
          winCondition?: ChallengeWinCondition;
          threshold?: number;
          winnerQuota?: number;
          // Game-winner rewards: the picked games. Present = cadence/quota are
          // derived from the selection by createReward, not from the fields above.
          gameWinnerSlots?: ChallengeGameWinnerSlot[] | null;
          // NFL rewards: "every week" vs "the rest of the season". Present =
          // cadence/quota/date bounds are derived from it; only the kind is
          // honored, the season and starting week come from the server.
          nflWeekScope?: NFLRewardWeekScope | null;
          prize?: RewardPrizeInput;
          // Weekly places ("ranked_places"): one prize per place, 1st first (1-3).
          placePrizes?: RewardPrizeInput[] | null;
          // Optional "at least N players took part" (2-100), game-winner / weekly places only.
          minPlayers?: number | null;
          // Super Bowl Squares prizes: the moments that pay (q1 / half / q3 / final).
          squaresMoments?: unknown;
          /** March Madness prizes: the brackets that pay (men_main / women_main / men_second / women_second). */
          bracketKeys?: unknown;
          // Pick 'Em Prizes: which games, when, and the numbers for how it's won (lib/pickemPrizes.ts).
          pickemScope?: unknown;
          pickemWindow?: unknown;
          pickemPickLimit?: number | null;
          pickemTiers?: Array<{ correct: number; quantity: number; prize: RewardPrizeInput }> | null;
          pickemMinPicks?: number | null;
        }
      | {
          resource: "apply-placeholder-inline";
          templateAdId?: string;
          template?: {
            advertiserName?: string;
            imageUrl?: string;
            clickUrl?: string;
            width?: number;
            height?: number;
            altText?: string;
            adType?: AdType;
            displayTrigger?: AdDisplayTrigger;
            priority?: number;
            placementKey?: string;
            startDate?: string;
            endDate?: string | null;
            frequencyInterval?: number;
            dismissDelaySeconds?: number;
            popupCooldownSeconds?: number;
            sequenceIndex?: number;
          };
        }
      | {
          resource: "live-showdown-schedules";
          title: string;
          targetDate: string;
          startTime: string;
          timezone: string;
          recurringType?: CampaignRecurringType;
          recurringDays?: string[];
          numRounds: number;
          venueId: string;
          intermissionAdDelaySeconds?: number;
          lobbyAdEnabled?: boolean;
        }
      | {
          resource: "live-showdown-force-next-phase";
          scheduleId: string;
        }
      | {
          resource: "live-showdown-reset-answers";
          scheduleId: string;
        }
      | {
          resource: "accounts";
          action: "set-god-mode";
          accountId: string;
          godMode: boolean;
        }
      | {
          resource: "accounts";
          action: "delete";
          accountId: string;
        }
      | {
          resource: "venue-visibility";
          action: "restore";
          id: string;
        }
      | {
          resource: "pos-stuck-claims";
          action: "retry";
          redemptionId: string;
        }
      | {
          resource: "partner-messages";
          action: "pause" | "unpause";
          venueId: string;
        };

    if (body.resource === "partner-messages") {
      if (!isPartnerMessagesEnabled()) return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });
      const pauseBody = body as { resource: "partner-messages"; action: string; venueId?: string };
      const venueId = String(pauseBody.venueId ?? "").trim();
      if (pauseBody.action !== "pause" && pauseBody.action !== "unpause") {
        return NextResponse.json({ ok: false, error: "Unknown partner-messages action." }, { status: 400 });
      }
      if (!venueId) {
        return NextResponse.json({ ok: false, error: "venueId is required." }, { status: 400 });
      }
      try {
        await setVenueMessagesPaused(venueId, pauseBody.action === "pause");
      } catch (error) {
        // A missing un-pause RPC lands here too: fail closed, never a plain delete (Phase 10.1).
        if (!(error instanceof VenueMessagesUnavailableError)) throw error;
        return NextResponse.json({ ok: false, error: error.message }, { status: 503 });
      }
      return NextResponse.json({ ok: true });
    }

    if (body.resource === "pos-stuck-claims") {
      const retryBody = body as { resource: "pos-stuck-claims"; action: string; redemptionId?: string };
      const redemptionId = String(retryBody.redemptionId ?? "").trim();
      if (retryBody.action !== "retry") {
        return NextResponse.json({ ok: false, error: "Unknown pos-stuck-claims action." }, { status: 400 });
      }
      if (!redemptionId) {
        return NextResponse.json({ ok: false, error: "redemptionId is required." }, { status: 400 });
      }
      const result = await retrySquareFunding(redemptionId);
      if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
      return NextResponse.json({ ok: true });
    }

    if (body.resource === "venue-visibility") {
      const visibilityBody = body as { resource: "venue-visibility"; action: string; id?: string };
      const venueId = String(visibilityBody.id ?? "").trim();
      if (visibilityBody.action !== "restore") {
        return NextResponse.json({ ok: false, error: "Unknown venue-visibility action." }, { status: 400 });
      }
      if (!venueId) {
        return NextResponse.json({ ok: false, error: "id is required." }, { status: 400 });
      }
      const result = await restoreLapsedVenue(venueId);
      if (!result.restored) {
        return NextResponse.json(
          { ok: false, error: "That venue is not a lapsed (re-hidden) venue — nothing to restore.", ...result },
          { status: 409 }
        );
      }
      return NextResponse.json({ ok: true, ...result });
    }

    if (body.resource === "accounts") {
      const accountsBody = body as { resource: "accounts"; action: string; accountId?: string; godMode?: boolean };
      const accountId = String(accountsBody.accountId ?? "").trim();
      if (accountsBody.action === "set-god-mode") {
        const godMode = Boolean(accountsBody.godMode);
        if (!accountId) {
          return NextResponse.json({ ok: false, error: "accountId is required." }, { status: 400 });
        }
        await setAccountGodMode(accountId, godMode);
        return NextResponse.json({ ok: true });
      }
      if (accountsBody.action === "delete") {
        if (!accountId) {
          return NextResponse.json({ ok: false, error: "accountId is required." }, { status: 400 });
        }
        await deleteAdminAccount(accountId);
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json({ ok: false, error: "Unknown accounts action." }, { status: 400 });
    }

    if (resourceFromQuery === "apply-placeholder-inline" || body.resource === "apply-placeholder-inline") {
      const templateAdId = String((body as { templateAdId?: string }).templateAdId ?? "").trim() || undefined;
      const rawTemplate = (body as { template?: Record<string, unknown> }).template;
      const toNumberIfFinite = (value: unknown): number | undefined => {
        const numeric = Number(value);
        return Number.isFinite(numeric) ? numeric : undefined;
      };

      let template: PlaceholderAdTemplateInput | undefined = rawTemplate
        ? {
            advertiserName: typeof rawTemplate.advertiserName === "string" ? rawTemplate.advertiserName : undefined,
            imageUrl: typeof rawTemplate.imageUrl === "string" ? rawTemplate.imageUrl : undefined,
            clickUrl: typeof rawTemplate.clickUrl === "string" ? rawTemplate.clickUrl : undefined,
            width: toNumberIfFinite(rawTemplate.width),
            height: toNumberIfFinite(rawTemplate.height),
            altText: typeof rawTemplate.altText === "string" ? rawTemplate.altText : undefined,
            adType:
              rawTemplate.adType === "popup" || rawTemplate.adType === "banner" || rawTemplate.adType === "inline"
                ? (rawTemplate.adType as AdType)
                : undefined,
            displayTrigger:
              rawTemplate.displayTrigger === "on-load" ||
              rawTemplate.displayTrigger === "on-scroll" ||
              rawTemplate.displayTrigger === "round-end"
                ? (rawTemplate.displayTrigger as AdDisplayTrigger)
                : undefined,
            priority: toNumberIfFinite(rawTemplate.priority),
            placementKey: typeof rawTemplate.placementKey === "string" ? rawTemplate.placementKey : undefined,
            startDate: typeof rawTemplate.startDate === "string" ? rawTemplate.startDate : undefined,
            endDate:
              rawTemplate.endDate === null || typeof rawTemplate.endDate === "string"
                ? (rawTemplate.endDate as string | null)
                : undefined,
            frequencyInterval: toNumberIfFinite(rawTemplate.frequencyInterval),
            dismissDelaySeconds: toNumberIfFinite(rawTemplate.dismissDelaySeconds),
            popupCooldownSeconds: toNumberIfFinite(rawTemplate.popupCooldownSeconds),
            sequenceIndex: toNumberIfFinite(rawTemplate.sequenceIndex),
          }
        : undefined;

      if (templateAdId && !template) {
        const source = await getAdminAdvertisementById(templateAdId);
        if (!source) {
          return NextResponse.json({ ok: false, error: "Template ad not found." }, { status: 404 });
        }
        template = {
          advertiserName: source.advertiserName,
          imageUrl: source.imageUrl,
          clickUrl: source.clickUrl,
          width: source.width,
          height: source.height,
          altText: source.altText,
          adType: source.adType,
          displayTrigger: source.displayTrigger,
          priority: source.priority,
          placementKey: source.placementKey,
          startDate: source.startDate,
          endDate: source.endDate ?? null,
          frequencyInterval: source.frequencyInterval,
          dismissDelaySeconds: source.dismissDelaySeconds,
          popupCooldownSeconds: source.popupCooldownSeconds,
          sequenceIndex: source.sequenceIndex,
        };
      }

      const result = await applyPlaceholderAdToAllInlineSlots({
        templateAdId,
        template,
        adminUserId: auth.authUserId,
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (body.resource === "trivia") {
      try {
        const item = await createAdminTriviaQuestion({
          question: body.question,
          options: body.options,
          acceptableAnswers: body.acceptableAnswers,
          correctAnswer: body.correctAnswer,
          category: body.category,
          difficulty: body.difficulty,
          questionPool: body.questionPool,
          answerFormat: body.answerFormat,
        });
        return NextResponse.json({ ok: true, item });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to create trivia question.";
        console.error("[admin][trivia-bank]", {
          action: "create",
          questionType: body.questionPool === "live_showdown" ? "live" : "speed",
          questionId: null,
          category: body.category ?? null,
          error: message,
        });
        return NextResponse.json({ ok: false, error: message }, { status: 400 });
      }
    }

    if (body.resource === "ads") {
      // Bingo inline ad slot retired 2026-09-07 — see docs/prop-bingo-page-simplification-plan.md Phase 1.
      // Creation is refused outright: there is no legitimate reason to mint a new row in a slot
      // that no longer renders, active or not.
      if (isRetiredBingoInlinePlacement({ pageKey: body.pageKey, adType: body.adType, slot: body.slot })) {
        return NextResponse.json(
          { ok: false, error: RETIRED_BINGO_INLINE_AD_MESSAGE },
          { status: 400 }
        );
      }
      try {
        const item = await createAdminAdvertisement({
          slot: body.slot,
          isPlaceholder: body.isPlaceholder,
          pageKey: body.pageKey,
          adType: body.adType,
          displayTrigger: body.displayTrigger,
          placementKey: body.placementKey,
          roundNumber: body.roundNumber,
          sequenceIndex: body.sequenceIndex,
          venueId: body.venueId,
          venueIds: body.venueIds,
          targetAllVenues: body.targetAllVenues,
          cities: body.cities,
          zipCodes: body.zipCodes,
          counties: body.counties,
          states: body.states,
          regions: body.regions,
          targetCities: body.targetCities,
          targetZipCodes: body.targetZipCodes,
          targetCounties: body.targetCounties,
          targetStates: body.targetStates,
          targetRegions: body.targetRegions,
          advertiserName: body.advertiserName,
          frequencyInterval: body.frequencyInterval,
          imageUrl: body.imageUrl,
          clickUrl: body.clickUrl,
          altText: body.altText,
          width: body.width,
          height: body.height,
          dismissDelaySeconds: body.dismissDelaySeconds,
          popupCooldownSeconds: body.popupCooldownSeconds,
          active: body.active,
          startDate: body.startDate,
          endDate: body.endDate,
        });
        return NextResponse.json({ ok: true, item });
      } catch (error) {
        return NextResponse.json(
          { ok: false, error: error instanceof Error ? error.message : "Failed to create advertisement." },
          { status: 400 }
        );
      }
    }

    if (body.resource === "venues") {
      const item = await createAdminVenue({
        name: body.name,
        street: body.street,
        address: body.address,
        radius: body.radius,
        latitude: body.latitude,
        longitude: body.longitude,
        displayName: body.displayName,
        logoText: body.logoText,
        iconEmoji: body.iconEmoji,
        city: body.city,
        state: body.state,
        zipCode: body.zipCode,
        country: body.country,
        county: body.county,
        region: body.region,
        placeId: body.placeId,
        screenEnabled: body.screenEnabled,
        screenBrandImageUrl: body.screenBrandImageUrl,
        screenBrandPrimary: body.screenBrandPrimary,
        screenBrandSecondary: body.screenBrandSecondary,
        screenSponsorRotationEnabled: body.screenSponsorRotationEnabled,
      });
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "venue-screen-sponsors") {
      const item = await createAdminVenueScreenSponsor({
        venueId: body.venueId,
        title: body.title,
        imageUrl: body.imageUrl,
        linkUrl: body.linkUrl,
        displayOrder: body.displayOrder,
        isActive: body.isActive,
        startsAt: body.startsAt,
        endsAt: body.endsAt,
      });
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "ads-track") {
      const adId = body.adId?.trim();
      if (!adId) {
        return NextResponse.json({ ok: false, error: "adId is required." }, { status: 400 });
      }

      if (body.eventType === "impression") {
        await recordAdImpression(adId);
      } else {
        await recordAdClick(adId);
      }

      return NextResponse.json({ ok: true });
    }

    if (body.resource === "predictions-settle") {
      const result = await resolvePendingPredictionMarket({
        predictionId: body.predictionId,
        winningOutcomeId: body.winningOutcomeId,
        settleAsCanceled: body.settleAsCanceled,
      });
      return NextResponse.json({ ok: true, result });
    }

    if (body.resource === "predictions-auto-settle") {
      const result = await autoSettleResolvedPredictionMarkets();
      return NextResponse.json({ ok: true, result });
    }

    if (body.resource === "pickem-settle") {
      const result = await settleAdminPickEmGame({
        gameId: body.gameId,
        winningTeamId: body.winningTeamId,
      });
      return NextResponse.json({ ok: true, result });
    }

    if (body.resource === "challenge-campaigns") {
      const item = await createChallengeCampaign({
        name: body.name,
        imageUrl: body.imageUrl,
        imageScale: body.imageScale,
        imageFocusX: body.imageFocusX,
        imageFocusY: body.imageFocusY,
        imageFit: body.imageFit,
        rules: body.rules,
        venueIds: body.venueIds,
        scheduleType: body.scheduleType,
        activeDays: body.activeDays,
        startDate: body.startDate,
        startTime: body.startTime,
        endDay: body.endDay,
        endTime: body.endTime,
        endDate: body.endDate,
        gameTypes: body.gameTypes,
        challengeMode: body.challengeMode,
        leaderboardDisplayLimit: body.leaderboardDisplayLimit,
        leaderboardTiebreaker: body.leaderboardTiebreaker,
        pointMultiplier: body.pointMultiplier,
        pointsRequiredToWin: body.pointsRequiredToWin,
        recurringType: body.recurringType,
        prizeType: body.prizeType,
        prizeGiftCertificateAmount: body.prizeGiftCertificateAmount,
        isActive: body.isActive,
      });
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "rewards") {
      try {
        const item = await createReward({
          venueId: body.venueId,
          definitionId: body.definitionId,
          cadence: body.cadence ?? "none",
          winCondition: body.winCondition ?? "points_threshold",
          threshold: Number(body.threshold),
          winnerQuota: Number(body.winnerQuota),
          gameWinnerSlots: Array.isArray(body.gameWinnerSlots) ? body.gameWinnerSlots : undefined,
          nflWeekScope: body.nflWeekScope ?? null,
          prize: body.prize as RewardPrizeInput,
          placePrizes: Array.isArray(body.placePrizes) ? body.placePrizes : null,
          minPlayers: body.minPlayers ?? null,
          squaresMoments: Array.isArray(body.squaresMoments) ? body.squaresMoments : null,
          bracketKeys: Array.isArray(body.bracketKeys) ? body.bracketKeys : null,
          pickemScope: body.pickemScope ?? null,
          pickemWindow: body.pickemWindow ?? null,
          pickemPickLimit: body.pickemPickLimit ?? null,
          pickemTiers: Array.isArray(body.pickemTiers) ? body.pickemTiers : null,
          pickemMinPicks: body.pickemMinPicks ?? null,
          createdByOwnerId: null,
        });
        return NextResponse.json({ ok: true, item });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to create prize.";
        // A terms violation is always bad input, never a server fault.
        if (error instanceof RewardTermsError) {
          return NextResponse.json({ ok: false, error: message }, { status: 400 });
        }
        // A clash with one of the venue's other prizes (Pick 'Em overlap rule): the message names it.
        if (error instanceof RewardConflictError) {
          return NextResponse.json({ ok: false, error: message }, { status: 409 });
        }
        // The NFL season not being loaded (or Squares numbers already drawn) is a state conflict.
        if (message === REWARD_NFL_SEASON_UNAVAILABLE_MESSAGE ||
      message === REWARD_SQUARES_UNAVAILABLE_MESSAGE ||
      message === REWARD_BRACKET_UNAVAILABLE_MESSAGE ||
      message === REWARD_CATCHPHRASE_UNAVAILABLE_MESSAGE ||
      message === REWARD_NIGHT_UNAVAILABLE_MESSAGE ||
      message === REWARD_BRACKET_LOCKED_MESSAGE) {
          return NextResponse.json({ ok: false, error: message }, { status: 409 });
        }
        const status =
          message === REWARD_UNKNOWN_DEFINITION_MESSAGE ||
          message === REWARD_UNSUPPORTED_CADENCE_MESSAGE ||
          message === REWARD_INVALID_THRESHOLD_MESSAGE ||
          message === REWARD_INVALID_QUANTITY_MESSAGE ||
          message === REWARD_INVALID_PRIZE_MESSAGE ||
          message === REWARD_REQUIRES_SCHEDULED_GAME_MESSAGE ||
          message === REWARD_GAME_WINNER_UNSUPPORTED_MESSAGE
            ? 400
            : 500;
        return NextResponse.json({ ok: false, error: message }, { status });
      }
    }

    if (body.resource === "live-showdown-schedules") {
      const item = await createAdminLiveShowdownSchedule({
        title: body.title,
        targetDate: body.targetDate,
        startTime: body.startTime,
        timezone: body.timezone,
        recurringType: body.recurringType,
        recurringDays: body.recurringDays,
        numRounds: body.numRounds,
        venueId: body.venueId,
        intermissionAdDelaySeconds: body.intermissionAdDelaySeconds,
        lobbyAdEnabled: body.lobbyAdEnabled,
      });
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "live-showdown-force-next-phase") {
      const allowDevControls =
        process.env.NODE_ENV !== "production" || String(process.env.ENABLE_LIVE_SHOWDOWN_DEV_CONTROLS ?? "").trim() === "true";
      if (!allowDevControls) {
        return NextResponse.json({ ok: false, error: "Live Trivia developer controls are disabled in production." }, { status: 403 });
      }
      const result = await forceAdvanceLiveShowdownToNextQuestion(body.scheduleId);
      return NextResponse.json({ ok: true, result });
    }

    if (body.resource === "live-showdown-reset-answers") {
      const allowDevControls =
        process.env.NODE_ENV !== "production" || String(process.env.ENABLE_LIVE_SHOWDOWN_DEV_CONTROLS ?? "").trim() === "true";
      if (!allowDevControls) {
        return NextResponse.json({ ok: false, error: "Live Trivia developer controls are disabled in production." }, { status: 403 });
      }
      const result = await resetLiveShowdownAnswersForSchedule(body.scheduleId);
      return NextResponse.json({ ok: true, result });
    }

    return NextResponse.json(
      {
        ok: false,
        error:
          "Unknown resource. Use trivia, ads, venues, ads-track, predictions-settle, predictions-auto-settle, pickem-settle, challenge-campaigns, rewards, or live-showdown-schedules.",
      },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to create admin resource." },
      { status: speedTriviaError(error).status }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminAuth(request);
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const resource = searchParams.get("resource");
    const id = searchParams.get("id");

    if (resource === "apply-placeholder-inline") {
      return NextResponse.json(
        { ok: false, error: "Method not allowed. Use POST for apply-placeholder-inline." },
        { status: 405 }
      );
    }

    if (!id) {
      return NextResponse.json({ ok: false, error: "id is required." }, { status: 400 });
    }

    if (resource === "trivia") {
      const questionType = searchParams.get("questionType");
      try {
        if (questionType === "live") {
          await deleteAdminLiveTriviaQuestionInFile(id);
          return NextResponse.json({ ok: true });
        }
        if (questionType === "speed") {
          await deleteAdminSpeedTriviaQuestionInFile(id);
          return NextResponse.json({ ok: true });
        }
        await deleteAdminTriviaQuestion(id);
        return NextResponse.json({ ok: true });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to delete trivia question.";
        console.error("[admin][trivia-bank]", {
          action: "delete",
          questionType: questionType === "live" ? "live" : questionType === "speed" ? "speed" : "generic",
          questionId: id,
          category: null,
          error: message,
        });
        return NextResponse.json({ ok: false, error: message }, { status: 400 });
      }
    }

    if (resource === "ads") {
      await deleteAdminAdvertisement(id);
      return NextResponse.json({ ok: true });
    }

    if (resource === "venues") {
      const result = await deleteAdminVenue(id);
      return NextResponse.json({ ok: true, ...result });
    }

    if (resource === "orphaned-venue-owner-link") {
      const result = await repairOrphanedVenueOwnerLink(id);
      if (result.blocked) {
        return NextResponse.json(
          { ok: false, error: "Venue still exists — this link is not orphaned.", ...result },
          { status: 409 }
        );
      }
      return NextResponse.json({ ok: true, ...result });
    }

    if (resource === "orphaned-owner-accounts") {
      const result = await deleteOrphanedOwnerAccount(id);
      if (result.blocked) {
        return NextResponse.json(
          { ok: false, error: "This owner still has a linked venue — not orphaned.", ...result },
          { status: 409 }
        );
      }
      return NextResponse.json({ ok: true, ...result });
    }

    if (resource === "venue-screen-sponsors") {
      await deleteAdminVenueScreenSponsor(id);
      return NextResponse.json({ ok: true });
    }

    if (resource === "challenge-campaigns") {
      // `?mode=delete` really deletes: unredeemed coupons are voided,
      // already-redeemed ones survive as detached history. Anything else archives
      // (is_active = false) and keeps every awarded coupon working — the default
      // is the recoverable one on purpose.
      const mode = searchParams.get("mode") === "delete" ? "delete" : "archive";
      const result = await deleteChallengeCampaign(id, { mode });
      return NextResponse.json({ ok: true, ...result });
    }

    if (resource === "live-showdown-schedules") {
      const result = await deleteAdminLiveShowdownSchedule(id);
      // Same reward-cascade notice the Partner Dashboard shows — an admin
      // deleting a venue's game retires the same rewards.
      return NextResponse.json({
        ok: true,
        result,
        rewardNotice: describeCascadeReport(result.rewardCascade),
      });
    }

    return NextResponse.json(
      {
        ok: false,
        error: "Unknown resource. Use resource=trivia, resource=ads, resource=venues, resource=orphaned-venue-owner-link, resource=orphaned-owner-accounts, resource=venue-screen-sponsors, resource=challenge-campaigns, or resource=live-showdown-schedules.",
      },
      { status: 400 }
    );
  } catch (error) {
    // A schedule change refused before any write (Phase R1): a prize couldn't be paid first.
    if (isScheduleChangeSettlementError(error)) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 409 });
    }
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to delete admin resource." },
      { status: speedTriviaError(error).status }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminAuth(request);
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    if (searchParams.get("resource") === "apply-placeholder-inline") {
      return NextResponse.json(
        { ok: false, error: "Method not allowed. Use POST for apply-placeholder-inline." },
        { status: 405 }
      );
    }

    const body = (await request.json()) as
      | {
          resource: "trivia";
          questionType?: "live" | "speed";
          id: string;
          question: string;
          options?: string[];
          acceptableAnswers?: string[];
          correctAnswer?: number;
          category?: string;
          difficulty?: string;
          questionPool?: "anytime_blitz" | "live_showdown";
          answerFormat?: "multiple_choice" | "write_in" | "numeric" | "true_false";
        }
      | {
          resource: "ads";
          id: string;
          slot: AdSlot;
          isPlaceholder?: boolean;
          pageKey?: AdPageKey;
          adType?: AdType;
          displayTrigger?: AdDisplayTrigger;
          placementKey?: string;
          roundNumber?: number;
          sequenceIndex?: number;
          venueIds?: string[];
          targetAllVenues?: boolean;
          cities?: string[];
          zipCodes?: string[];
          counties?: string[];
          states?: string[];
          regions?: string[];
          /** Backward-compat aliases while older clients migrate. */
          venueId?: string;
          targetCities?: string[];
          targetZipCodes?: string[];
          targetCounties?: string[];
          targetStates?: string[];
          targetRegions?: string[];
          advertiserName: string;
          frequencyInterval?: number;
          imageUrl: string;
          clickUrl: string;
          altText: string;
          width: number;
          height: number;
          dismissDelaySeconds?: number;
          popupCooldownSeconds?: number;
          active: boolean;
          startDate: string;
          endDate?: string;
        }
        | {
          resource: "venues";
          id: string;
          name: string;
          displayName?: string;
          logoText?: string;
          iconEmoji?: string;
          street?: string;
          address?: string;
          radius: number;
          latitude?: number;
          longitude?: number;
          city?: string;
          state?: string;
          zipCode?: string;
          country?: string;
          county?: string;
          region?: string;
          placeId?: string;
          screenEnabled?: boolean;
          screenBrandImageUrl?: string;
          screenBrandPrimary?: string;
          screenBrandSecondary?: string;
          screenSponsorRotationEnabled?: boolean;
        }
      | {
          resource: "venue-screen-sponsors";
          id: string;
          venueId: string;
          title: string;
          imageUrl: string;
          linkUrl?: string;
          displayOrder?: number;
          isActive?: boolean;
          startsAt?: string;
          endsAt?: string;
        }
      | {
          resource: "challenge-campaigns";
          id: string;
          name?: string;
          imageUrl?: string;
          imageScale?: number;
          imageFocusX?: number;
          imageFocusY?: number;
          imageFit?: ChallengeImageFitMode;
          rules?: string;
          venueIds?: string[];
          scheduleType?: ChallengeScheduleType;
          activeDays?: string[];
          startDate?: string;
          startTime?: string;
          endDay?: string;
          endTime?: string;
          endDate?: string;
          gameTypes?: string[];
          challengeMode?: ChallengeMode;
          leaderboardDisplayLimit?: number;
          leaderboardTiebreaker?: ChallengeLeaderboardTiebreaker;
          pointMultiplier?: number;
          pointsRequiredToWin?: number;
          recurringType?: CampaignRecurringType;
          displayOrder?: number | null;
          winnerUserId?: string | null;
          prizeType?: PrizeType | null;
          prizeGiftCertificateAmount?: number | null;
          isActive?: boolean;
        }
      | {
          resource: "ads-placement";
          updates: Array<{ id: string; slotKey: string; priority: number }>;
        }
      | {
          resource: "ads-bulk";
          action: "delete" | "enable" | "disable";
          ids: string[];
        }
      | {
          resource: "trivia-bulk";
          ids: string[];
          questionPool?: "anytime_blitz" | "live_showdown";
          answerFormat?: "multiple_choice" | "write_in" | "numeric" | "true_false";
        }
      | {
          resource: "live-showdown-session-questions";
          scheduleId: string;
          questions: Array<{ id: string; roundNumber: number; questionIndex: number; questionId: string }>;
        }
      | {
          resource: "live-showdown-replace-round";
          scheduleId: string;
          roundNumber: number;
          category: string;
        }
      | {
          resource: "live-showdown-replace-question";
          scheduleId: string;
          roundNumber: number;
          questionIndex: number;
          excludeSlug: string;
          category: string;
        }
      | {
          resource: "live-showdown-swap-question";
          scheduleId: string;
          roundNumber: number;
          questionIndex: number;
          excludeSlug: string;
          category: string;
        }
      | {
          resource: "live-showdown-schedules";
          id: string;
          title: string;
          targetDate: string;
          startTime: string;
          timezone: string;
          recurringType?: CampaignRecurringType;
          recurringDays?: string[];
          numRounds: number;
          venueId: string;
          intermissionAdDelaySeconds?: number;
          lobbyAdEnabled?: boolean;
        };

    if (body.resource === "trivia") {
      try {
        if (body.questionType === "live") {
          const answer = body.options?.[body.correctAnswer ?? 0] ?? body.options?.[0] ?? "";
          const item = await updateAdminLiveTriviaQuestionInFile({
            slug: body.id,
            question: body.question,
            answer,
            acceptableAnswers: body.acceptableAnswers ?? body.options?.filter((_, index) => index !== (body.correctAnswer ?? 0)),
            category: body.category,
            difficulty: body.difficulty,
          });
          return NextResponse.json({ ok: true, item });
        }
        if (body.questionType === "speed") {
          const item = await updateAdminSpeedTriviaQuestionInFile({
            slug: body.id,
            question: body.question,
            options: body.options ?? [],
            correctAnswer: body.correctAnswer ?? 0,
            category: body.category,
            difficulty: body.difficulty,
          });
          return NextResponse.json({ ok: true, item });
        }
        const item = await updateAdminTriviaQuestion({
          id: body.id,
          question: body.question,
          options: body.options,
          acceptableAnswers: body.acceptableAnswers,
          correctAnswer: body.correctAnswer,
          category: body.category,
          difficulty: body.difficulty,
          questionPool: body.questionPool,
          answerFormat: body.answerFormat,
        });
        return NextResponse.json({ ok: true, item });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to update trivia question.";
        console.error("[admin][trivia-bank]", {
          action: "update",
          questionType: body.questionType ?? "generic",
          questionId: body.id ?? null,
          category: body.category ?? null,
          error: message,
        });
        return NextResponse.json({ ok: false, error: message }, { status: 400 });
      }
    }

    if (body.resource === "ads") {
      // Bingo inline ad slot retired 2026-09-07 — see docs/prop-bingo-page-simplification-plan.md Phase 1.
      // Guard the resulting state, not the request: a save that would leave the row an ACTIVE
      // Bingo inline ad is refused, while winding one down (active: false) or moving it off the
      // retired page/slot/type combination stays allowed. The migration deactivated these rows
      // rather than deleting them, so the admin must still be able to manage them.
      if (
        body.active &&
        isRetiredBingoInlinePlacement({ pageKey: body.pageKey, adType: body.adType, slot: body.slot })
      ) {
        return NextResponse.json(
          {
            ok: false,
            error: `${RETIRED_BINGO_INLINE_AD_MESSAGE} Save it as inactive, or move it to another page, ad type, or slot.`,
          },
          { status: 400 }
        );
      }
      try {
        const item = await updateAdminAdvertisement({
          id: body.id,
          slot: body.slot,
          isPlaceholder: body.isPlaceholder,
          pageKey: body.pageKey,
          adType: body.adType,
          displayTrigger: body.displayTrigger,
          placementKey: body.placementKey,
          roundNumber: body.roundNumber,
          sequenceIndex: body.sequenceIndex,
          venueId: body.venueId,
          venueIds: body.venueIds,
          targetAllVenues: body.targetAllVenues,
          cities: body.cities,
          zipCodes: body.zipCodes,
          counties: body.counties,
          states: body.states,
          regions: body.regions,
          targetCities: body.targetCities,
          targetZipCodes: body.targetZipCodes,
          targetCounties: body.targetCounties,
          targetStates: body.targetStates,
          targetRegions: body.targetRegions,
          advertiserName: body.advertiserName,
          frequencyInterval: body.frequencyInterval,
          imageUrl: body.imageUrl,
          clickUrl: body.clickUrl,
          altText: body.altText,
          width: body.width,
          height: body.height,
          dismissDelaySeconds: body.dismissDelaySeconds,
          popupCooldownSeconds: body.popupCooldownSeconds,
          active: body.active,
          startDate: body.startDate,
          endDate: body.endDate,
        });
        return NextResponse.json({ ok: true, item });
      } catch (error) {
        return NextResponse.json(
          { ok: false, error: error instanceof Error ? error.message : "Failed to update advertisement." },
          { status: 400 }
        );
      }
    }

    if (body.resource === "venues") {
      const item = await updateAdminVenue({
        id: body.id,
        name: body.name,
        displayName: body.displayName,
        logoText: body.logoText,
        iconEmoji: body.iconEmoji,
        street: body.street,
        address: body.address,
        radius: body.radius,
        latitude: body.latitude,
        longitude: body.longitude,
        city: body.city,
        state: body.state,
        zipCode: body.zipCode,
        country: body.country,
        county: body.county,
        region: body.region,
        placeId: body.placeId,
        screenEnabled: body.screenEnabled,
        screenBrandImageUrl: body.screenBrandImageUrl,
        screenBrandPrimary: body.screenBrandPrimary,
        screenBrandSecondary: body.screenBrandSecondary,
        screenSponsorRotationEnabled: body.screenSponsorRotationEnabled,
      });
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "venue-screen-sponsors") {
      const item = await updateAdminVenueScreenSponsor({
        id: body.id,
        venueId: body.venueId,
        title: body.title,
        imageUrl: body.imageUrl,
        linkUrl: body.linkUrl,
        displayOrder: body.displayOrder,
        isActive: body.isActive,
        startsAt: body.startsAt,
        endsAt: body.endsAt,
      });
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "challenge-campaigns") {
      // A Pick 'Em Prize's terms change only through createReward (save lease + overlap rule D6), so
      // this legacy PATCH may only rename, re-image, reorder or turn one off (plan Phase 7.6.1). A
      // body that is allowed for any prize needs no read; otherwise one read says what this row is.
      if (pickemPrizeAdminPatchRefusal(body) !== null) {
        const definitionId = await getChallengeCampaignDefinitionId(body.id);
        if (definitionId === PICKEM_PRIZE_DEFINITION_ID) {
          return NextResponse.json({ ok: false, error: REWARD_PICKEM_ADMIN_EDIT_MESSAGE }, { status: 409 });
        }
      }
      const item = await updateChallengeCampaign({
        id: body.id,
        name: body.name,
        imageUrl: body.imageUrl,
        imageScale: body.imageScale,
        imageFocusX: body.imageFocusX,
        imageFocusY: body.imageFocusY,
        imageFit: body.imageFit,
        rules: body.rules,
        venueIds: body.venueIds,
        scheduleType: body.scheduleType,
        activeDays: body.activeDays,
        startDate: body.startDate,
        startTime: body.startTime,
        endDay: body.endDay,
        endTime: body.endTime,
        endDate: body.endDate,
        gameTypes: body.gameTypes,
        challengeMode: body.challengeMode,
        leaderboardDisplayLimit: body.leaderboardDisplayLimit,
        leaderboardTiebreaker: body.leaderboardTiebreaker,
        pointMultiplier: body.pointMultiplier,
        pointsRequiredToWin: body.pointsRequiredToWin,
        recurringType: body.recurringType,
        displayOrder: body.displayOrder,
        winnerUserId: body.winnerUserId,
        prizeType: body.prizeType,
        prizeGiftCertificateAmount: body.prizeGiftCertificateAmount,
        isActive: body.isActive,
      });
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "ads-placement") {
      const updates = (body.updates ?? []) as Array<{ id: string; slotKey: string; priority: number }>;
      if (!Array.isArray(updates) || updates.some((u) => !u.id || typeof u.slotKey !== "string" || !Number.isFinite(u.priority))) {
        return NextResponse.json({ ok: false, error: "Invalid updates array." }, { status: 400 });
      }
      await updateAdPlacements(updates);
      return NextResponse.json({ ok: true });
    }

    if (body.resource === "trivia-bulk") {
      await bulkUpdateAdminTriviaQuestions({
        ids: Array.isArray(body.ids) ? body.ids : [],
        questionPool: body.questionPool,
        answerFormat: body.answerFormat,
      });
      return NextResponse.json({ ok: true });
    }

    if (body.resource === "ads-bulk") {
      if (!Array.isArray(body.ids) || body.ids.length === 0) {
        return NextResponse.json({ ok: false, error: "ids is required." }, { status: 400 });
      }
      if (body.action === "delete") {
        const deleted = await bulkDeleteAdminAdvertisements(body.ids);
        return NextResponse.json({ ok: true, deleted });
      }
      if (body.action === "disable") {
        const updated = await bulkSetAdminAdvertisementsActive(body.ids, false);
        return NextResponse.json({ ok: true, updated });
      }
      if (body.action === "enable") {
        // Same rule as the single-ad PATCH above: enabling is the one bulk action that can
        // resurrect the retired Bingo inline slot, so those ids are skipped and reported back.
        // Disable and delete stay unguarded — winding down is always allowed.
        const rows = await listAdminAdvertisementsByIds(body.ids);
        const retiredIds = rows
          .filter((row) =>
            isRetiredBingoInlinePlacement({
              pageKey: row.pageKey,
              adType: row.adType,
              slot: row.slot,
              slotKey: row.slotKey,
            })
          )
          .map((row) => row.id);
        const enableIds = body.ids.filter((id) => !retiredIds.includes(id));
        const updated = enableIds.length > 0 ? await bulkSetAdminAdvertisementsActive(enableIds, true) : 0;
        return NextResponse.json({
          ok: true,
          updated,
          ...(retiredIds.length > 0
            ? { skippedRetired: retiredIds.length, skippedRetiredIds: retiredIds }
            : {}),
        });
      }
      return NextResponse.json({ ok: false, error: "Invalid bulk ads action." }, { status: 400 });
    }

    if (body.resource === "live-showdown-session-questions") {
      const scheduleId = String(body.scheduleId ?? "").trim();
      const questions = body.questions as Array<{ id: string; roundNumber: number; questionIndex: number; questionId: string }> | undefined;
      if (!scheduleId) {
        return NextResponse.json({ ok: false, error: "scheduleId is required." }, { status: 400 });
      }
      if (!Array.isArray(questions) || questions.length === 0) {
        return NextResponse.json({ ok: false, error: "questions array is required." }, { status: 400 });
      }
      await updateAdminLiveShowdownSessionQuestions(scheduleId, questions);
      return NextResponse.json({ ok: true });
    }

    if (body.resource === "live-showdown-replace-round") {
      const scheduleId = String(body.scheduleId ?? "").trim();
      const roundNumber = Number(body.roundNumber);
      const category = String(body.category ?? "").trim();
      if (!scheduleId) {
        return NextResponse.json({ ok: false, error: "scheduleId is required." }, { status: 400 });
      }
      if (!Number.isInteger(roundNumber) || roundNumber < 1) {
        return NextResponse.json({ ok: false, error: "roundNumber must be a positive integer." }, { status: 400 });
      }
      if (!category) {
        return NextResponse.json({ ok: false, error: "category is required." }, { status: 400 });
      }
      const items = await replaceRoundQuestionsWithCategory(scheduleId, roundNumber, category);
      return NextResponse.json({ ok: true, items });
    }

    if (body.resource === "live-showdown-replace-question") {
      const scheduleId = String(body.scheduleId ?? "").trim();
      const roundNumber = Number(body.roundNumber);
      const questionIndex = Number(body.questionIndex);
      const excludeSlug = String(body.excludeSlug ?? "").trim();
      const category = String(body.category ?? "").trim();
      if (!scheduleId) {
        return NextResponse.json({ ok: false, error: "scheduleId is required." }, { status: 400 });
      }
      if (!Number.isInteger(roundNumber) || roundNumber < 1) {
        return NextResponse.json({ ok: false, error: "roundNumber must be a positive integer." }, { status: 400 });
      }
      if (!Number.isInteger(questionIndex) || questionIndex < 1) {
        return NextResponse.json({ ok: false, error: "questionIndex must be a positive integer." }, { status: 400 });
      }
      if (!excludeSlug) {
        return NextResponse.json({ ok: false, error: "excludeSlug is required." }, { status: 400 });
      }
      if (!category) {
        return NextResponse.json({ ok: false, error: "category is required." }, { status: 400 });
      }
      const item = await replaceSingleSessionQuestion(scheduleId, roundNumber, questionIndex, excludeSlug, category);
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "live-showdown-swap-question") {
      const scheduleId = String(body.scheduleId ?? "").trim();
      const roundNumber = Number(body.roundNumber);
      const questionIndex = Number(body.questionIndex);
      const excludeSlug = String(body.excludeSlug ?? "").trim();
      const category = String(body.category ?? "").trim();
      if (!scheduleId) return NextResponse.json({ ok: false, error: "scheduleId is required." }, { status: 400 });
      if (!Number.isInteger(roundNumber) || roundNumber < 1) return NextResponse.json({ ok: false, error: "roundNumber must be a positive integer." }, { status: 400 });
      if (!Number.isInteger(questionIndex) || questionIndex < 1) return NextResponse.json({ ok: false, error: "questionIndex must be a positive integer." }, { status: 400 });
      if (!excludeSlug) return NextResponse.json({ ok: false, error: "excludeSlug is required." }, { status: 400 });
      if (!category) return NextResponse.json({ ok: false, error: "category is required." }, { status: 400 });
      const item = await swapSessionQuestion(scheduleId, roundNumber, questionIndex, excludeSlug, category);
      return NextResponse.json({ ok: true, item });
    }

    if (body.resource === "live-showdown-schedules") {
      const item = await updateAdminLiveShowdownSchedule({
        id: body.id,
        title: body.title,
        targetDate: body.targetDate,
        startTime: body.startTime,
        timezone: body.timezone,
        recurringType: body.recurringType,
        recurringDays: body.recurringDays,
        numRounds: body.numRounds,
        venueId: body.venueId,
        intermissionAdDelaySeconds: body.intermissionAdDelaySeconds,
        lobbyAdEnabled: body.lobbyAdEnabled,
      });
      return NextResponse.json({
        ok: true,
        item,
        rewardNotice: describeCascadeReport(item.rewardCascade),
      });
    }

    return NextResponse.json({ ok: false, error: "Unknown resource." }, { status: 400 });
  } catch (error) {
    // A schedule change refused before any write (Phase R1): a prize couldn't be paid first.
    if (isScheduleChangeSettlementError(error)) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 409 });
    }
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Failed to update admin resource." },
      { status: speedTriviaError(error).status }
    );
  }
}
