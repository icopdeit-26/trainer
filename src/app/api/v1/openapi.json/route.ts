import { openApi } from "@/lib/openapi";
export const GET = () => Response.json(openApi(), { headers: { "Cache-Control": "public, max-age=300" } });
