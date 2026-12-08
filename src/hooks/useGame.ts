import { useCallback, useRef, useState } from 'react';
import { sfx } from '../lib/audio';
import { haversineKm, MAX_SCORE, qualityForDistance, scoreForDistance, WEAK_THRESHOLD_KM } from '../lib/geo';
import {
  buildQueue,
  filterPool,
  getLocation,
  makeQuestion,
  refillQueue,
  weakLocations,
} from '../lib/questions';
import {
  loadStats,
  recordAnswer,
  recordRoundEnd,
  resetStats,
  saveStats,
  type Stats,
} from '../lib/storage';
import type { Answer, LatLng, Location, Question, RoundSettings } from '../types';

export type Screen = 'menu' | 'playing' | 'summary';
export type Phase = 'question' | 'feedback';

export interface RoundSummary {
  totalScore: number;
  maxScore: number;
  avgKm: number | null;
  correctCount: number;
  bullseyes: number;
  previousBest: number | null;
  isNewBest: boolean;
}

export interface GameState {
  screen: Screen;
  settings: RoundSettings;
  review: boolean;
  pool: Location[];
  queue: string[];
  question: Question | null;
  phase: Phase;
  pendingGuess: LatLng | null;
  answers: Answer[];
  /** null = endless round. */
  total: number | null;
  summary: RoundSummary | null;
}

const initialState = (settings: RoundSettings): GameState => ({
  screen: 'menu',
  settings,
  review: false,
  pool: [],
  queue: [],
  question: null,
  phase: 'question',
  pendingGuess: null,
  answers: [],
  total: null,
  summary: null,
});

export function useGame(initialSettings: RoundSettings) {
  const [state, setState] = useState<GameState>(() => initialState(initialSettings));
  const [stats, setStats] = useState<Stats>(() => loadStats());
  // Always-fresh references for the action callbacks (avoids stale closures and lets us
  // keep side-effects such as sounds and localStorage writes out of state updaters).
  const stateRef = useRef(state);
  stateRef.current = state;
  const statsRef = useRef(stats);
  statsRef.current = stats;

  const commitStats = useCallback((next: Stats) => {
    statsRef.current = next;
    setStats(next);
    saveStats(next);
  }, []);

  const start = useCallback((settings: RoundSettings, review = false, learned?: ReadonlySet<string>) => {
    let pool = filterPool(settings, learned);
    let weak: Location[] | null = null;
    if (review) {
      weak = weakLocations(statsRef.current.mistakes);
      // Review rounds draw filler questions from the chosen filters; if those filters are
      // empty we fall back to the weak list itself.
      if (pool.length === 0) pool = weak;
    }
    if (pool.length === 0 && (!weak || weak.length === 0)) return;

    const count = settings.length;
    let queue = buildQueue(pool, count, weak);
    const total = count === 'endless' ? null : Math.min(count, queue.length);
    const firstId = queue[0];
    queue = queue.slice(1);
    const first = getLocation(firstId)!;

    setState({
      screen: 'playing',
      settings,
      review,
      pool,
      queue,
      question: makeQuestion(first, settings),
      phase: 'question',
      pendingGuess: null,
      answers: [],
      total,
      summary: null,
    });
  }, []);

  const setPendingGuess = useCallback((p: LatLng) => {
    if (stateRef.current.phase !== 'question') return;
    sfx.pin();
    setState((s) => ({ ...s, pendingGuess: p }));
  }, []);

  const finishAnswer = useCallback(
    (answer: Answer) => {
      commitStats(recordAnswer(statsRef.current, answer));
      if (answer.quality === 'bullseye') sfx.bullseye();
      else if (answer.quality === 'close') sfx.close();
      else sfx.miss();
      setState((s) => ({
        ...s,
        phase: 'feedback',
        pendingGuess: null,
        answers: [...s.answers, answer],
      }));
    },
    [commitStats],
  );

  const submitGuess = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'question' || !s.question || !s.pendingGuess) return;
    const km = haversineKm(s.pendingGuess, s.question.location);
    finishAnswer({
      location: s.question.location,
      mode: 'pinpoint',
      guess: s.pendingGuess,
      distanceKm: km,
      score: scoreForDistance(km),
      quality: qualityForDistance(km),
      correct: km <= WEAK_THRESHOLD_KM,
    });
  }, [finishAnswer]);

  const submitChoice = useCallback(
    (chosenId: string) => {
      const s = stateRef.current;
      if (s.phase !== 'question' || !s.question) return;
      const correct = chosenId === s.question.location.id;
      finishAnswer({
        location: s.question.location,
        mode: 'identify',
        chosenId,
        score: correct ? MAX_SCORE : 0,
        quality: correct ? 'bullseye' : 'miss',
        correct,
      });
    },
    [finishAnswer],
  );

  const finish = useCallback(() => {
    const s = stateRef.current;
    const answers = s.answers;
    if (answers.length === 0) {
      setState((prev) => ({ ...prev, screen: 'menu', question: null }));
      return;
    }
    const totalScore = answers.reduce((sum, a) => sum + a.score, 0);
    const kms = answers.filter((a) => a.distanceKm !== undefined).map((a) => a.distanceKm!);
    const avgKm = kms.length ? kms.reduce((a, b) => a + b, 0) / kms.length : null;
    const result = recordRoundEnd(statsRef.current, s.settings, totalScore, answers.length, avgKm);
    commitStats(result.stats);
    sfx.finish();
    setState((prev) => ({
      ...prev,
      screen: 'summary',
      phase: 'question',
      question: null,
      summary: {
        totalScore,
        maxScore: answers.length * MAX_SCORE,
        avgKm,
        correctCount: answers.filter((a) => a.correct).length,
        bullseyes: answers.filter((a) => a.quality === 'bullseye').length,
        previousBest: result.previousBest,
        isNewBest: result.isNewBest,
      },
    }));
  }, [commitStats]);

  const next = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'feedback') return;
    if (s.total !== null && s.answers.length >= s.total) {
      finish();
      return;
    }
    let queue = s.queue;
    if (queue.length === 0) {
      // Endless round: start another pass over the pool.
      queue = refillQueue(s.pool, s.question?.location.id);
    }
    const nextLoc = getLocation(queue[0]);
    if (!nextLoc) {
      finish();
      return;
    }
    setState((prev) => ({
      ...prev,
      queue: queue.slice(1),
      question: makeQuestion(nextLoc, prev.settings),
      phase: 'question',
      pendingGuess: null,
    }));
  }, [finish]);

  const toMenu = useCallback(() => {
    setState((prev) => ({ ...initialState(prev.settings) }));
  }, []);

  const clearStats = useCallback(() => {
    const fresh = resetStats();
    statsRef.current = fresh;
    setStats(fresh);
  }, []);

  return {
    state,
    stats,
    actions: { start, setPendingGuess, submitGuess, submitChoice, next, finish, toMenu, clearStats },
  };
}
