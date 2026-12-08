import { useCallback, useRef, useState } from 'react';
import { sfx } from '../lib/audio';
import { haversineKm, scoreForDistance } from '../lib/geo';
import { buildOptions, getLocation } from '../lib/questions';
import type { Answer, LatLng, Location } from '../types';

/**
 * A practice session: a queue of small questions about places the player has just met.
 * A wrong answer is not the end – the question comes back a little later, until every
 * place has been answered correctly. Used by lessons and by the spaced review.
 */

export type PracticeKind = 'pick' | 'identify' | 'pinpoint';

export interface PracticeItem {
  key: string;
  locationId: string;
  kind: PracticeKind;
  /** pick: the pins to choose from; identify: the four names. */
  options?: Location[];
  tries: number;
}

export interface PracticeOutcome {
  item: PracticeItem;
  location: Location;
  correct: boolean;
  chosenId?: string;
  answer?: Answer;
}

interface PracticeState {
  queue: PracticeItem[];
  current: PracticeItem | null;
  phase: 'question' | 'feedback';
  pending: LatLng | null;
  outcome: PracticeOutcome | null;
  total: number;
  solved: number;
  firstTry: number;
  mistakes: string[];
  done: boolean;
}

const EMPTY: PracticeState = {
  queue: [],
  current: null,
  phase: 'question',
  pending: null,
  outcome: null,
  total: 0,
  solved: 0,
  firstTry: 0,
  mistakes: [],
  done: false,
};

export interface PracticeOptions {
  /** Pinpoint answers within this many km count as correct. */
  toleranceKm: (item: PracticeItem) => number;
  /** Called once per answer (tries = 0 means first attempt). */
  onResult?: (item: PracticeItem, correct: boolean) => void;
}

/** How many questions pass before a missed one returns. */
const RETRY_GAP = 2;

export function usePractice(opts: PracticeOptions) {
  const [state, setState] = useState<PracticeState>(EMPTY);
  const ref = useRef(state);
  ref.current = state;
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const start = useCallback((items: PracticeItem[]) => {
    const [first, ...rest] = items;
    setState({ ...EMPTY, queue: rest, current: first ?? null, total: items.length, done: items.length === 0 });
  }, []);

  const reset = useCallback(() => setState(EMPTY), []);

  const finish = useCallback((outcome: PracticeOutcome) => {
    const { item, correct } = outcome;
    optsRef.current.onResult?.(item, correct);
    if (correct) sfx.bullseye();
    else sfx.miss();
    setState((s) => {
      let queue = s.queue;
      if (!correct) {
        // Ask again soon – with fresh options for the multiple-choice kinds.
        const retry: PracticeItem = {
          ...item,
          key: `${item.key}+`,
          tries: item.tries + 1,
          options:
            item.kind === 'identify'
              ? buildOptions(outcome.location)
              : item.options
                ? [...item.options].sort(() => Math.random() - 0.5)
                : undefined,
        };
        const at = Math.min(RETRY_GAP, queue.length);
        queue = [...queue.slice(0, at), retry, ...queue.slice(at)];
      }
      return {
        ...s,
        queue,
        phase: 'feedback',
        pending: null,
        outcome,
        solved: s.solved + (correct ? 1 : 0),
        firstTry: s.firstTry + (correct && item.tries === 0 ? 1 : 0),
        mistakes: !correct && !s.mistakes.includes(item.locationId) ? [...s.mistakes, item.locationId] : s.mistakes,
      };
    });
  }, []);

  const choose = useCallback(
    (id: string) => {
      const s = ref.current;
      if (s.phase !== 'question' || !s.current || s.current.kind === 'pinpoint') return;
      const location = getLocation(s.current.locationId)!;
      finish({ item: s.current, location, correct: id === location.id, chosenId: id });
    },
    [finish],
  );

  const setPending = useCallback((p: LatLng) => {
    const s = ref.current;
    if (s.phase !== 'question' || s.current?.kind !== 'pinpoint') return;
    sfx.pin();
    setState((prev) => ({ ...prev, pending: p }));
  }, []);

  const confirm = useCallback(() => {
    const s = ref.current;
    if (s.phase !== 'question' || !s.current || s.current.kind !== 'pinpoint' || !s.pending) return;
    const location = getLocation(s.current.locationId)!;
    const km = haversineKm(s.pending, location);
    const tolerance = optsRef.current.toleranceKm(s.current);
    const correct = km <= tolerance;
    finish({
      item: s.current,
      location,
      correct,
      answer: {
        location,
        mode: 'pinpoint',
        guess: s.pending,
        distanceKm: km,
        score: scoreForDistance(km),
        quality: correct ? (km <= tolerance / 2 ? 'bullseye' : 'close') : km <= tolerance * 3 ? 'far' : 'miss',
        correct,
      },
    });
  }, [finish]);

  const next = useCallback(() => {
    const s = ref.current;
    if (s.phase !== 'feedback') return;
    const [head, ...rest] = s.queue;
    setState((prev) => ({
      ...prev,
      queue: rest,
      current: head ?? null,
      phase: 'question',
      pending: null,
      outcome: null,
      done: !head,
    }));
  }, []);

  return { state, actions: { start, reset, choose, setPending, confirm, next } };
}
