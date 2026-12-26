import { emptyDraft, LAST_STEP, type Draft } from "./registration.ts";

/**
 * Isian disimpan di browser pendaftar saja, supaya bisa dilanjutkan tanpa akun.
 * Persetujuan tidak ikut disimpan karena harus diberikan saat mengirim.
 */
const DRAFT_KEY = "rti-trainer-isian-v1";
const ATTEMPT_KEY = "rti-trainer-kiriman-v1";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export interface SavedDraft { draft: Draft; step: number; cvName: string; savedAt: number }

/** Mengambil hanya kolom yang dikenal dan bertipe benar, supaya simpanan lama atau rusak tidak menggagalkan form. */
export function restoreDraft(value: unknown): Draft {
  const base = emptyDraft();
  if (typeof value !== "object" || value === null) return base;
  const input = value as Record<string, unknown>;
  const result = { ...base } as Record<string, unknown>;
  for (const [key, fallback] of Object.entries(base)) {
    const saved = input[key];
    if (Array.isArray(fallback)) {
      if (!Array.isArray(saved)) continue;
      const shape = ({ positions: base.positions[0], teachings: base.teachings[0], certificates: { name: "", issuer: "", month: "", year: "", lifetime: false } } as Record<string, object>)[key];
      const rows = shape
        ? saved.filter((row) => typeof row === "object" && row !== null)
            .map((row) => Object.fromEntries(Object.entries(shape).map(([field, empty]) => [field, typeof row[field] === typeof empty ? row[field] : empty])))
        : saved.filter((item) => typeof item === "string");
      result[key] = rows.length || key === "certificates" || !shape ? rows.slice(0, 20) : fallback;
    } else if (typeof saved === typeof fallback) result[key] = saved;
  }
  return result as unknown as Draft;
}

export function loadDraft(now = Date.now()): SavedDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<SavedDraft>;
    if (typeof saved.savedAt !== "number" || now - saved.savedAt > MAX_AGE_MS) {
      clearDraft();
      return null;
    }
    const step = Number.isInteger(saved.step) ? Math.min(Math.max(saved.step!, 1), LAST_STEP) : 1;
    return { draft: restoreDraft(saved.draft), step, cvName: typeof saved.cvName === "string" ? saved.cvName : "", savedAt: saved.savedAt };
  } catch {
    return null;
  }
}

export function saveDraft(value: Omit<SavedDraft, "savedAt">): boolean {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...value, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
    window.localStorage.removeItem(ATTEMPT_KEY);
  } catch {
    // Penyimpanan browser dimatikan, jadi tidak ada yang perlu dihapus.
  }
}

/** Kunci yang sama untuk isi yang sama, supaya mencoba lagi setelah koneksi putus tidak mendaftar dua kali. */
export function submissionKey(content: string): string {
  try {
    const saved = JSON.parse(window.localStorage.getItem(ATTEMPT_KEY) ?? "null") as { content?: string; key?: string } | null;
    if (saved?.content === content && saved.key) return saved.key;
    const key = crypto.randomUUID();
    window.localStorage.setItem(ATTEMPT_KEY, JSON.stringify({ content, key }));
    return key;
  } catch {
    return crypto.randomUUID();
  }
}
