import { respond } from "@/lib/http";
import { loadAppData } from "@/lib/store";

export const dynamic = "force-dynamic";
export const GET = () => respond(loadAppData);
