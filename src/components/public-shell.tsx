import Link from "next/link";
import { Brand } from "./ui";

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-10"><Link href="/trainer"><Brand /></Link><Link className="btn btn-line btn-sm" href="/masuk">Masuk</Link></header>
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
export const PublicFooter = () => <footer className="border-t border-line bg-wash px-5 py-8 text-sm text-muted sm:px-10"><div className="flex flex-wrap justify-between gap-4"><p>PT Riset Teknologi Indonesia, RTI Institute<br />People • Competency • Performance</p><p className="flex gap-5"><a className="py-1 hover:underline" href="https://rtiinstitute.id">rtiinstitute.id</a><Link className="py-1 hover:underline" href="/privasi">Privasi</Link></p></div></footer>;
