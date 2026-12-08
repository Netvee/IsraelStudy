import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FeedbackBody, FeedbackHeader } from '../components/FeedbackCard';
import { FlowHud } from '../components/FlowHud';
import { Hud } from '../components/Hud';
import type { MapScene } from '../components/map/GameMap';
import {
  IdentifyOptions,
  IdentifyQuestionHeader,
  PinpointQuestionBody,
  PinpointQuestionHeader,
} from '../components/QuestionCard';
import { Sheet } from '../components/Sheet';
import { StartMenu } from '../components/StartMenu';
import { SummaryBody, SummaryHeader } from '../components/SummaryCard';
import { useGame } from '../hooks/useGame';
import { sfx, unlockAudio } from '../lib/audio';
import { CATEGORY_ORDER, REGION_ORDER } from '../lib/meta';
import { getLocation } from '../lib/questions';
import { loadSettings, saveSettings } from '../lib/storage';
import { HudPortal, useMapScene, useStage } from '../stage';
import type { Answer, RoundSettings } from '../types';

const DEFAULT_SETTINGS: RoundSettings = {
  mode: 'pinpoint',
  categories: [...CATEGORY_ORDER],
  regions: [...REGION_ORDER],
  difficulty: 'all',
  length: 10,
  learnedOnly: true,
};

interface ExamFlowProps {
  learned: ReadonlySet<string>;
  /** A wrong answer about a learned place sends it back to the review queue. */
  onWrong: (id: string) => void;
  onExit: () => void;
}

/** The test: the classic game – no hints, points for accuracy. */
export function ExamFlow({ learned, onWrong, onExit }: ExamFlowProps) {
  const [menuSettings, setMenuSettings] = useState<RoundSettings>(() => {
    const s = loadSettings(DEFAULT_SETTINGS);
    // A beginner with nothing learned yet gets the whole country instead of an empty test.
    return learned.size === 0 ? { ...s, learnedOnly: false } : s;
  });
  const { state, stats, actions } = useGame(menuSettings);
  const { setView } = useStage();
  const { screen, phase, question, answers, settings } = state;
  const lastAnswer: Answer | undefined = answers[answers.length - 1];
  const weakCount = Object.keys(stats.mistakes).length;
  const totalScore = answers.reduce((s, a) => s + a.score, 0);

  // Feed test mistakes back into the spaced review.
  const reported = useRef(0);
  useEffect(() => {
    if (answers.length < reported.current) reported.current = 0;
    for (const a of answers.slice(reported.current)) if (!a.correct) onWrong(a.location.id);
    reported.current = answers.length;
  }, [answers, onWrong]);

  const changeSettings = (s: RoundSettings) => {
    setMenuSettings(s);
    saveSettings(s);
  };

  const startRound = useCallback(
    (review: boolean) => {
      unlockAudio();
      sfx.tap();
      actions.start(menuSettings, review, learned);
    },
    [actions, menuSettings, learned],
  );

  /* ---------- camera ---------- */
  const questionId = question?.location.id;
  useEffect(() => {
    if (screen === 'menu') {
      setView({ kind: 'country' });
      return;
    }
    if (screen === 'summary') {
      const pts = answers.flatMap((a) => (a.guess ? [a.location, a.guess] : [a.location]));
      setView({ kind: 'bounds', points: pts, maxZoom: 10 });
      return;
    }
    if (!question) return;
    if (phase === 'question') {
      if (settings.mode === 'identify') setView({ kind: 'point', point: question.location, zoom: 9.5 });
      else setView({ kind: 'country' });
      return;
    }
    if (lastAnswer?.guess) {
      setView({ kind: 'bounds', points: [lastAnswer.guess, lastAnswer.location], maxZoom: 11 });
    } else if (lastAnswer) {
      const chosen = lastAnswer.chosenId ? getLocation(lastAnswer.chosenId) : undefined;
      if (chosen && !lastAnswer.correct) setView({ kind: 'bounds', points: [lastAnswer.location, chosen], maxZoom: 10 });
      else setView({ kind: 'point', point: lastAnswer.location, zoom: 10 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, phase, questionId]);

  /* ---------- map scene ---------- */
  const scene: MapScene = useMemo(() => {
    if (screen === 'summary') return { kind: 'summary', answers };
    if (screen !== 'playing' || !question) return { kind: 'idle' };
    if (phase === 'question') {
      return settings.mode === 'identify'
        ? { kind: 'identify-question', target: question.location }
        : { kind: 'pinpoint-question', pending: state.pendingGuess };
    }
    if (!lastAnswer) return { kind: 'idle' };
    return lastAnswer.mode === 'pinpoint'
      ? { kind: 'pinpoint-result', answer: lastAnswer }
      : {
          kind: 'identify-result',
          answer: lastAnswer,
          chosen: lastAnswer.chosenId ? getLocation(lastAnswer.chosenId) : undefined,
        };
  }, [screen, question, phase, settings.mode, state.pendingGuess, answers, lastAnswer]);

  useMapScene(scene, { onMapClick: actions.setPendingGuess, onPendingMove: actions.setPendingGuess });

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('button, input, select, textarea')) return;
      if (screen !== 'playing') return;
      if (e.key === 'Enter') {
        if (phase === 'question' && settings.mode === 'pinpoint') actions.submitGuess();
        else if (phase === 'feedback') actions.next();
      } else if (phase === 'question' && settings.mode === 'identify' && /^[1-4]$/.test(e.key)) {
        const opt = question?.options?.[Number(e.key) - 1];
        if (opt) actions.submitChoice(opt.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, phase, settings.mode, question, actions]);

  /* ---------- sheet ---------- */
  let sheet: ReactNode = null;
  if (screen === 'menu') {
    sheet = (
      <Sheet
        wide
        header={
          <div>
            <h2 className="text-xl font-extrabold text-ink">מבחן</h2>
            <p className="text-sm text-ink/60">בלי רמזים ובלי סיכות עזר – כמה באמת זוכרים?</p>
          </div>
        }
      >
        <StartMenu
          settings={menuSettings}
          onChange={changeSettings}
          stats={stats}
          onStart={startRound}
          onResetStats={actions.clearStats}
          learned={learned}
        />
      </Sheet>
    );
  } else if (screen === 'playing' && question) {
    const key = `${question.location.id}-${answers.length}-${phase}`;
    if (phase === 'question') {
      sheet =
        settings.mode === 'pinpoint' ? (
          <Sheet resetKey={key} header={<PinpointQuestionHeader question={question} />}>
            <PinpointQuestionBody hasGuess={!!state.pendingGuess} onConfirm={actions.submitGuess} />
          </Sheet>
        ) : (
          <Sheet resetKey={key} header={<IdentifyQuestionHeader />}>
            <IdentifyOptions
              question={question}
              onChoose={(id) => {
                sfx.tap();
                actions.submitChoice(id);
              }}
            />
          </Sheet>
        );
    } else if (lastAnswer) {
      const isLast = state.total !== null && answers.length >= state.total;
      sheet = (
        <Sheet resetKey={key} header={<FeedbackHeader answer={lastAnswer} />}>
          <FeedbackBody
            answer={lastAnswer}
            isLast={isLast}
            endless={state.total === null}
            onNext={() => {
              sfx.tap();
              actions.next();
            }}
            onFinish={actions.finish}
          />
        </Sheet>
      );
    }
  } else if (screen === 'summary' && state.summary) {
    sheet = (
      <Sheet wide resetKey="summary" header={<SummaryHeader summary={state.summary} />}>
        <SummaryBody
          summary={state.summary}
          answers={answers}
          mode={settings.mode}
          weakCount={weakCount}
          onAgain={() => actions.start(settings, false, learned)}
          onReview={() => actions.start(settings, true, learned)}
          onMenu={actions.toMenu}
          onFocus={(a) =>
            setView(
              a.guess
                ? { kind: 'bounds', points: [a.guess, a.location], maxZoom: 11 }
                : { kind: 'point', point: a.location, zoom: 10 },
            )
          }
        />
      </Sheet>
    );
  }

  return (
    <>
      {screen === 'playing' ? (
        <HudPortal>
          <Hud
            current={phase === 'question' ? answers.length + 1 : answers.length}
            total={state.total}
            score={totalScore}
            review={state.review}
            onQuit={actions.toMenu}
          />
        </HudPortal>
      ) : (
        <FlowHud
          title={screen === 'summary' ? 'תוצאות המבחן' : 'מבחן'}
          onClose={screen === 'summary' ? actions.toMenu : onExit}
          closeKind="back"
          closeLabel={screen === 'summary' ? 'חזרה להגדרות המבחן' : 'חזרה למסלול'}
        />
      )}
      {sheet}
    </>
  );
}
