import { resolvePending } from "@/lib/agent";
import { readBody, respond } from "@/lib/http";

export const POST = (req: Request) =>
  respond(async () => {
    const { id, approve } = await readBody(req);
    return resolvePending(id, approve === true);
  });
