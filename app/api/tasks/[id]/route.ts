import { readBody, readId, respond } from "@/lib/http";
import { UserError, deleteTasks, parseTaskPatch, updateTasks } from "@/lib/store";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = (req: Request, { params }: Ctx) =>
  respond(async () => {
    const [task] = await updateTasks([readId((await params).id)], parseTaskPatch(await readBody(req)));
    if (!task) throw new UserError("המשימה לא נמצאה", 404);
    return task;
  });

export const DELETE = (_: Request, { params }: Ctx) =>
  respond(async () => ({ deleted: await deleteTasks([readId((await params).id)]) }));
