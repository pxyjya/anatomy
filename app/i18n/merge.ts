import { organStructures, type HotspotStructure, type OrganId, type OrganStructure } from "../lib/anatomy-data";
import type { OrganContent, OrganContentDictionary } from "./types";

/** Structure joined with the active locale's prose. Components consume this
 *  shape, so they never need to know a translation layer exists. */
export type Hotspot = HotspotStructure & { label: string; detail: string };
export type Organ = Omit<OrganStructure, "hotspots"> & Omit<OrganContent, "hotspots"> & { hotspots: Hotspot[] };

// Only expose additional anchors where the corresponding lesson is translated.
const additionalRegions: Partial<Record<OrganId, HotspotStructure[]>> = {
  kidneys: [
    { id: "hilum", ta: "Hilum renale", position: [0.863, 0.138, 0.283], color: "#ee7c6a" },
  ],
  intestine: [
    { id: "small-bowel", ta: "Intestinum tenue", position: [-0.087, 0.287, 0.631], color: "#ee7c6a" },
    { id: "appendix", ta: "Appendix vermiformis", position: [-1.012, -0.637, 0.276], color: "#7fa88a" },
  ],
};

export function buildOrgans(content: OrganContentDictionary): Organ[] {
  return organStructures.map((structure) => {
    const prose = content[structure.id];
    const extra = additionalRegions[structure.id]?.filter(point => prose.hotspots[point.id]) ?? [];
    return {
      ...structure,
      ...prose,
      hotspots: [...structure.hotspots, ...extra].map((hotspot) => ({
        ...hotspot,
        // Fall back to the Latin term if a locale has not translated this
        // structure yet — never render an empty label.
        label: prose.hotspots[hotspot.id]?.label ?? hotspot.ta,
        detail: prose.hotspots[hotspot.id]?.detail ?? "",
      })),
    };
  });
}

export function indexOrgans(organs: Organ[]): Record<OrganId, Organ> {
  return Object.fromEntries(organs.map((organ) => [organ.id, organ])) as Record<OrganId, Organ>;
}
