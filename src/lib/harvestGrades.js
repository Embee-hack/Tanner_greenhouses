export const HARVEST_GRADE_ENTITY = "HarvestGrade";

export const DEFAULT_HARVEST_GRADES = [
  { key: "grade_a", name: "Grade A", sort_order: 10 },
  { key: "grade_b", name: "Grade B", sort_order: 20 },
  { key: "grade_c", name: "Grade C", sort_order: 30 },
  { key: "grade_d", name: "Grade D", sort_order: 40 },
  { key: "grade_e", name: "Grade E", sort_order: 50 },
];

export const DEFAULT_GRADE_KEYS = new Set(DEFAULT_HARVEST_GRADES.map((item) => item.key));

// Records created before the grade catalog existed store flat grade_a/b/c columns.
const LEGACY_GRADE_FIELDS = {
  grade_a: { harvested: "grade_a_kg", sold: "grade_a_sold_kg", price: "grade_a_price_per_kg" },
  grade_b: { harvested: "grade_b_kg", sold: "grade_b_sold_kg", price: "grade_b_price_per_kg" },
  grade_c: { harvested: "grade_c_kg", sold: "grade_c_sold_kg", price: "grade_c_price_per_kg" },
};

export const LEGACY_GRADE_KEYS = Object.keys(LEGACY_GRADE_FIELDS);

export const toNumber = (value) => parseFloat(value) || 0;

const round2 = (value) => parseFloat((value || 0).toFixed(2));

export const normalizeGradeKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

export const gradeLabelFromKey = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

export const legacyGradeFields = (key) => LEGACY_GRADE_FIELDS[key] || null;

const byOrderThenName = (a, b) =>
  (a.sort_order ?? 1000) - (b.sort_order ?? 1000) || String(a.name).localeCompare(String(b.name));

export const toCatalogGrade = (raw) => {
  const key = normalizeGradeKey(raw?.key || raw?.name);
  if (!key) return null;
  const sortOrder = Number(raw?.sort_order);
  return {
    id: raw?.id,
    key,
    name: String(raw?.name || gradeLabelFromKey(key)).trim(),
    sort_order: Number.isFinite(sortOrder) ? sortOrder : null,
    status: raw?.status === "inactive" ? "inactive" : "active",
  };
};

/** Built-in grades merged with the saved catalog. Catalog rows override built-ins by key. */
export const buildGradeOptions = (catalog = []) => {
  const optionsMap = new Map(
    DEFAULT_HARVEST_GRADES.map((item) => [item.key, { ...item, status: "active", builtIn: true }])
  );

  catalog
    .map(toCatalogGrade)
    .filter(Boolean)
    .forEach((grade) => {
      const existing = optionsMap.get(grade.key);
      optionsMap.set(grade.key, {
        id: grade.id,
        key: grade.key,
        name: grade.name || existing?.name || gradeLabelFromKey(grade.key),
        sort_order: grade.sort_order ?? existing?.sort_order ?? 1000,
        status: grade.status,
        builtIn: DEFAULT_GRADE_KEYS.has(grade.key),
      });
    });

  return Array.from(optionsMap.values()).sort(byOrderThenName);
};

export const getActiveGrades = (catalog = []) =>
  buildGradeOptions(catalog).filter((grade) => grade.status !== "inactive");

export const nextGradeSortOrder = (options = []) =>
  options.reduce((max, grade) => Math.max(max, grade.sort_order ?? 0), 0) + 10;

const toGradeLine = (key, label, harvested, sold, price) => ({
  key,
  label: label || gradeLabelFromKey(key),
  harvested_kg: round2(harvested),
  sold_kg: round2(sold),
  price_per_kg: round2(price),
  revenue: round2(sold * price),
});

/** Grade rows for a harvest record, from grade_lines when present and legacy columns otherwise. */
export const getGradeLines = (record) => {
  if (Array.isArray(record?.grade_lines)) {
    return record.grade_lines
      .map((line) => {
        const key = normalizeGradeKey(line?.key || line?.label || line?.grade);
        if (!key) return null;
        return toGradeLine(
          key,
          line?.label || line?.grade,
          toNumber(line?.harvested_kg),
          toNumber(line?.sold_kg),
          toNumber(line?.price_per_kg)
        );
      })
      .filter(Boolean);
  }

  return LEGACY_GRADE_KEYS.map((key) => {
    const fields = LEGACY_GRADE_FIELDS[key];
    return toGradeLine(
      key,
      gradeLabelFromKey(key),
      toNumber(record?.[fields.harvested]),
      toNumber(record?.[fields.sold]),
      toNumber(record?.[fields.price])
    );
  }).filter((line) => line.harvested_kg || line.sold_kg || line.price_per_kg);
};

export const sumGradeLines = (lines = []) => {
  const totals = lines.reduce(
    (acc, line) => ({
      harvested: acc.harvested + toNumber(line.harvested_kg),
      sold: acc.sold + toNumber(line.sold_kg),
      revenue: acc.revenue + toNumber(line.sold_kg) * toNumber(line.price_per_kg),
    }),
    { harvested: 0, sold: 0, revenue: 0 }
  );

  return {
    harvested: round2(totals.harvested),
    sold: round2(totals.sold),
    revenue: round2(totals.revenue),
  };
};

export const getHarvestTotals = (record) => sumGradeLines(getGradeLines(record));

/** Keeps grade_a/b/c columns in sync so older reports and records stay readable. */
export const buildLegacyGradeFields = (lines = []) => {
  const byKey = new Map(lines.map((line) => [line.key, line]));
  const fields = {};

  LEGACY_GRADE_KEYS.forEach((key) => {
    const names = LEGACY_GRADE_FIELDS[key];
    const line = byKey.get(key);
    fields[names.harvested] = toNumber(line?.harvested_kg);
    fields[names.sold] = toNumber(line?.sold_kg);
    fields[names.price] = toNumber(line?.price_per_kg);
  });

  return fields;
};
