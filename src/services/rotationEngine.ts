/**
 * RotationEngine — guidance selection orchestrator.
 *
 * Responsibilities (and only these):
 *   1. DB lifecycle (ensureDb)
 *   2. Session-level dedup tracking (same angle / Sunnah not shown twice in one session)
 *   3. Scoring: recency penalty + prayer-context boost
 *   4. Weighted-random selection from the top candidate pool
 *   5. Delegating I/O to ContentRepository, SunnahEnricher, ReflectionRepository
 *
 * All content fetching, Sunnah enrichment, and reflection persistence have
 * been extracted into focused collaborators so this class stays <200 lines.
 */

import { Mood, GuidanceExperience, ContentAngle, PrayerContext, Content } from '../types';
import { getDatabase } from '../database/connection';
import { SupabaseDataService } from './supabaseDataService';
import { ContentRepository } from './contentRepository';
import { SunnahEnricher } from './sunnahEnricher';
import { ReflectionRepository, SavedReflection } from './reflectionRepository';
import PrayerTimesService from './prayerTimesService';
import { logDatabaseError, logServiceError } from './errorLoggingService';
import { scoreAngle } from './rotationScoring';
import { getRecentReadings, rememberReading } from './recentReadings';
import { redactVariantId } from '../utils/leaderChoice';

export class RotationEngine {
  private static instance: RotationEngine;

  static getInstance(): RotationEngine {
    if (!RotationEngine.instance) {
      RotationEngine.instance = new RotationEngine();
    }
    return RotationEngine.instance;
  }

  // ── Collaborators ────────────────────────────────────────────────────────
  private contentRepo = ContentRepository.getInstance();
  private sunnahEnricher = SunnahEnricher.getInstance();
  private reflectionRepo = ReflectionRepository.getInstance();
  private supabaseData = SupabaseDataService.getInstance();
  private prayerService = PrayerTimesService.getInstance();

  // ── DB lifecycle ─────────────────────────────────────────────────────────
  private db: any = null;
  private initPromise: Promise<void> | null = null;

  // ── Session dedup ────────────────────────────────────────────────────────
  private sessionShownAngles: Set<string> = new Set();
  private sessionShownSunnahIds: Set<string> = new Set();
  private lastSessionMood: string | null = null;

  private constructor() {}

  private async init(): Promise<void> {
    try {
      this.db = await getDatabase();
    } catch (error) {
      logDatabaseError('RotationEngine.init', error instanceof Error ? error : new Error(String(error)));
      this.db = null;
    }
  }

  private async ensureDb(): Promise<boolean> {
    if (this.db) return true;
    if (this.initPromise) {
      await this.initPromise;
      return this.db !== null;
    }
    this.initPromise = this.init();
    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
    return this.db !== null;
  }

  // ── Public API ───────────────────────────────────────────────────────────

  /**
   * `record: false` for anything that is not someone telling us how they feel
   * (a reading, a warm-up): nothing is saved to the mood history.
   * `remember` keeps those verses from repeating instead.
   */
  async getGuidance(
    mood: Mood,
    { record = true, remember = false }: { record?: boolean; remember?: boolean } = {},
  ): Promise<GuidanceExperience | null> {
    if (!(await this.ensureDb())) {
      logServiceError('RotationEngine', 'getGuidance', 'Database not available');
      return null;
    }

    try {
      // Fetch angles, history, and prayer context in parallel — independent sources.
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const [availableAngles, moodHistory, prayerContext, readings] = await Promise.all([
        this.contentRepo.fetchForMood(mood),
        this.supabaseData.getRecentHistory(mood, sevenDaysAgo),
        this.prayerService.getCurrentPrayerContext(),
        remember ? getRecentReadings() : null,
      ]);
      const history = readings ? new Map([...moodHistory, ...readings]) : moodHistory;

      if (availableAngles.length === 0) {
        logServiceError('RotationEngine', 'getGuidance', 'No content for this mood');
        return null;
      }

      // Reset session dedup when mood changes.
      if (this.lastSessionMood !== mood) {
        this.sessionShownAngles.clear();
        this.sessionShownSunnahIds.clear();
        this.lastSessionMood = mood;
      }

      const selected = this.selectAngle(availableAngles, history, prayerContext);

      this.sessionShownAngles.add(selected.id);
      if (remember && selected.contentId) {
        void rememberReading(selected.contentId, selected.id);
      }

      const experience = await this.buildExperience(selected);
      if (record) this.recordCheckIn(experience, mood);
      return experience;
    } catch (error) {
      logServiceError('RotationEngine', 'getGuidance', error instanceof Error ? error : new Error(String(error)));
      return null;
    }
  }

  /**
   * Save that someone felt this today, with the verse they were given.
   * Fire-and-forget: the verse should never wait on it, and `recordHistory`
   * already falls back to local storage and syncs later.
   */
  recordCheckIn({ angle }: GuidanceExperience, mood: Mood): void {
    if (!angle.contentId) return;
    this.supabaseData.recordHistory(angle.contentId, angle.id, mood).catch((error) => {
      logServiceError('RotationEngine', 'recordHistory', error instanceof Error ? error : new Error(String(error)));
    });
  }

  async getGuidanceForStep(contentId: string, angleId: string): Promise<GuidanceExperience | null> {
    if (!(await this.ensureDb())) return null;

    try {
      const angle = await this.contentRepo.fetchAngleById(angleId);
      if (!angle) {
        const logId = redactVariantId(angleId);
        logServiceError('RotationEngine', 'getGuidanceForStep', `Angle not found: ${logId}`, { angleId: logId });
        return null;
      }
      return this.buildExperience(angle);
    } catch (error) {
      logServiceError('RotationEngine', 'getGuidanceForStep', error instanceof Error ? error : new Error(String(error)), { angleId: redactVariantId(angleId) });
      return null;
    }
  }

  /**
   * Fetch hadith content by ID for prefetch before navigation.
   * Delegates to ContentRepository (already encapsulated behind this facade).
   */
  async getHadithContent(contentId: string): Promise<Content | null> {
    try {
      return await this.contentRepo.fetchContentById(contentId);
    } catch (error) {
      console.error(`[RotationEngine] getHadithContent(${contentId}) failed:`, error);
      return null;
    }
  }

  async saveReflection(contentId: string, angleId: string, mood: Mood, reflection: string): Promise<void> {
    await this.reflectionRepo.save(contentId, angleId, mood, reflection);
  }

  /**
   * Written reflections for the Journal screen, bounded below by the tier
   * history window (`src/utils/historyWindow.ts`); 0 means no bound.
   *
   * NOTE the same `getAll` also backs the Library's Saved Verses tab, which
   * passes nothing and must keep passing nothing: an empty-reflection row there
   * is a BOOKMARK, not history, and a bookmark must never age out of view.
   * Saved items are not capped on any tier.
   */
  async getSavedReflections(sinceTimestamp = 0): Promise<SavedReflection[]> {
    return this.reflectionRepo.getAll(sinceTimestamp);
  }

  // ── Private: scoring + selection ────────────────────────────────────────

  /**
   * Score every candidate, filter session-shown angles, then pick via
   * weighted-random from the top 20% (minimum pool of 5).
   */
  private selectAngle(
    angles: ContentAngle[],
    history: Map<string, number>,
    prayerContext: PrayerContext,
  ): ContentAngle {
    const scored = angles.map((angle) => ({
      angle,
      score: scoreAngle(angle, history, prayerContext),
    }));

    // Session filter — prefer unseen angles; fall back to full set when exhausted.
    const eligible = scored.filter((s) => !this.sessionShownAngles.has(s.angle.id));
    const pool = eligible.length > 0 ? eligible : scored;

    pool.sort((a, b) => b.score - a.score);
    const topN = Math.max(5, Math.ceil(pool.length * 0.2));
    const topPool = pool.slice(0, Math.min(topN, pool.length));

    return this.weightedRandomSelect(topPool);
  }

  private weightedRandomSelect(scored: { angle: ContentAngle; score: number }[]): ContentAngle {
    if (scored.length === 1) return scored[0].angle;
    const total = scored.reduce((s, item) => s + item.score, 0);
    let rand = Math.random() * total;
    for (const item of scored) {
      rand -= item.score;
      if (rand <= 0) return item.angle;
    }
    return scored[0].angle;
  }

  // ── Private: experience construction ────────────────────────────────────

  private async buildExperience(angle: ContentAngle): Promise<GuidanceExperience> {
    let content = angle.content;

    // If content wasn't pre-fetched (SQLite path for getGuidanceForStep),
    // load it now via ContentRepository.
    if (!content) {
      const fetched = await this.contentRepo.fetchContentById(angle.contentId);
      if (!fetched) throw new Error(`Content not found: ${angle.contentId}`);
      content = fetched;
    }

    const draft: GuidanceExperience = { content, angle: { ...angle } };
    const { experience, chosenSunnahKey } = this.sunnahEnricher.enrich(
      draft,
      this.sessionShownSunnahIds,
    );
    if (chosenSunnahKey) this.sessionShownSunnahIds.add(chosenSunnahKey);
    return experience;
  }
}
