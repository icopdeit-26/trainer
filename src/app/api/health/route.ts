export const dynamic = "force-dynamic";
/** Proses hidup. Pemeriksaan database ada di /api/ready. */
export const GET = () => Response.json({ status: "ok", service: "rti-atms" }, { headers: { "Cache-Control": "no-store" } });
