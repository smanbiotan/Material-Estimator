// SAMPLE DATA – not current market prices.
// Fictional suppliers and illustrative prices used only so the app is demoable.

export const SAMPLE_LABEL = "Sample data – not current market prices";

export interface SampleMaterial {
  code: string;
  name: string;
  unit: string;
  category: "concrete" | "rebar" | "masonry" | "tiles" | "paint" | "roofing" | "ceiling" | "other";
  countable: boolean;
  /** [supplier index, price in centavos] — supplier 0 = Sample Supplier A, 1 = B */
  prices: { supplier: 0 | 1; centavos: number; monthsAgo: number }[];
}

export const SAMPLE_SUPPLIERS = [
  { name: "Sample Supplier A", contact: "(fictional) 0900-000-0000", address: "Sample City", notes: SAMPLE_LABEL },
  { name: "Sample Supplier B", contact: "(fictional) 0900-000-0001", address: "Sample Town", notes: SAMPLE_LABEL },
];

export const SAMPLE_MATERIALS: SampleMaterial[] = [
  { code: "cement-40kg", name: "Portland cement, 40 kg bag", unit: "bag", category: "concrete", countable: true,
    prices: [{ supplier: 0, centavos: 24500, monthsAgo: 6 }, { supplier: 0, centavos: 26000, monthsAgo: 1 }] },
  { code: "sand", name: "Washed sand", unit: "m³", category: "concrete", countable: false,
    prices: [{ supplier: 1, centavos: 120000, monthsAgo: 3 }] },
  { code: "gravel-3/4", name: "Crushed gravel, 3/4\"", unit: "m³", category: "concrete", countable: false,
    prices: [{ supplier: 1, centavos: 140000, monthsAgo: 3 }] },
  { code: "rebar-10mm-6m", name: "Deformed bar 10 mm × 6.0 m", unit: "pc", category: "rebar", countable: true,
    prices: [{ supplier: 0, centavos: 19500, monthsAgo: 2 }] },
  { code: "rebar-12mm-6m", name: "Deformed bar 12 mm × 6.0 m", unit: "pc", category: "rebar", countable: true,
    prices: [{ supplier: 0, centavos: 28000, monthsAgo: 2 }] },
  { code: "rebar-16mm-6m", name: "Deformed bar 16 mm × 6.0 m", unit: "pc", category: "rebar", countable: true,
    prices: [{ supplier: 0, centavos: 49500, monthsAgo: 2 }] },
  { code: "rebar-12mm-9m", name: "Deformed bar 12 mm × 9.0 m", unit: "pc", category: "rebar", countable: true,
    prices: [{ supplier: 1, centavos: 42000, monthsAgo: 2 }] },
  { code: "chb-4in", name: "Concrete hollow block 4\"", unit: "pc", category: "masonry", countable: true,
    prices: [{ supplier: 1, centavos: 1400, monthsAgo: 4 }, { supplier: 1, centavos: 1500, monthsAgo: 1 }] },
  { code: "tile-60x60", name: "Floor tile 60 × 60 cm", unit: "pc", category: "tiles", countable: true,
    prices: [{ supplier: 0, centavos: 9500, monthsAgo: 2 }] },
  { code: "tile-30x30", name: "Floor tile 30 × 30 cm", unit: "pc", category: "tiles", countable: true,
    prices: [{ supplier: 0, centavos: 2800, monthsAgo: 2 }] },
  { code: "paint-latex", name: "Acrylic latex paint", unit: "L", category: "paint", countable: false,
    prices: [{ supplier: 1, centavos: 22000, monthsAgo: 2 }] },
  { code: "gravel-fill", name: "Gravel fill / bedding", unit: "m³", category: "concrete", countable: false,
    prices: [{ supplier: 1, centavos: 95000, monthsAgo: 2 }] },
  { code: "tile-60x30", name: "Wall tile 60 × 30 cm", unit: "pc", category: "tiles", countable: true,
    prices: [{ supplier: 0, centavos: 6500, monthsAgo: 2 }] },
  { code: "roof-sheet-2.44m", name: "Corrugated roofing sheet 0.4 mm × 2.44 m", unit: "pc", category: "roofing", countable: true,
    prices: [{ supplier: 0, centavos: 42000, monthsAgo: 2 }] },
  { code: "roof-sheet-3.05m", name: "Corrugated roofing sheet 0.4 mm × 3.05 m", unit: "pc", category: "roofing", countable: true,
    prices: [{ supplier: 0, centavos: 52500, monthsAgo: 2 }] },
  { code: "roof-sheet-3.66m", name: "Corrugated roofing sheet 0.4 mm × 3.66 m", unit: "pc", category: "roofing", countable: true,
    prices: [{ supplier: 0, centavos: 63000, monthsAgo: 2 }] },
  { code: "ceiling-board-1.22x2.44", name: "Gypsum ceiling board 1.22 × 2.44 m", unit: "pc", category: "ceiling", countable: true,
    prices: [{ supplier: 1, centavos: 38000, monthsAgo: 2 }] },
];

/** Sample two-storey residential project covering every work item type. */
export const SAMPLE_PROJECT = {
  name: "Sample Two-Storey Residence",
  location: "Sample City (fictional)",
  description: `Demo project. ${SAMPLE_LABEL}.`,
  globalWastageBp: null as number | null,
  globalMarkupBp: 1000,
  globalEscalationBp: 300,
  contingencyBp: 500,
  workItems: [
    { type: "concrete-footing", name: "Isolated footings F1", category: "Concrete Works",
      params: { lengthM: 1.2, widthM: 1.2, thicknessM: 0.3, count: 9, concreteClass: "A" } },
    { type: "concrete-column", name: "Columns C1 (GF + 2F)", category: "Concrete Works",
      params: { widthM: 0.3, depthM: 0.3, heightM: 6.0, count: 9, concreteClass: "A" } },
    { type: "concrete-beam", name: "2F beams B1", category: "Concrete Works",
      params: { lengthM: 4.0, widthM: 0.25, depthM: 0.4, count: 12, concreteClass: "A" } },
    { type: "concrete-slab", name: "2F suspended slab", category: "Concrete Works",
      params: { lengthM: 8.0, widthM: 8.0, thicknessM: 0.125, count: 1, concreteClass: "A" } },
    { type: "rebar", name: "Column main bars 16 mm", category: "Rebar Works",
      params: { diameterMm: 16, totalLengthM: 260, barLengthM: 6.0 } },
    { type: "rebar", name: "Slab bars 12 mm", category: "Rebar Works",
      params: { diameterMm: 12, totalLengthM: 420, barLengthM: 6.0 } },
    { type: "chb-wall", name: "GF exterior walls", category: "Masonry Works",
      params: { lengthM: 32, heightM: 3.0, openingsM2: 8, rebarDiameterMm: 10, barLengthM: 6.0 } },
    { type: "floor-tile", name: "GF floor tiles", category: "Tile Works",
      params: { areaM2: 60, tileLengthCm: 60, tileWidthCm: 60 } },
    { type: "paint", name: "Interior walls, 2 coats", category: "Painting Works",
      params: { areaM2: 180, coats: 2 } },
  ],
};
