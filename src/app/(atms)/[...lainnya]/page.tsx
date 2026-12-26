import { notFound } from "next/navigation";

/** Situs ini punya dua layout utama, jadi alamat yang tidak dikenal diarahkan ke halaman 404 dari sini. */
export default function Unknown() { notFound(); }
