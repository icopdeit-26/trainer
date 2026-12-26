import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Db } from "@/db/client";
import { attempt, str, type FormState } from "./action";
import { asActor, authEvidence, requirePerm, requireTrainer, type Actor } from "./auth";
import { UserError } from "./errors";
import type { Permission } from "./rbac";
import { clientIpHash, limitOrThrow } from "./rate-limit";
import { isId } from "./records";

export type TrainerActor = Actor & { trainerId: string };
export const uid = (f: FormData, name = "id") => { const v = str(f, name); if (!isId(v)) throw new UserError("Data tidak valid. Muat ulang halaman."); return v; };
export const opt = (f: FormData, name: string) => str(f, name).slice(0, 4000) || null;
export const rupiah = (f: FormData, name: string) => Number(str(f, name).replace(/\D/g, "") || 0);
type Go = { go: string };
/** Pindah halaman setelah transaksi tersimpan. redirect() dari Next.js melempar galat, jadi memanggilnya di dalam transaksi akan membatalkan penyimpanan. */
export const go = (path: string): Go => ({ go: path });
type Out = Promise<FormState | Go | string | void>;
const done = (r: FormState | Go | string | void): FormState => { revalidatePath("/", "layout"); if (r && typeof r === "object" && "go" in r) redirect(r.go); return typeof r === "string" ? { ok: r } : (r ?? { ok: "Tersimpan." }); };
/** Pola tunggal aksi staf: izin diperiksa di server, lalu transaksi berjalan di bawah RLS milik pelaku. */
export const staff = (perm: Permission | Permission[], run: (db: Db, a: Actor, f: FormData) => Out) => async (_: FormState, f: FormData): Promise<FormState> => attempt(async () => { const a = await requirePerm(...[perm].flat()); return done(await asActor(a, (db) => run(db, a, f))); });
/** Untuk langkah yang membuka transaksinya sendiri, misalnya panggilan ke Claude. */
export const staffOpen = (perm: Permission | Permission[], run: (a: Actor, f: FormData) => Out) => async (_: FormState, f: FormData): Promise<FormState> => attempt(async () => done(await run(await requirePerm(...[perm].flat()), f)));
export const trainer = (run: (db: Db, a: TrainerActor, f: FormData, evidence: Record<string, unknown>) => Out) => async (_: FormState, f: FormData): Promise<FormState> => attempt(async () => { const a = await requireTrainer(), ip = await clientIpHash(); await limitOrThrow("portal", a.userId, 240, 600); return done(await asActor(a, (db) => run(db, a, f, authEvidence(a, ip)))); });
export const trainerOpen = (run: (a: TrainerActor, f: FormData) => Out) => async (_: FormState, f: FormData): Promise<FormState> => attempt(async () => done(await run(await requireTrainer(), f)));
