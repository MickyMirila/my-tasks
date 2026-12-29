import { readBody, readId, respond } from "@/lib/http";
import { deleteSpace, updateSpace } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = (req: Request, { params }: Ctx) =>
  respond(async () => updateSpace(readId((await params).id), await readBody(req)));

export const DELETE = (_: Request, { params }: Ctx) =>
  respond(async () => {
    await deleteSpace(readId((await params).id));
  });
