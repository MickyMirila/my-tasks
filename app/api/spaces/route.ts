import { readBody, respond } from "@/lib/http";
import { createSpace } from "@/lib/store";

export const POST = (req: Request) => respond(async () => createSpace(await readBody(req)));
