import type { UiDictionary } from "../types";

export const ui: UiDictionary = {
  meta: {
    title: "人体解剖工作室 — 像艺术家一样学解剖",
    description:
      "在互动解剖工作室中探索三维器官——心脏、脑、肺、肝、肾、眼、肠、胰腺与皮肤。",
    ogTitle: "人体解剖工作室 — 像艺术家一样学解剖",
    ogDescription: "通过互动式三维模型学习人体解剖学。",
    imageAlt: "一颗悬浮于基座之上的解剖学心脏标本，旁边是 人体解剖工作室 字标",
  },
  brand: { tagline: "像艺术家一样学解剖", home: "人体解剖工作室 首页" },
  nav: { explore: "探索", systems: "系统", lessons: "课程", library: "资料库", notes: "临床要点" },
  search: { placeholder: "搜索器官、系统或结构…" },
  profile: { open: "打开学习者档案" },
  language: { label: "语言", choose: "选择语言" },
  library: {
    title: "器官库", open: "打开器官库", close: "关闭器官库",
    saved: "已收藏的器官", viewAll: "查看全部器官",
    quoteLine1: "学习", quoteLine2: "从好奇心开始。", quoteSign: "继续探索吧！",
  },
  tools: {
    label: "三维查看器工具", rotate: "旋转", zoom: "放大", isolate: "底座",
    section: "裁切", layers: "线框", compare: "对比", reset: "重置",
  },
  viewer: {
    loadError: "模型加载失败，请检查网络后刷新页面。",
    title: "{organ}互动查看器",
    canvas: "可交互的三维解剖模型。拖动旋转，双指捏合或滚轮缩放，点击圆点可阅读该结构的说明。",
    tip: "提示", tipDrag: "拖动以旋转", tipScroll: "双指捏合或滚轮缩放",
    tipClick: "圆点表示大致区域",
    loading: "正在准备{organ}", autoRotate: "自动旋转",
    caption: "三维标本 · 区域示意", structures: "本标本中的结构",
  },
  info: {
    kicker: "{organ}", keyFacts: "成人解剖概要（数值为参考）", size: "大小", weight: "参考重量", daily: "要点",
    location: "位置", bloodSupply: "血液供应", function: "功能",
    medical: "医学意义", didYouKnow: "你知道吗", viewLesson: "查看结构讲解",
    animate: "动画", quiz: "测验", compare: "对比",
  },
  compare: {
    title: "器官对比", comparing: "正在对比", reference: "参照",
    primaryRole: "主要作用", scale: "大小", vs: "对比", close: "关闭对比",
  },
  cards: {
    resources: "{organ}学习资源",
    microscopic: "显微视图", compareOrgans: "器官对比", functionAnimation: "动态示意",
    clinicalNotes: "临床要点", whereItWorks: "解剖位置", commonConditions: "相关疾病与临床问题",
    exploreTissue: "探索组织", openComparison: "打开对比", playAnimation: "查看动态示意",
    seeAll: "查看全部", seeSystem: "查看该系统",
    playAria: "播放{organ}的动态示意", systemAria: "查看{organ}在人体中的位置",
  },
  quiz: {
    start: "开始标注测验", find: "找出", progress: "第 {current} / {total} 题",
    correct: "正确", wrong: "还差一点", reveal: "那是{label}", answer: "{label}以绿色标出",
    done: "测验结束", score: "答对 {score} / {total}", retry: "再试一次",
    exit: "退出测验", hint: "在模型上点击对应的圆点",
  },
  modal: {
    guided: "引导式探索", close: "关闭", continueExploring: "继续探索",
    quizTitle: "{organ}快速测验", motionTitle: "{organ}动态示意",
    bodyTitle: "人体中的{organ}", insideTitle: "{organ}结构讲解",
    quizPrompt: "以下哪种说法最能描述{organ}？",
    quizA: "它在维持身体运转中承担特定的专门作用",
    quizB: "它完全独立运作",
    quizC: "它只在睡眠时活动",
    lessonBody:
      "结合模型复习结构与功能。圆点仅作区域示意，内部结构请结合教材的切面图学习。",
    systemIntro: "{location}。追踪{organ}如何与身体其余部分相连。",
    system: "系统", primaryRole: "主要作用", bloodSupply: "血液供应",
  },
};
