import { readBody, respond } from "@/lib/http";
import { setHiddenSpaces } from "@/lib/store";

export const PUT = (req: Request) => respond(async () => setHiddenSpaces((await readBody(req)).hiddenSpaceIds));
