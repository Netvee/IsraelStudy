import { Compass } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { FeedbackBody, FeedbackHeader } from './components/FeedbackCard';
import { Hud } from './components/Hud';
import { GameMap, type MapScene } from './components/map/GameMap';
import { DEFAULT_LAYER_ID, getBaseLayer } from './components/map/tileLayers';
import type { MapView } from './components/map/viewport';
import { MapControls } from './components/MapControls';
import {
  IdentifyOptions,
  IdentifyQuestionHeader,
  PinpointQuestionBody,
  PinpointQuestionHeader,
} from './components/QuestionCard';
import { Sheet } from './components/Sheet';
import { StartMenu } from './components/StartMenu';
import { SummaryBody, SummaryHeader } from './components/SummaryCard';
import { useGame } from './hooks/useGame';
import { setMusicEnabled, setSfxEnabled, sfx, unlockAudio } from './lib/audio';
import { CATEGORY_ORDER, REGION_ORDER } from './lib/meta';
import { getLocation } from './lib/questions';
import {
  loadAudioPrefs,
  loadMapLayer,
  loadSettings,
  saveAudioPrefs,
  saveMapLayer,
  saveSettings,
} from './lib/storage';
import type { Answer, RoundSettings } from './types';

const DEFAULT_SETTINGS: RoundSettings = {
  mode: 'pinpoint',
  categories: [...CATEGORY_ORDER],
  regions: [...REGION_ORDER],
  difficulty: 'all',
  length: 10,
};

let viewNonce = 0;
const nextNonce = () => ++viewNonce;

export default function App() {
  const [menuSettings, setMenuSettings] = useState<RoundSettings>(() => loadSettings(DEFAULT_SETTINGS));
  const { state, stats, actions } = useGame(menuSettings);
  const [audio, setAudio] = useState(loadAudioPrefs);
  const [layerId, setLayerId] = useState(() => getBaseLayer(loadMapLayer() ?? DEFAULT_LAYER_ID).id);
  const [view, setView] = useState<MapView>({ kind: 'country', nonce: 0 });
  const [toast, setToast] = useState<string | null>(null);

  const { screen, phase, question, answers, settings } = state;
  const lastAnswer: Answer | undefined = answers[answers.length - 1];
  const weakCount = Object.keys(stats.mistakes).length;
  const totalScore = answers.reduce((s, a) => s + a.score, 0);

  /* ---------- audio ---------- */
  useEffect(() => setSfxEnabled(audio.sfx), [audio.sfx]);
  useEffect(() => {
    // Browsers only allow audio after a user gesture – unlock on the first tap/click.
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  const toggleSfx = () => {
    const next = { ...audio, sfx: !audio.sfx };
    setAudio(next);
    saveAudioPrefs(next);
    setSfxEnabled(next.sfx);
    if (next.sfx) sfx.tap();
  };

  const toggleMusic = async () => {
    const want = !audio.music;
    const result = await setMusicEnabled(want);
    if (result === 'missing') {
      setToast('לא נמצא קובץ מוזיקה. הוסיפו את הקובץ public/audio/bg-music.mp3 כדי להפעיל מוזיקת רקע.');
      return;
    }
    if (result === 'blocked') {
      setToast('הדפדפן חסם את הניגון. נסו שוב.');
      return;
    }
    const next = { ...audio, music: want };
    setAudio(next);
    saveAudioPrefs(next);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const changeLayer = (id: string) => {
    setLayerId(id);
    saveMapLayer(id);
  };

  /* ---------- settings ---------- */
  const changeSettings = (s: RoundSettings) => {
    setMenuSettings(s);
    saveSettings(s);
  };

  const startRound = useCallback(
    (review: boolean) => {
      unlockAudio();
      sfx.tap();
      actions.start(menuSettings, review);
    },
    [actions, menuSettings],
  );

  /* ---------- camera: decide what part of the map to show ---------- */
  const questionId = question?.location.id;
  useEffect(() => {
    if (screen === 'menu') {
      setView({ kind: 'country', nonce: nextNonce() });
      return;
    }
    if (screen === 'summary') {
      const pts = answers.flatMap((a) => (a.guess ? [a.location, a.guess] : [a.location]));
      setView({ kind: 'bounds', points: pts, maxZoom: 10, nonce: nextNonce() });
      return;
    }
    if (!question) return;
    if (phase === 'question') {
      if (settings.mode === 'identify') {
        setView({ kind: 'point', point: question.location, zoom: 9.5, nonce: nextNonce() });
      } else {
        setView({ kind: 'country', nonce: nextNonce() });
      }
      return;
    }
    if (lastAnswer?.guess) {
      setView({ kind: 'bounds', points: [lastAnswer.guess, lastAnswer.location], maxZoom: 11, nonce: nextNonce() });
    } else if (lastAnswer) {
      const chosen = lastAnswer.chosenId ? getLocation(lastAnswer.chosenId) : undefined;
      if (chosen && !lastAnswer.correct) {
        setView({ kind: 'bounds', points: [lastAnswer.location, chosen], maxZoom: 10, nonce: nextNonce() });
      } else {
        setView({ kind: 'point', point: lastAnswer.location, zoom: 10, nonce: nextNonce() });
      }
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

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('button, input, select, textarea')) return; // let focused controls handle it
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

  /* ---------- sheet content ---------- */
  let sheet: ReactNode = null;
  if (screen === 'menu') {
    sheet = (
      <Sheet
        wide
        header={
          <div>
            <h2 className="text-xl font-extrabold text-ink">בחרו איך לשחק</h2>
            <p className="text-sm text-ink/60">גיאוגרפיה, היסטוריה וטבע – מהחרמון ועד אילת</p>
          </div>
        }
      >
        <StartMenu
          settings={menuSettings}
          onChange={changeSettings}
          stats={stats}
          onStart={startRound}
          onResetStats={actions.clearStats}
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
          onAgain={() => actions.start(settings, false)}
          onReview={() => actions.start(settings, true)}
          onMenu={actions.toMenu}
          onFocus={(a) =>
            setView(
              a.guess
                ? { kind: 'bounds', points: [a.guess, a.location], maxZoom: 11, nonce: nextNonce() }
                : { kind: 'point', point: a.location, zoom: 10, nonce: nextNonce() },
            )
          }
        />
      </Sheet>
    );
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#DCE6EE]">
      <div className="absolute inset-0 z-0" dir="ltr">
        <GameMap
          scene={scene}
          view={view}
          layerId={layerId}
          onMapClick={actions.setPendingGuess}
          onPendingMove={actions.setPendingGuess}
        />
      </div>

      <header
        id="hud"
        className="pointer-events-none fixed inset-x-0 top-0 z-[1000] flex items-start gap-2 p-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:p-3"
      >
        {screen === 'playing' ? (
          <Hud
            current={phase === 'question' ? answers.length + 1 : answers.length}
            total={state.total}
            score={totalScore}
            review={state.review}
            onQuit={actions.toMenu}
          />
        ) : (
          <div className="glass pointer-events-auto flex min-w-0 items-center gap-2 rounded-2xl px-2.5 py-1.5 sm:gap-2.5 sm:px-3 sm:py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-olive text-white sm:h-9 sm:w-9">
              <Compass size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base leading-tight font-black text-ink sm:text-lg">מסע בארץ ישראל</h1>
              <p className="hidden truncate text-xs text-ink/55 sm:block">משחק לימודי במפה אילמת</p>
            </div>
          </div>
        )}
        <div className="ms-auto">
          <MapControls
            sfxOn={audio.sfx}
            musicOn={audio.music}
            layerId={layerId}
            onToggleSfx={toggleSfx}
            onToggleMusic={toggleMusic}
            onLayer={changeLayer}
          />
        </div>
      </header>

      {sheet}

      {toast && (
        <div
          role="status"
          className="eq-fade-up fixed inset-x-3 top-20 z-[1100] mx-auto max-w-md rounded-2xl bg-ink/90 px-4 py-3 text-center text-sm text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
