import { readBody, respond } from "@/lib/http";
import { createTask, parseNewTask } from "@/lib/store";

export const POST = (req: Request) => respond(async () => createTask(parseNewTask(await readBody(req))));
