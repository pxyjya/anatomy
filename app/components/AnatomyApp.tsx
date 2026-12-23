"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  ChevronDown,
  CircleHelp,
  Compass,
  FileText,
  Globe,
  Heart,
  LibraryBig,
  Microscope,
  NotebookPen,
  Play,
  Search,
  Share2,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { anatomyReference, newRound, searchOrgan, tissueGuide } from "../lib/study";
import { OrganViewer } from "./OrganViewer";
import type { OrganId } from "../lib/anatomy-data";
import type { LocaleConfig } from "../i18n/config";
import { locales } from "../i18n/config";
import { buildOrgans, indexOrgans, type Organ } from "../i18n/merge";
import { format, type Dictionary, type UiDictionary } from "../i18n/types";

type Modal = "tissue" | "clinical" | "lesson" | "quiz" | "animation" | "system" | null;

/**
 * Renders an organ illustration, or its accent glyph for organs that ship as a
 * 3D model without the painted asset set. Keeps every image slot filled instead
 * of leaving a broken `<img>` behind.
 */
function OrganArt({
  organ,
  asset,
  alt,
  size,
}: {
  organ: Organ;
  asset: "thumb" | "organ" | "microscopic" | "compare" | "location";
  alt: string;
  size?: number;
}) {
  if (!organ.illustrated) {
    // An empty alt means a surrounding control already names this, so the
    // glyph should be skipped rather than announced with no label.
    const labelling = alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true };
    return (
      <span className="art-fallback" style={{ "--art-accent": organ.accent } as React.CSSProperties} {...labelling}>
        {organ.icon}
      </span>
    );
  }
  return (
    <img
      key={`${organ.id}-${asset}`}
      src={`/anatomy/${organ.id}/${asset}.webp`}
      alt={alt}
      width={size}
      height={size}
      loading={asset === "thumb" ? "eager" : "lazy"}
      decoding="async"
    />
  );
}


/**
 * Measurements like "250–350 g" begin with a digit, which Unicode treats as
 * neutral — inside an RTL paragraph the range gets visually reversed. Digits
 * are not "strong" characters, so `unicode-bidi: plaintext` cannot rescue it;
 * the run has to be isolated as LTR explicitly.
 */
function Measure({ children }: { children: string }) {
  return <bdi dir={/^[\d(]/.test(children.trim()) ? "ltr" : "auto"}>{children}</bdi>;
}

/**
 * Switches language by swapping the leading path segment, so the current
 * document is preserved rather than bouncing through the root redirect.
 *
 * The native <select> is stretched transparently over the whole pill rather
 * than sitting inline. A <label> only *focuses* a select when clicked — it does
 * not open it — so anything outside the select's own box (the globe, the
 * chevron, the padding) would otherwise be a dead zone. Overlaying it means a
 * click anywhere on the control opens the picker, while the visible row
 * underneath stays fully styleable.
 */
const chineseLanguages: Record<string, string> = {
  en: "英语", es: "西班牙语", hi: "印地语", zh: "简体中文", ar: "阿拉伯语", pt: "葡萄牙语",
  fr: "法语", de: "德语", ja: "日语", ru: "俄语", id: "印度尼西亚语", ko: "韩语",
};

function LanguageSwitcher({ locale, t }: { locale: LocaleConfig; t: UiDictionary }) {
  return (
    <div className="language-switcher" title={t.language.label}>
      <Globe size={16} aria-hidden />
      <span className="language-current">{locale.nativeName}</span>
      <ChevronDown size={14} aria-hidden />
      <select
        aria-label={t.language.choose}
        value={locale.code}
        onChange={(event) => {
          window.location.pathname = `/${event.target.value}`;
        }}
      >
        {locales.map((entry) => (
          <option key={entry.code} value={entry.code} lang={locale.code === "zh" ? "zh-CN" : entry.code}>
            {locale.code === "zh" ? chineseLanguages[entry.code] ?? entry.nativeName : entry.nativeName}
          </option>
        ))}
      </select>
    </div>
  );
}

const scaleNote = "插图仅示形态，未按实际大小比例绘制。";

// Initial pairing when a different primary organ is selected.
const comparisonTarget: Record<OrganId, OrganId> = {
  heart: "brain", brain: "eyeball", lungs: "heart",
  liver: "intestine", kidneys: "liver", eyeball: "brain",
  intestine: "liver", pancreas: "liver", skin: "intestine",
};

const surfaceRegions: Record<OrganId, string[]> = {
  heart: ["aorta", "left-ventricle", "right-ventricle"],
  brain: ["frontal", "parietal", "temporal", "cerebellum"],
  lungs: ["trachea", "right-lung", "left-lung", "bronchus"],
  liver: ["right-lobe", "left-lobe"],
  kidneys: ["ureter", "hilum"],
  eyeball: ["cornea", "optic"],
  intestine: ["colon", "small-bowel", "appendix"],
  pancreas: ["head", "body", "tail"],
  skin: ["epidermis", "dermis", "hypodermis", "follicle"],
};

// Sampled on the fitted GLBs in pivot space, before the viewer lifts the dots.
// Recheck these positions if the corresponding model assets change.
const surfacePositions: Partial<Record<OrganId, Record<string, [number, number, number]>>> = {
  heart: {
    aorta: [0.278, 1.252, 0.307],
    "right-ventricle": [-0.234, -0.482, 1.112],
    "left-ventricle": [0.787, -0.787, 0.608],
  },
  brain: { frontal: [-1.113, 0.613, 1.246], temporal: [0.075, -0.275, 1.431], parietal: [0.8, 1.11, 0.706], cerebellum: [1.163, -1.053, 0.802] },
  lungs: {
    trachea: [0, 1.2, 0.12], bronchus: [0.138, 0.312, 0.258],
    "right-lung": [-1, -0.237, 1.026], "left-lung": [1.038, -0.237, 1.038],
  },
  kidneys: { ureter: [-0.588, -0.912, 0.413] },
  intestine: { colon: [-0.113, 1.212, 0.721] },
  liver: { "right-lobe": [-1.012, -0.138, 0.845], "left-lobe": [0.825, 0.787, 0.709] },
  pancreas: { head: [-1.137, -0.362, 0.693], body: [-0.087, 0.425, 0.628], tail: [1.312, 0.625, 0.268] },
  skin: {
    epidermis: [-0.625, 0.637, 1.383], dermis: [0.287, -0.15, 1.375],
    hypodermis: [-0.4, -1.212, 1.409], follicle: [0.85, -0.425, 1.6],
  },
  eyeball: { optic: [1.47, -0.175, -0.561] },
};

export function AnatomyApp({ locale, dictionary }: { locale: LocaleConfig; dictionary: Dictionary }) {
  const t = dictionary.ui;
  const organs = useMemo(() => buildOrgans(dictionary.organs), [dictionary.organs]);
  const organById = useMemo(() => indexOrgans(organs), [organs]);

  const [organId, setOrganId] = useState<OrganId>("heart");
  const [autoRotate, setAutoRotate] = useState(true);
  const [partner, setPartner] = useState<OrganId | null>(null);
  const [compare, setCompare] = useState(false);
  const chinese = locale.code === "zh";
  const [modal, setModal] = useState<Modal>(null);
  const [lessonTerm, setLessonTerm] = useState("");
  const [query, setQuery] = useState("");
  const [mobileLibrary, setMobileLibrary] = useState(false);
  const [quizActive, setQuizActive] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const prefetched = useRef(new Set<OrganId>());
  const organ = organById[organId];
  // The renderer snaps every anchor to a surface. Keep internal or uncertain
  // structures in the lesson instead of presenting a guessed location.
  const specimen = useMemo(() => {
    if (locale.code !== "zh") return organ;
    const visible = surfaceRegions[organ.id];
    const positions = surfacePositions[organ.id];
    const hotspots = organ.hotspots.filter(point => visible.includes(point.id)).map(point => {
      const position = positions?.[point.id];
      return position ? { ...point, position } : point;
    });
    return { ...organ, hotspots };
  }, [organ, locale.code]);
  const reference = organById[chinese && partner && partner !== organId ? partner : comparisonTarget[organId]];
  const pair = [organ, reference];
  const reveal = (selector: string) => {
    document.querySelector(selector)?.scrollIntoView({ block: "center" });
  };

  const showLibrary = () => {
    setQuery("");
    setCompare(false);
    if (window.matchMedia("(max-width: 760px)").matches) setMobileLibrary(true);
    else {
      reveal(".organ-library");
      document.querySelector<HTMLButtonElement>(".organ-item.active")?.focus();
      document.querySelector(".organ-list")?.scrollTo(0, 0);
    }
  };

  const term = query.trim().toLocaleLowerCase(locale.code);
  const filteredOrgans = useMemo(() => organs.flatMap(item => {
    const hit = searchOrgan(item, term, locale.code);
    return hit ? [{ item, hit }] : [];
  }), [organs, term, locale.code]);

  useEffect(() => {
    if (!contentRef.current) return;
    gsap.fromTo(contentRef.current.querySelectorAll("[data-reveal]"),
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.48, stagger: 0.035, ease: "power2.out", overwrite: true },
    );
  }, [organId]);

  const toggleComparison = () => {
    if (!compare) setQuizActive(false);
    setCompare(!compare);
  };

  const startTextQuiz = () => {
    setCompare(false);
    setQuizActive(false);
    setModal("quiz");
  };

  const startQuiz = () => {
    setCompare(false);
    if (specimen.hotspots.length < 2) {
      startTextQuiz();
      return;
    }
    setModal(null);
    setQuizActive(true);
    document.querySelector(".viewer-shell")?.scrollIntoView({ block: "center" });
  };

  const selectOrgan = (id: OrganId) => {
    if (organById[id].illustrated) {
      const assets = ["organ", "microscopic", "location"];
      if (!chinese) assets.push("compare");
      assets.forEach((asset) => {
        const image = new Image();
        image.src = `/anatomy/${id}/${asset}.webp`;
      });
    }
    if (id !== organId) setPartner(null);
    setOrganId(id);
    setMobileLibrary(false);
    setCompare(false);
    setQuizActive(false);
  };

  // Warms the model in the HTTP cache while the pointer is still travelling,
  // so the switch usually renders without a visible loading pass.
  const prefetchOrgan = (id: OrganId) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (id === organId || prefetched.current.has(id)) return;
    prefetched.current.add(id);
    void fetch(organById[id].model, { priority: "low" } as RequestInit).catch(() => {});
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => selectOrgan("heart")} aria-label={t.brand.home}>
          <strong>{locale.code === "zh" ? "人体解剖工作室" : "Anatomy Atelier"}<sup>✦</sup></strong>
          <em>{t.brand.tagline}</em>
        </button>
        <nav className="main-nav" aria-label={locale.code === "zh" ? "主导航" : "Primary navigation"}>
          <button className="active" onClick={() => { setCompare(false); reveal(".viewer-shell"); }}><Compass size={17} /> {t.nav.explore}</button>
          <button onClick={() => setModal("system")}><BrainCircuit size={17} /> {t.nav.systems}</button>
          <button onClick={() => setModal("lesson")}><BookOpen size={17} /> {t.nav.lessons}</button>
          <button onClick={showLibrary}><LibraryBig size={17} /> {t.nav.library}</button>
          <button onClick={() => setModal("clinical")}><NotebookPen size={17} /> {t.nav.notes}</button>
        </nav>
        <label className="search-box">
          <Search size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search.placeholder} />
        </label>
        <LanguageSwitcher locale={locale} t={t} />
        <button className="profile" onClick={showLibrary} aria-label={t.library.open}>
          <span><LibraryBig size={18} /></span><ChevronDown size={15} />
        </button>
        <button className="mobile-library-trigger" onClick={showLibrary} aria-label={t.library.open}><LibraryBig size={20} /></button>
      </header>

      <div className="workspace">
        <aside className={`organ-library ${mobileLibrary ? "open" : ""}`}>
          <div className="panel-heading">
            <span>{t.library.title}</span>
            <button aria-label={t.library.close} className="mobile-close" onClick={() => setMobileLibrary(false)}><X size={17} /></button>
            {chinese && <small>{filteredOrgans.length} / {organs.length}</small>}
          </div>
          {chinese && <input className="library-search" type="search" aria-label={t.search.placeholder}
            value={query} placeholder={t.search.placeholder} onChange={event => setQuery(event.target.value)} />}
          <div className="organ-list">
            {chinese && !filteredOrgans.length && <p className="empty-library">没有匹配的内容，试试“肺”或“二尖瓣”。</p>}
            {filteredOrgans.map(({ item, hit }) => (
              <button
                type="button"
                key={item.id}
                className={`organ-item ${organId === item.id ? "active" : ""}`}
                onClick={() => {
                  selectOrgan(item.id);
                  if (chinese && hit.modal) {
                    setLessonTerm(term);
                    setModal(hit.modal);
                  }
                }}
                onPointerEnter={() => prefetchOrgan(item.id)}
                onFocus={() => prefetchOrgan(item.id)}
                style={{ "--item-accent": item.accent } as React.CSSProperties}
              >
                <span className="organ-glyph">
                  <OrganArt organ={item} asset="thumb" alt="" size={47} />
                </span>
                <span><b>{item.name}</b><small>{item.system}</small>
                  {chinese && hit.reason && <small className="match-label">{hit.reason} ›</small>}</span>
                {organId === item.id && <Heart className="favorite" size={14} fill="currentColor" />}
              </button>
            ))}
          </div>
          <button className="view-all" onClick={() => { setQuery(""); document.querySelector(".organ-list")?.scrollTo(0, 0); }}>{t.library.viewAll} <ArrowRight size={14} /></button>
          <blockquote>
            <Sparkles size={18} />
            <p>{t.library.quoteLine1}<br />{t.library.quoteLine2}</p>
            <em>{t.library.quoteSign}</em>
          </blockquote>
        </aside>

        <OrganViewer
          chinese={locale.code === "zh"}
          organ={specimen}
          t={t}
          autoRotate={autoRotate && !modal}
          onAutoRotate={setAutoRotate}
          compare={compare}
          onCompare={toggleComparison}
          quizActive={quizActive}
          onLesson={() => { setCompare(false); setModal("lesson"); }}
          onQuizStart={startQuiz}
          onQuizExit={() => setQuizActive(false)}
        />

        <aside className="info-panel" ref={contentRef}>
          <div className="info-kicker" data-reveal><Heart size={13} fill="currentColor" /> {format(t.info.kicker, { organ: organ.name })}</div>
          <div className="info-title-row" data-reveal>
            <div><h1>{organ.name}</h1><em>{organ.poetic}</em></div>
            <span className="specimen-stamp">
              <OrganArt organ={organ} asset="organ" alt="" size={92} />
            </span>
          </div>
          {locale.code === "zh" && <p className="region-note">模型上有 {specimen.hotspots.length} 个区域标记。点“结构”可查看全部 {organ.hotspots.length} 项讲解。圆点仅标示大致位置，转动模型可查看背面。</p>}
          <p className="description" data-reveal>{organ.description}</p>
          <div className="rule" />
          <h2 data-reveal>{t.info.keyFacts}</h2>
          <dl className="key-facts">
            <div data-reveal><dt><span>◇</span> {t.info.size}</dt><dd><Measure>{organ.size}</Measure></dd></div>
            <div data-reveal><dt><span>♙</span> {t.info.weight}</dt><dd><Measure>{organ.weight}</Measure></dd></div>
            <div data-reveal><dt><span>⌁</span> {t.info.daily}</dt><dd><Measure>{organ.dailyFact}</Measure></dd></div>
            <div data-reveal><dt><span>⌖</span> {t.info.location}</dt><dd><Measure>{organ.location}</Measure></dd></div>
            <div data-reveal><dt><span>❋</span> {t.info.bloodSupply}</dt><dd><Measure>{organ.bloodSupply}</Measure></dd></div>
            <div data-reveal><dt><span>◈</span> {t.info.function}</dt><dd><Measure>{organ.function}</Measure></dd></div>
          </dl>
          {chinese && <details className="study-sources">
            <summary>参考值说明与资料</summary>
            <p>数值为成人近似值，受体型、性别和测量方法影响，仅供学习。下方链接为英文资料。</p>
            <a href={anatomyReference[organ.id][1]} target="_blank" rel="noopener noreferrer">{anatomyReference[organ.id][0]}</a>
          </details>}
          <div className="medical-note" data-reveal><Stethoscope size={16} /><p><b>{t.info.medical}</b>{organ.medical}</p></div>
          <div className="fun-note" data-reveal><Sparkles size={15} /><p><b>{t.info.didYouKnow}</b>{organ.funFact}</p></div>
          <button className="lesson-button" data-reveal onClick={() => setModal("lesson")}>{t.info.viewLesson} <ArrowRight size={16} /></button>
          <div className="action-grid" data-reveal>
            <button onClick={() => setModal("animation")}><Play size={15} /> {t.info.animate}</button>
            <button onClick={chinese ? startTextQuiz : startQuiz}><CircleHelp size={15} /> {chinese ? "文字测验" : t.info.quiz}</button>
            {!chinese && <button onClick={toggleComparison} className={compare ? "active" : ""}><Share2 size={15} /> {t.info.compare}</button>}
          </div>
        </aside>
      </div>

      {compare && locale.code === "zh" ? (
        <section className="study-compare" aria-label={t.compare.title}>
          <header>
            <strong>{t.compare.title}</strong>
            <label>对比对象
              <select value={reference.id} onChange={event => {
                setPartner(event.target.value as OrganId);
                event.currentTarget.closest(".study-compare")?.scrollTo(0, 0);
              }}>
                {organs.filter(item => item.id !== organId).map(item =>
                  <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <button onClick={() => setCompare(false)} aria-label={t.compare.close}><X size={20} /></button>
          </header>
          <table>
            <caption>{scaleNote}</caption>
            <thead><tr><th scope="col">项目</th>{pair.map(item =>
              <th key={item.id} scope="col">
                <OrganArt organ={item} asset="thumb" alt="" size={80} />
                {item.name}
              </th>)}</tr></thead>
            <tbody>
              {([["系统", "system"], ["位置", "location"], ["功能", "function"], ["大小", "size"], ["重量", "weight"]] as const)
                .map(([label, field]) => (
                  <tr key={field}>
                    <th scope="row">{label}</th>
                    <td>{organ[field]}</td><td>{reference[field]}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="compare-note">成人参考值会随体型和测量方法变化。长度、面积和重量请分别比较。</p>
        </section>
      ) : compare && (
        <section className="compare-strip" aria-label={t.compare.title}>
          <div className="compare-organ"><OrganArt organ={organ} asset="thumb" alt="" /><span>{t.compare.comparing}</span><strong>{organ.name}</strong><small>{organ.system}</small></div>
          <b>{t.compare.vs}</b>
          <div className="compare-organ"><OrganArt organ={reference} asset="thumb" alt="" /><span>{t.compare.reference}</span><strong>{reference.name}</strong><small>{reference.system}</small></div>
          <dl><div><dt>{t.compare.primaryRole}</dt><dd><Measure>{organ.function}</Measure></dd></div><div><dt>{t.compare.scale}</dt><dd><Measure>{organ.size}</Measure></dd></div></dl>
          <button onClick={() => setCompare(false)} aria-label={t.compare.close}><X size={16} /></button>
        </section>
      )}

      <section className="learning-cards" aria-label={format(t.cards.resources, { organ: organ.name })}>
        <article className="curiosity-card">
          <span>✿</span><p>{t.library.quoteLine1}<br />{t.library.quoteLine2}</p><em>{t.library.quoteSign}</em>
        </article>
        <article>
          <header><div><em>{t.cards.microscopic}</em><h3>{organ.tissue}</h3></div><Microscope size={17} /></header>
          <div className="microscope-visual organ-card-image"><OrganArt organ={organ} asset="microscopic" alt="" /></div>
          <button onClick={() => setModal("tissue")}>{t.cards.exploreTissue} <ArrowRight size={14} /></button>
        </article>
        <article>
          <header><div><em>{t.cards.compareOrgans}</em>
            <h3>{chinese ? `${organ.name}与${reference.name}` : organ.comparison}</h3>
          </div><Share2 size={17} /></header>
          {chinese ? (
            <figure className="comparison-pair">
              <div>{pair.map(item => (
                <div key={item.id}>
                  <OrganArt organ={item} asset="organ" alt="" />
                  <span>{item.name}</span>
                </div>
              ))}</div>
              <figcaption>{scaleNote}</figcaption>
            </figure>
          ) : (
            <div className="comparison-visual organ-card-image"><OrganArt organ={organ} asset="compare" alt="" /></div>
          )}
          <button onClick={toggleComparison}>{compare ? t.compare.close : chinese && quizActive ? "退出测验并对比" : t.cards.openComparison} <ArrowRight size={14} /></button>
        </article>
        <article>
          <header><div><em>{t.cards.functionAnimation}</em><h3>{organ.function}</h3></div><Play size={17} /></header>
          {/* The artwork itself is the control, so the play badge inside it is
              decorative rather than a nested button. */}
          <button
            type="button"
            className="function-visual organ-card-image"
            onClick={() => setModal("animation")}
            aria-label={format(t.cards.playAria, { organ: organ.name })}
          >
            <OrganArt organ={organ} asset="organ" alt="" />
            <i className="function-pulse" />
            <span className="play-badge"><Play size={18} fill="currentColor" /></span>
          </button>
          <button onClick={() => setModal("animation")}>{t.cards.playAnimation} <ArrowRight size={14} /></button>
        </article>
        <article>
          <header><div><em>{t.cards.clinicalNotes}</em><h3>{t.cards.commonConditions}</h3></div><FileText size={17} /></header>
          <ul>{organ.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul>
          <button onClick={() => setModal("clinical")}>{t.cards.seeAll} <ArrowRight size={14} /></button>
        </article>
        <article className="system-card">
          <header><div><em>{t.cards.whereItWorks}</em><h3>{organ.system}</h3></div><BrainCircuit size={17} /></header>
          <button
            type="button"
            className="system-visual organ-card-image"
            onClick={() => setModal("system")}
            aria-label={format(t.cards.systemAria, { organ: organ.name })}
          >
            <OrganArt organ={organ} asset="location" alt="" />
          </button>
          <button onClick={() => setModal("system")}>{t.cards.seeSystem} <ArrowRight size={14} /></button>
        </article>
      </section>

      {modal && <LearningModal lessonTerm={lessonTerm} chinese={locale.code === "zh"} type={modal} organ={organ} t={t} onClose={() => { setModal(null); setLessonTerm(""); }} />}
      {mobileLibrary && <button className="drawer-backdrop" aria-label={t.library.close} onClick={() => setMobileLibrary(false)} />}
    </main>
  );
}

const MODAL_ICON: Record<Exclude<Modal, null>, string> = {
  tissue: "✧",
  clinical: "✎",
  quiz: "?",
  animation: "▶",
  system: "⌖",
  lesson: "✦",
};

function LearningModal({
  lessonTerm,
  chinese,
  type,
  organ,
  t,
  onClose,
}: {
  chinese: boolean;
  lessonTerm: string;
  type: Exclude<Modal, null>;
  organ: Organ;
  t: UiDictionary;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const match = (label: string) => Boolean(lessonTerm && label.includes(lessonTerm));
  const hit = lessonTerm ? searchOrgan(organ, lessonTerm, "zh") : null;
  const facts = hit && "facts" in hit ? hit.facts : undefined;
  const points = lessonTerm ? [...organ.hotspots].sort((a, b) =>
    Number(b.label === lessonTerm) - Number(a.label === lessonTerm) || Number(match(b.label)) - Number(match(a.label)) || Number(match(b.detail)) - Number(match(a.detail))
  ) : organ.hotspots;
  const vars = { organ: organ.name, location: organ.location };
  const title =
    type === "tissue" ? organ.tissue
    : type === "clinical" ? organ.name + " · " + t.cards.clinicalNotes
    : type === "quiz" ? format(t.modal.quizTitle, vars)
    : type === "animation" ? format(t.modal.motionTitle, vars)
    // Avoids gluing onto `system`, whose wording varies per organ, and stays
    // grammatical for the plural organs too.
    : type === "system" ? format(t.modal.bodyTitle, vars)
    : format(t.modal.insideTitle, vars);

  return (
    <dialog
      ref={dialogRef}
      className={`learning-modal ${type === "system" ? "wide" : ""}`}
      aria-labelledby="modal-title"
      onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      <header className="modal-heading">
        <span className="modal-icon" aria-hidden="true">{MODAL_ICON[type]}</span>
        <em>{t.modal.guided}</em>
        <button className="modal-close" onClick={onClose} aria-label={t.modal.close}><X size={20} /></button>
      </header>
      <div className="modal-content">
        <h2 id="modal-title">{title}</h2>
        {type === "tissue" ? (
          <>
          <figure className="modal-figure">
            <OrganArt organ={organ} asset="microscopic" alt={organ.tissue} />
            <figcaption>{chinese ? "组织示意图" : t.cards.microscopic}</figcaption>
          </figure>
          {chinese && <p>观察提示　{tissueGuide[organ.id][0]}<br />
            <a href={tissueGuide[organ.id][1]} target="_blank" rel="noopener noreferrer">查看组织学参考资料（英文）</a>
          </p>}
          </>
        ) : type === "clinical" ? (
          <>
            <p>{organ.medical}</p>
            <h3>{t.cards.commonConditions}</h3>
            <ul className="clinical-list">{[...organ.conditions].sort((a,b) => Number(match(b)) - Number(match(a))).map(condition => <li key={condition}>{match(condition) ? <mark>{condition}</mark> : condition}</li>)}</ul>
          </>
        ) : type === "quiz" && chinese ? <ReviewQuiz organ={organ} /> : type === "quiz" ? (
          <div className="quiz-options">
            <p>{format(t.modal.quizPrompt, vars)}</p>
            <button onClick={onClose}>{t.modal.quizA}</button>
            <button onClick={onClose}>{t.modal.quizB}</button>
            <button onClick={onClose}>{t.modal.quizC}</button>
          </div>
        ) : type === "system" ? (
          <>
            <p>{format(t.modal.systemIntro, vars)}</p>
            {/* Shown whole rather than cropped into the circular demo — the
                point of this view is the figure and its vessels. */}
            <figure className="modal-figure">
              <OrganArt organ={organ} asset="location" alt="" />
            </figure>
            <dl className="modal-facts">
              <div><dt>{t.modal.system}</dt><dd>{organ.system}</dd></div>
              <div><dt>{t.modal.primaryRole}</dt><dd><Measure>{organ.function}</Measure></dd></div>
              <div><dt>{t.modal.bloodSupply}</dt><dd><Measure>{organ.bloodSupply}</Measure></dd></div>
            </dl>
            <button className="lesson-button" onClick={onClose}>{t.modal.continueExploring} <ArrowRight size={16} /></button>
          </>
        ) : (
          <>
            <p>{lessonTerm ? "与“" + lessonTerm + "”相关的内容已置顶。" : chinese && type === "animation" ? organ.function + "。插图仅作动态展示，不模拟实际生理过程。" : t.modal.lessonBody}</p>
            {chinese && type === "lesson" && (
              <dl className="structure-guide">
                {facts?.map(([name, value]) => <div key={name} className="matched"><dt>{name}</dt><dd>{value}</dd></div>)}
                {points.map(point => (
                  <div key={point.id} className={match(point.label) || match(point.detail) ? "matched" : undefined}>
                    <dt>{point.label}<small>{surfaceRegions[organ.id].includes(point.id) ? "区域示意" : "文字讲解"}</small></dt><dd>{point.detail}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className={`modal-demo ${type === "animation" ? "moving" : ""}`}><OrganArt organ={organ} asset="organ" alt="" /></div>
            <button className="lesson-button" onClick={onClose}>{t.modal.continueExploring} <ArrowRight size={16} /></button>
          </>
        )}
      </div>
    </dialog>
  );
}

function ReviewQuiz({ organ }: { organ: Organ }) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState("");
  const [score, setScore] = useState(0);
  const [points, setPoints] = useState(() => newRound(organ.hotspots));
  if (index === points.length) return (
    <div className="quiz-options">
      <p role="status">答对 {score} / {points.length} 题</p>
      <button onClick={() => { setPoints(newRound(organ.hotspots)); setChoice(""); setScore(0); setIndex(0); }}>再试一次</button>
    </div>
  );
  const { target, choices } = points[index];
  const picked = choices.find(point => point.id === choice);
  return <div className="quiz-options">
    <p>第 {index + 1} / {points.length} 题 · 根据描述选择结构</p>
    <strong>{target.detail}</strong>
    {choices.map(point => <button key={point.id} disabled={!!choice} onClick={() => {
      setChoice(point.id);
      if (point.id === target.id) setScore(n => n + 1);
    }}>{point.label}</button>)}
    {choice && <>
      <p role="status">{choice === target.id ? "正确" : "正确答案是" } · {target.label}</p>
      {picked && picked.id !== target.id && <p>你选了{picked.label}。{picked.detail}。</p>}
      <button onClick={() => { setChoice(""); setIndex(n => n + 1); }}>
        {index === points.length - 1 ? "查看成绩" : "下一题"}
      </button>
    </>}
  </div>;
}
