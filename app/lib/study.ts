import type { Organ, Hotspot } from "../i18n/merge";
import type { OrganId } from "./anatomy-data";

const leeds = "https://histology.leeds.ac.uk/home/";
export const tissueGuide: Record<OrganId, [string, string]> = {
  heart: ["沿着粉红色肌纤维观察分支，再找位于细胞中央的深色细胞核。", "https://www.histologyguide.com/EM-view/EM-137-cardiac-muscle/04-photo-1.html"],
  brain: ["找出胞体呈三角形的锥体细胞，沿胞体伸出的突起观察它们的走向。", "https://histologyguide.com/EM-view/PN-001-cerebral-cortex/06-photo-1.html"],
  lungs: ["先找大小不一的肺泡腔，再看相邻肺泡之间薄薄的肺泡隔。", leeds + "respiratory/alveoli/"],
  liver: ["先找肝小叶中央的中央静脉，再向外观察呈放射状排列的肝细胞板。", leeds + "digestive/liver_hepatocyte/"],
  kidneys: ["找出较大的圆形肾小体，再比较周围有管腔的肾小管断面。", leeds + "urinary/nephron/"],
  eyeball: ["从一侧向另一侧观察，比较细胞核排列密集的深色带和较浅的区域。", "https://www.histologyguide.com/slideview/MHS-302-eye/20-slide-1.html?page=2"],
  intestine: ["沿黏膜表面找出伸向肠腔的指状绒毛，想一想这些突起怎样扩大吸收面积。", leeds + "digestive/small_intestine/"],
  pancreas: ["先找中央较浅的胰岛，再找周围较深的腺泡。胰岛分泌激素，腺泡分泌消化酶。", leeds + "digestive/pancreas/"],
  skin: ["从表面向深部观察，找出表皮与下方真皮之间起伏的交界。", leeds + "skin/skin_layers/"],
};

export function searchOrgan(item: Organ, term: string, locale: string) {
  const has = (s: string) => s.toLocaleLowerCase(locale).includes(term);
  if (has(item.name) || has(item.system)) return { reason: "", modal: null };
  const labels = item.hotspots.filter(h => has(h.label));
  if (labels.length) return { reason: labels.map(h => h.label).join("、"), modal: "lesson" } as const;
  if (locale !== "zh") return null;
  if (has(item.tissue)) return { reason: "组织 · " + item.tissue, modal: "tissue" } as const;
  const point = item.hotspots.find(h => has(h.detail));
  if (point) return { reason: "讲解含“" + term + "”", modal: "lesson" } as const;
  const disease = item.conditions.filter(has);
  if (disease.length) return { reason: "临床 · " + disease.join("、"), modal: "clinical" } as const;
  const facts = [
    ["功能", item.function], ["位置", item.location], ["血液供应", item.bloodSupply],
    ["要点", item.dailyFact], ["医学意义", item.medical], ["简介", item.description],
    ["知识点", item.funFact], ["组织观察", tissueGuide[item.id][0]],
  ].filter(([, value]) => has(value));
  return facts.length ? { reason: facts[0][0] + " · " + term, modal: "lesson", facts } as const : null;
}

export function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function newRound(points: Hotspot[]) {
  return shuffle(points).map(target => ({ target, choices: shuffle(points) }));
}

export const anatomyReference: Record<OrganId, [string, string]> = {
  heart: ["心脏大小与重量", "https://pmc.ncbi.nlm.nih.gov/articles/PMC5075360/"],
  brain: ["脑的尺寸与重量", "https://faculty.washington.edu/chudler/facts.html"],
  lungs: ["肺的大小与呼吸", "https://my.clevelandclinic.org/health/body/8960-lungs"],
  liver: ["肝脏超声测量", "https://pubmed.ncbi.nlm.nih.gov/14620885/"],
  kidneys: ["肾脏超声测量", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6656660/"],
  eyeball: ["眼球直径", "https://bionumbers.hms.harvard.edu/bionumber.aspx?id=109680&s=n&v=0"],
  intestine: ["小肠长度与结构", "https://www.ncbi.nlm.nih.gov/books/NBK459366/"],
  pancreas: ["胰腺形态与结构", "https://pmc.ncbi.nlm.nih.gov/articles/PMC11591934/"],
  skin: ["皮肤面积与功能", "https://www.ncbi.nlm.nih.gov/books/NBK279255/"],
};
