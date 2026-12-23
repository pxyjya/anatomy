"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  BookOpen,
  MapPin,
  CircleHelp,
  Box,
  CircleDashed,
  Layers3,
  Maximize2,
  RotateCcw,
  ScanLine,
  Search,
  ZoomOut,
  Check,
  Crosshair,
  Sparkles,
  X,
} from "lucide-react";
import type { Hotspot, Organ } from "../i18n/merge";
import { format, type UiDictionary } from "../i18n/types";
import type { AnatomyViewer, DisplayMode } from "../lib/three/viewer";

type Props = {
  chinese: boolean;
  organ: Organ;
  t: UiDictionary;
  autoRotate: boolean;
  onAutoRotate: (enabled: boolean) => void;
  compare: boolean;
  onCompare: () => void;
  quizActive: boolean;
  onLesson: () => void;
  onQuizStart: () => void;
  onQuizExit: () => void;
};

/** Fisher–Yates. The quiz asks for every structure once, in a fresh order. */
function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type PickRef = { current: (hotspot: Hotspot) => void };

/**
 * The labelling quiz. Owns its own round state and is mounted with a `key` per
 * organ, so switching specimens restarts it without a resetting effect.
 */
function LabelQuiz({
  hotspots, t, pickRef, flash, screenY, onExit,
}: {
  hotspots: Hotspot[];
  t: UiDictionary;
  pickRef: PickRef;
  flash: (id: string, correct: boolean) => void;
  screenY: (id: string) => number | null;
  onExit: () => void;
}) {
  const [seed, setSeed] = useState(0);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [answer, setAnswer] = useState<{ correct: boolean; picked: string; target: string; atTop: boolean } | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const order = useMemo(() => shuffle(hotspots), [hotspots, seed]);
  const target = order[step];
  const finished = step >= order.length;

  // Refreshed after every render so the viewer's long-lived callback always
  // sees the current question. Writing a ref in an effect is safe; writing one
  // during render is not.
  useEffect(() => {
    pickRef.current = (hotspot) => {
      if (!target || answer) return;   // ignore extra clicks while feedback shows
      const correct = hotspot.id === target.id;
      flash(hotspot.id, correct);
      // A miss also marks where the answer actually was — otherwise the learner
      // is told they were wrong but never shown the right structure.
      if (!correct) flash(target.id, true);
      // Sit the card on the opposite half from the structure being revealed —
      // otherwise the panel hides the dot it is telling the learner to look at.
      const revealed = screenY(correct ? hotspot.id : target.id);
      setAnswer({ correct, picked: hotspot.label, target: target.label, atTop: (revealed ?? 0) > 0.55 });
      setResults((list) => [...list, correct]);
      if (correct) setScore((value) => value + 1);
      window.setTimeout(() => {
        setAnswer(null);
        setStep((value) => value + 1);
      }, correct ? 1200 : 2400);   // a miss carries more to read
    };
  });

  const retry = () => {
    setStep(0);
    setScore(0);
    setAnswer(null);
    setResults([]);
    setSeed((value) => value + 1);
  };

  return (
    <>
      {target && (
        <div className="quiz-bar" role="status" aria-live="polite">
          <div className="quiz-prompt">
            <em>{t.quiz.find}</em>
            <strong>{target.label}</strong>
          </div>
          <div className="quiz-meta">
            <span className="quiz-progress">{format(t.quiz.progress, { current: String(step + 1), total: String(order.length) })}</span>
            <ol className="quiz-pips" aria-hidden>
              {order.map((hotspot, index) => (
                <li
                  key={hotspot.id}
                  className={index < results.length ? (results[index] ? "ok" : "no") : index === step ? "now" : ""}
                />
              ))}
            </ol>
            <small>{t.quiz.hint}</small>
          </div>
          <button type="button" onClick={onExit} aria-label={t.quiz.exit}><X size={16} /></button>
        </div>
      )}

      {answer && (
        <div className={`quiz-answer ${answer.correct ? "ok" : "no"} ${answer.atTop ? "at-top" : ""}`} role="status" aria-live="assertive">
          <span className="quiz-answer-icon">{answer.correct ? <Check size={22} /> : <X size={22} />}</span>
          <div>
            <strong>{answer.correct ? t.quiz.correct : t.quiz.wrong}</strong>
            {answer.correct ? (
              <span>{answer.target}</span>
            ) : (
              <>
                <span>{format(t.quiz.reveal, { label: answer.picked })}</span>
                <span className="quiz-answer-hint">{format(t.quiz.answer, { label: answer.target })}</span>
              </>
            )}
          </div>
        </div>
      )}

      {finished && (
        <div className="quiz-summary" role="dialog" aria-modal="true">
          <span className="modal-icon">{score === order.length ? "★" : "✓"}</span>
          <h2>{t.quiz.done}</h2>
          <p>{format(t.quiz.score, { score: String(score), total: String(order.length) })}</p>
          <div className="quiz-summary-actions">
            <button type="button" className="lesson-button" onClick={retry}>{t.quiz.retry}</button>
            <button type="button" onClick={onExit}>{t.quiz.exit}</button>
          </div>
        </div>
      )}
    </>
  );
}

/** `?authoring=1` is read from the URL without a hydration mismatch. */
function useAuthoringFlag() {
  return useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("authoring") === "1",
    () => false,
  );
}

export function OrganViewer(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <ViewerAttempt key={attempt} {...props} retry={() => setAttempt(value => value + 1)} />;
}

function ViewerAttempt({ retry, chinese, organ, t, autoRotate, onAutoRotate, compare, onCompare, quizActive, onLesson, onQuizStart, onQuizExit }: Props & { retry: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<AnatomyViewer | null>(null);
  const organRef = useRef(organ);
  const autoRotateRef = useRef(autoRotate);
  const canvasLabelRef = useRef(t.viewer.canvas);
  const [selected, setSelected] = useState<Hotspot | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [initFailed, setInitFailed] = useState(false);
  const [delayed, setDelayed] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);
  const [mode, setMode] = useState<DisplayMode>("surface");
  const [markers, setMarkers] = useState(true);
  const [isolated, setIsolated] = useState(false);

  // Opt-in coordinate probe for placing hotspots — not a user-facing feature.
  const authoring = useAuthoringFlag();
  const authoringRef = useRef(authoring);
  const [authorPoint, setAuthorPoint] = useState<{ x: number; y: number; z: number } | null>(null);
  const [copied, setCopied] = useState(false);

  // The viewer captures its callbacks once, so live handlers go through refs.
  const pickRef = useRef<(hotspot: Hotspot) => void>(() => {});
  const authorRef = useRef<(point: { x: number; y: number; z: number }) => void>(() => {});
  useEffect(() => {
    authorRef.current = setAuthorPoint;
  }, []);
  useEffect(() => {
    authoringRef.current = authoring;
  }, [authoring]);

  // A typical organ is ready well inside a second — flashing a loading panel for
  // that reads as jank. It only appears if the fetch is genuinely slow; the flag
  // is cleared by onLoading when the next load starts.
  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => setSlowLoad(true), 900);
    const delay = window.setTimeout(() => setDelayed(true), 15000);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(delay);
    };
  }, [loading, organ.model]);

  useEffect(() => {
    organRef.current = organ;
  }, [organ]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    canvasLabelRef.current = t.viewer.canvas;
    viewerRef.current?.setCanvasLabel(t.viewer.canvas);
  }, [t.viewer.canvas]);

  useEffect(() => {
    let cancelled = false;
    let viewer: AnatomyViewer | null = null;

    void import("../lib/three/viewer").then(({ AnatomyViewer: Viewer }) => {
      if (cancelled || !mountRef.current) return;
      viewer = new Viewer(mountRef.current, {
        onSelect: setSelected,
        onDisplay: (nextMode, dimmed) => {
          setMode(nextMode);
          setIsolated(dimmed);
        },
        onLoading: (isLoading, value) => {
          if (cancelled) return;
          setLoading(isLoading);
          setProgress(value);
          if (!isLoading) { setSlowLoad(false); setDelayed(false); }
        },
        onPick: (hotspot) => pickRef.current(hotspot),
        onAuthorPoint: (point) => authorRef.current(point),
      });
      viewerRef.current = viewer;
      viewer.setCanvasLabel(canvasLabelRef.current);
      viewer.setAutoRotate(autoRotateRef.current);
      viewer.setAuthoring(authoringRef.current);
      const current = organRef.current;
      viewer.setOrgan(current.model, current.hotspots, current.accent).catch(() => {
        if (cancelled || organRef.current !== current) return;
        setLoading(false);
        setProgress(0);
      });
    }).catch(() => {
      if (cancelled) return;
      setInitFailed(true);
      setLoading(false);
      setProgress(0);
    });

    return () => {
      cancelled = true;
      viewerRef.current = null;
      viewer?.dispose();
    };
  }, []);

  useEffect(() => {
    viewerRef.current?.setOrgan(organ.model, organ.hotspots, organ.accent).catch(() => {
      if (organRef.current !== organ) return;
      setLoading(false);
      setProgress(0);
    });
  }, [organ]);

  // A spinning specimen makes "click the mitral valve" a game of chance, so the
  // quiz holds the model still and restores the user's setting on exit.
  useEffect(() => viewerRef.current?.setAutoRotate(autoRotate && !quizActive), [autoRotate, quizActive]);
  useEffect(() => {
    const viewer = viewerRef.current;
    viewer?.setQuizMode(quizActive);
    if (chinese) viewer?.showMarkers(quizActive || markers);
  }, [chinese, markers, quizActive]);
  useEffect(() => viewerRef.current?.setAuthoring(authoring), [authoring]);


  // The viewer drives the callout's position directly, so a spinning model
  // never costs a React render.
  const calloutRef = useCallback((node: HTMLDivElement | null) => {
    viewerRef.current?.attachCallout(node);
  }, []);

  const handleTool = (tool: string) => {
    if (tool === "compare") return onCompare();
    if (tool === "lesson") return onLesson();
    if (tool === "quiz") return quizActive ? onQuizExit() : onQuizStart();
    if (tool === "markers") return setMarkers(value => !value);
    const viewer = viewerRef.current;
    if (!viewer) return;
    if (tool === "rotate") onAutoRotate(!autoRotate);
    if (tool === "zoomOut") viewer.zoom(1);
    if (tool === "zoom") viewer.zoom(-1);
    if (tool === "isolate") viewer.toggleIsolate();
    if (tool === "section" || tool === "layers") viewer.toggleDisplay(tool);
    if (tool === "reset") {
      viewer.reset();
      setMarkers(true);
      if (quizActive) onQuizExit();
      if (compare) onCompare();
    }
  };

  const pressed: Record<string, boolean | undefined> = {
    rotate: autoRotate && !quizActive, isolate: isolated, section: mode === "section",
    layers: mode === "layers", compare, markers: markers || quizActive, quiz: quizActive,
  };
  const hints: Record<string, string> = {
    rotate: autoRotate ? "暂停自动旋转" : "开启自动旋转",
    zoom: "拉近视角",
    zoomOut: "拉远视角",
    markers: markers || quizActive ? "隐藏模型上的圆点" : "显示模型上的圆点",
    lesson: "查看" + organ.name + "的结构与功能",
    quiz: quizActive ? "退出测验" : organ.hotspots.length < 2 ? "开始文字选择题" : "在模型上辨认结构",
    compare: "对比器官",
    reset: "恢复视角和标注，退出测验与对比",
  };
  const tools = [
    chinese ? { id: "zoomOut", label: "缩小", icon: ZoomOut }
      : { id: "rotate", label: t.tools.rotate, icon: RotateCcw },
    { id: "zoom", label: t.tools.zoom, icon: Search },
    ...(chinese ? [
      { id: "markers", label: "标注", icon: MapPin },
      { id: "lesson", label: "结构", icon: BookOpen },
      { id: "quiz", label: quizActive ? "退出" : t.info.quiz, icon: CircleHelp },
    ] : [
      { id: "isolate", label: t.tools.isolate, icon: CircleDashed },
      { id: "section", label: t.tools.section, icon: ScanLine },
      { id: "layers", label: t.tools.layers, icon: Layers3 },
    ]),
    { id: "compare", label: t.tools.compare, icon: Box },
    { id: "reset", label: t.tools.reset, icon: RotateCcw },
  ];

  return (
    <section data-model={organ.model} data-state={loading ? "loading" : progress === 1 ? "ready" : "failed"} className="viewer-shell" aria-label={format(t.viewer.title, { organ: organ.name })}>
      <div className="viewer-glow" style={{ "--organ-accent": organ.accent } as React.CSSProperties} />
      <div ref={mountRef} className="three-mount" />

      <div className="viewer-tools" aria-label={t.tools.label}>
        {tools.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`tool-button ${pressed[id] ? "active" : ""}`}
            onClick={() => handleTool(id)}
            disabled={((loading || progress !== 1) && ["markers", "section", "layers", "zoom", "zoomOut", "rotate"].includes(id)) ||
              (id === "quiz" && organ.hotspots.length >= 2 && (loading || progress !== 1)) ||
              (quizActive && ["rotate", "section", "layers", "markers", "lesson", "compare"].includes(id))}
            aria-pressed={pressed[id]}
            title={chinese ? hints[id] : label}
            aria-label={chinese ? label + "，" + hints[id] : label}
          >
            <Icon size={19} strokeWidth={1.65} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {!quizActive && mode !== "section" && (
      <aside className="tip-note" aria-label={t.viewer.tip}>
        <span><Sparkles size={15} /> {t.viewer.tip}</span>
        <p>{t.viewer.tipDrag}<br />{t.viewer.tipScroll}<br />{chinese && !markers ? "点“标注”显示圆点" : t.viewer.tipClick}</p>
      </aside>
      )}

      {selected && !quizActive && (
        <div className="hotspot-callout" ref={calloutRef} data-side="right">
          <div className="callout-body" style={{ "--hotspot-color": selected.color } as React.CSSProperties}>
            <button className="callout-close" type="button" onClick={() => viewerRef.current?.clearSelection()} aria-label={t.modal.close}>
              <X size={13} />
            </button>
            <b>{selected.label}</b>
            <small>{selected.detail}</small>
          </div>
        </div>
      )}

      {/* Screen-reader equivalent of the dots, which live in the canvas. */}
      <ul className="hotspot-index" aria-label={t.viewer.structures}>
        {organ.hotspots.map((hotspot) => (
          <li key={hotspot.id}>{hotspot.label}: {hotspot.detail}</li>
        ))}
      </ul>

      {quizActive && (
        <LabelQuiz
          key={organ.id}
          hotspots={organ.hotspots}
          t={t}
          pickRef={pickRef}
          flash={(id, correct) => viewerRef.current?.flash(id, correct)}
          screenY={(id) => viewerRef.current?.hotspotScreenY(id) ?? null}
          onExit={onQuizExit}
        />
      )}

      {authoring && (
        <div className="authoring-panel">
          <span><Crosshair size={13} /> {chinese ? "标注编辑" : "authoring"}</span>
          {authorPoint ? (
            <>
              <code>{`{ id: "", ta: "", position: [${authorPoint.x}, ${authorPoint.y}, ${authorPoint.z}], color: "#ee7c6a" },`}</code>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(`{ id: "", ta: "", position: [${authorPoint.x}, ${authorPoint.y}, ${authorPoint.z}], color: "#ee7c6a" },`)
                    .then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1200); });
                }}
              >
                {chinese ? (copied ? "已复制" : "复制") : (copied ? "copied" : "copy")}
              </button>
            </>
          ) : (
            <code>{chinese ? "点击模型选取标注位置" : "click the model to sample a point"}</code>
          )}
        </div>
      )}

      {chinese && ((!loading && progress === 0) || (loading && delayed)) ? (
        <div className="model-loader model-recovery" role={loading ? "status" : "alert"}>
          <strong>{loading ? "模型仍在加载" : initFailed ? "无法启动 3D 视图" : organ.name + "模型加载失败"}</strong>
          <p>{loading ? "可以继续等待，或先看文字讲解。" : initFailed ? "请检查网络，或使用支持 WebGL 的浏览器。" : "请检查网络连接后重试。"}</p>
          <div>
            <button type="button" onClick={retry}>重新加载</button>
            <button type="button" onClick={onLesson}>查看结构讲解</button>
          </div>
        </div>
      ) : !loading && progress === 0 ? (
        <div className="model-loader" role="alert">{t.viewer.loadError ?? "Model unavailable. Please reload."}</div>
      ) : loading && slowLoad && (
        <div className="model-loader" role="status" aria-live="polite">
          <div className="loader-orbit"><Maximize2 size={20} /></div>
          <strong>{format(t.viewer.loading, { organ: organ.name })}</strong>
          {progress > 0 && progress < 1 && <span>{Math.floor(progress * 100)}%</span>}
        </div>
      )}

      {!quizActive && (
      <button className="auto-rotate" type="button" onClick={() => onAutoRotate(!autoRotate)} aria-pressed={autoRotate}>
        <RotateCcw size={14} /> {t.viewer.autoRotate}
        <span className={`switch ${autoRotate ? "on" : ""}`}><i /></span>
      </button>
      )}

      <div className="view-caption">
        <span>{t.viewer.caption}</span>
        <strong>{chinese ? organ.name : organ.scientificName}</strong>
      </div>
    </section>
  );
}
