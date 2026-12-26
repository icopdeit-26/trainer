import { inArray } from "drizzle-orm";
import { trainerAssignments } from "@/db/schema";
import { asActor } from "@/lib/auth";
import { apiActor, deny, fileResponse } from "@/lib/http";
import { addDays } from "@/lib/labels";

const esc = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n"), d = (x: string) => x.replaceAll("-", "");
export async function GET() {
  const actor = await apiActor();
  if (actor instanceof Response) return actor;
  if (!actor.trainerId) return deny();
  const rows = await asActor(actor, (db) => db.select().from(trainerAssignments).where(inArray(trainerAssignments.status, ["accepted", "confirmed"])));
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RTI Institute//RTI-ATMS//ID", ...rows.flatMap((r) => ["BEGIN:VEVENT", `UID:${r.id}@trainer.rtiinstitute.id`, `DTSTAMP:${r.updatedAt.toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;VALUE=DATE:${d(r.startsOn)}`, `DTEND;VALUE=DATE:${d(addDays(r.endsOn, 1))}`, `SUMMARY:${esc(r.title)}`, ...(r.location ? [`LOCATION:${esc(r.location)}`] : []), `STATUS:${r.status === "confirmed" ? "CONFIRMED" : "TENTATIVE"}`, "END:VEVENT"]), "END:VCALENDAR", ""];
  return fileResponse(Buffer.from(lines.join("\r\n")), "penugasan-rti.ics", "text/calendar; charset=utf-8");
}
