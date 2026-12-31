import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchPreferences } from "@/lib/data/supabase-repository";
import type { ContentLicensePolicy } from "@/lib/schemas/content";
import { dateKeySchema, languageSchema, type Language } from "@/lib/schemas/common";
import { topicSchema, type Topic } from "@/lib/schemas/preferences";
import { candidateContentSchema, generatedProductionModeSchema } from "@/lib/schemas/generation";
import type { Database, Json } from "@/lib/supabase/database.types";
import { SessionNotFoundError, SessionReplacementInProgressError, SessionReplacementLimitError } from "./errors";
import { weekStart } from "@/lib/domain/week-plan";
import type { MissionStore } from "./generate-mission";
import { MAX_SESSION_REPLACEMENTS_PER_DAY, type SessionReplacementStore } from "./replace-session";

type Client = SupabaseClient<Database>;

function fail(what: string, error: { message: string }): never {
  throw new Error(`Supabase (${what}) : ${error.message}`);
}

/**
 * Mission store on Supabase. `client` must use the service role key: the claim / complete / fail
 * functions are not callable by signed-in users, and the mission is written on their behalf.
 */
export function createSupabaseMissionStore(
  client: Client,
  options: { policy: ContentLicensePolicy },
): MissionStore & SessionReplacementStore {
  return {
    getPreferences: (userId) => fetchPreferences(client, userId),

    async listCandidates(language, { contentTypes, topics, ids, levels, declaredSourceIds, limit }) {
      // Ids can come from the page's address: anything but a uuid would make the query fail.
      const wantedIds = ids?.filter((id) => z.uuid().safeParse(id).success);
      if (wantedIds?.length === 0) return [];
      // Every filter but the access one, shared by the two queries below.
      const base = () => {
        let query = client
          .from("contents")
          .select(
            `id, content_type, title, summary, difficulty, duration_minutes, categories, published_at, topics,
             sources!inner ( name, key )`,
          )
          .eq("language", language)
          .neq("url_status", "broken")
          // Same filters as the content list: active feed sources only, licence policy applied.
          .eq("sources.active", true)
          .not("sources.key", "is", null);
        if (options.policy === "commercial") query = query.eq("sources.commercial_use", true);
        if (contentTypes && contentTypes.length > 0) query = query.in("content_type", contentTypes);
        if (topics && topics.length > 0) query = query.overlaps("topics", topics);
        if (levels && levels.length > 0) query = query.in("difficulty", levels);
        if (wantedIds) query = query.in("id", wantedIds);
        return query.order("published_at", { ascending: false, nullsFirst: false }).limit(limit);
      };
      // Readable = free sources, plus the paid ones the user declared. Two queries rather than an
      // `or` across the embedded table, merged below.
      const queries = [base().eq("sources.access", "free")];
      if (declaredSourceIds.length > 0) queries.push(base().in("source_id", [...declaredSourceIds]));
      const results = await Promise.all(queries);
      const rows = new Map<string, NonNullable<(typeof results)[number]["data"]>[number]>();
      for (const { data, error } of results) {
        if (error) fail("candidats", error);
        for (const row of data ?? []) rows.set(row.id, row);
      }
      // Newest first, undated last: the order of each query, kept across the merge.
      const time = (value: string | null) => (value === null ? Number.NEGATIVE_INFINITY : Date.parse(value));
      const merged = [...rows.values()].sort((x, y) => time(y.published_at) - time(x.published_at)).slice(0, limit);
      return merged.map((row) =>
        candidateContentSchema.parse({
          id: row.id,
          type: row.content_type,
          title: row.title,
          summary: row.summary,
          sourceName: row.sources.name,
          sourceKey: row.sources.key,
          difficulty: row.difficulty,
          durationMinutes: row.duration_minutes,
          categories: row.categories,
          topics: row.topics ?? [],
          publishedAt: row.published_at,
        }),
      );
    },

    async listMissionRequests(userId, date) {
      const [week, day] = await Promise.all([
        client.from("week_topics").select("language, topic").eq("user_id", userId).eq("week_start", weekStart(date)),
        client.from("mission_requests").select("language, topic").eq("user_id", userId).eq("mission_date", date),
      ]);
      if (day.error) fail("domaines demandés", day.error);
      if (week.error) fail("sujets de la semaine", week.error);
      const requests: Partial<Record<Language, Topic>> = {};
      // The subject of the week, unless one was asked for this very day.
      for (const row of [...week.data, ...day.data]) {
        // A row that no longer matches the app's lists (a retired domain) is ignored, not fatal; so is « Surprends-moi ».
        const language = languageSchema.safeParse(row.language);
        const topic = topicSchema.safeParse(row.topic);
        if (language.success && topic.success) requests[language.data] = topic.data;
      }
      return requests;
    },

    async countDueWords(userId, language, date) {
      // Same rule as the review screen (dueToday): being learned, due, not in a paused list.
      const [items, paused] = await Promise.all([
        client
          .from("vocabulary_items")
          .select("list_id")
          .eq("user_id", userId)
          .eq("language", language)
          .eq("status", "learning")
          .lte("due_on", date),
        client.from("vocabulary_lists").select("id").eq("user_id", userId).eq("active", false),
      ]);
      if (items.error) fail("mots à revoir", items.error);
      if (paused.error) fail("listes en pause", paused.error);
      const pausedIds = new Set(paused.data.map((row) => row.id));
      return items.data.filter((row) => row.list_id === null || !pausedIds.has(row.list_id)).length;
    },

    async listUnitProgress(userId) {
      const { data, error } = await client
        .from("unit_progress")
        .select("unit_id, steps, best_score, test_attempts, passed_at")
        .eq("user_id", userId);
      if (error) fail("progression du parcours", error);
      return data.map((row) => ({
        unitId: row.unit_id,
        steps: (row.steps ?? {}) as Record<string, string>,
        bestScore: row.best_score,
        testAttempts: row.test_attempts,
        passedAt: row.passed_at,
      }));
    },

    async listDeclaredSourceIds(userId) {
      const { data, error } = await client.from("user_source_access").select("source_id").eq("user_id", userId);
      if (error) fail("sources déclarées", error);
      return data.map((row) => row.source_id);
    },

    async listUsedContentIds(userId, since) {
      const { data, error } = await client
        .from("mission_sessions")
        .select("content_id, missions!inner ( mission_date )")
        .eq("user_id", userId)
        .gte("missions.mission_date", since);
      if (error) fail("contenus déjà utilisés", error);
      return [...new Set(data.map((row) => row.content_id))];
    },

    async listRefusedContentIds(userId) {
      const { data, error } = await client.from("content_refusals").select("content_id").eq("user_id", userId);
      if (error) fail("contenus refusés", error);
      return data.map((row) => row.content_id);
    },

    async getSessionForReplacement(userId, sessionId) {
      const { data, error } = await client
        .from("mission_sessions")
        .select(
          "mission_id, position, language, mode:production->>mode, missions!inner ( mission_date ), mission_activities ( estimated_minutes )",
        )
        .eq("id", sessionId)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) fail("session à remplacer", error);
      if (!data) return null;
      return {
        missionId: data.mission_id,
        missionDate: dateKeySchema.parse(data.missions.mission_date),
        language: languageSchema.parse(data.language),
        position: data.position,
        minutes: data.mission_activities.reduce((sum, a) => sum + a.estimated_minutes, 0),
        productionMode: generatedProductionModeSchema.safeParse(data.mode).data ?? null,
      };
    },

    async reserveReplacement(sessionId, userId) {
      const { error } = await client.rpc("reserve_session_replacement", {
        p_session_id: sessionId,
        p_user_id: userId,
        p_max_per_day: MAX_SESSION_REPLACEMENTS_PER_DAY,
      });
      if (error?.code === "DL001") throw new SessionReplacementLimitError();
      if (error?.code === "DL002") throw new SessionReplacementInProgressError();
      if (error?.code === "P0002") throw new SessionNotFoundError();
      if (error) fail("réservation du remplacement", error);
    },

    async releaseReplacement(sessionId) {
      const { error } = await client.rpc("release_session_replacement", { p_session_id: sessionId });
      if (error) fail("libération du remplacement", error);
    },

    async replaceSession(sessionId, userId, session, meta) {
      const { error } = await client.rpc("replace_mission_session", {
        p_session_id: sessionId,
        p_user_id: userId,
        p_session: session as unknown as Json,
        p_meta: meta,
      });
      if (error?.code === "P0002") throw new SessionNotFoundError();
      if (error) fail("remplacement de la session", error);
    },

    async claim(userId, date, budgetMinutes) {
      const { data, error } = await client.rpc("claim_mission_generation", {
        p_user_id: userId,
        p_mission_date: date,
        p_budget_minutes: budgetMinutes,
      });
      if (error) fail("réservation de la mission", error);
      const row = data[0];
      if (!row) fail("réservation de la mission", { message: "aucune ligne retournée" });
      if (row.status !== "generating" && row.status !== "ready" && row.status !== "failed") {
        fail("réservation de la mission", { message: `statut inattendu « ${row.status} »` });
      }
      return { missionId: row.mission_id, status: row.status, claimed: row.claimed };
    },

    async complete(missionId, sessions, meta) {
      const { error } = await client.rpc("complete_mission_generation", {
        p_mission_id: missionId,
        p_sessions: sessions as unknown as Json, // plain data (zod-validated), only lacks an index signature
        p_meta: meta,
      });
      if (error) fail("écriture de la mission", error);
    },

    async fail(missionId, message) {
      const { error } = await client.rpc("fail_mission_generation", { p_mission_id: missionId, p_error: message });
      if (error) fail("échec de la mission", error);
    },
  };
}
