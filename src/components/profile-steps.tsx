"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";

/** Langkah profil. Pada layar sempit daftar dapat digulir, jadi langkah aktif dibawa ke pandangan. */
export function Steps({ items }: { items: { href: string; title: string; current: boolean; done: boolean }[] }) {
  const nav = useRef<HTMLElement>(null), at = items.findIndex((x) => x.current);
  useEffect(() => { const n = nav.current, a = n?.querySelector<HTMLElement>('[aria-current="step"]'); if (n && a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.clientWidth) / 2; }, [at]);
  return <nav ref={nav} aria-label="Langkah profil" className="steps relative mb-8">{items.map((x, i) => <Link key={x.href} href={x.href} aria-current={x.current ? "step" : undefined} data-done={x.done}>{i + 1}. {x.title}</Link>)}</nav>;
}
