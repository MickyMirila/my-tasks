// Adds sample data to an empty database: npm run db:seed
import { existsSync } from "node:fs";
import { addDays, today } from "../lib/dates";
import { closeDb, db } from "../lib/db";
import type { Priority, Status } from "../lib/domain";
import { createSpace, createTask, listSpaces } from "../lib/store";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

type Sample = [title: string, priority: Priority, dueInDays: number | null, status?: Status, notes?: string];

const spaces: { name: string; color: string; view: string; tasks: Sample[] }[] = [
  {
    name: "בית", color: "#0f8a6d", view: "todo",
    tasks: [
      ["לשלם ארנונה", "urgent", 0, "new", "אפשר באתר העירייה, צריך מספר נכס"],
      ["לתקן את הברז במטבח", "high", -2],
      ["לקבוע תור לרופא שיניים", "medium", 5],
      ["לקנות מתנה ליום ההולדת של נועה", "medium", 3],
      ["לסדר את המחסן", "low", null],
      ["להחליף נורה במסדרון", "low", -1, "done"],
    ],
  },
  {
    name: "עבודה", color: "#2563c9", view: "kanban",
    tasks: [
      ["לשלוח הצעת מחיר ללקוח", "urgent", -1, "in_progress", "לוודא שהתמחור החדש מעודכן"],
      ["להכין מצגת לישיבת הנהלה", "high", 1, "in_progress"],
      ["לעבור על חוזה הספק", "high", 0],
      ["לעדכן את תוכנית העבודה הרבעונית", "medium", 6],
      ["לתאם ראיון עם מועמדת", "medium", 2, "paused", "מחכים לתשובה ממשאבי אנוש"],
      ["לסכם את פגישת הצוות", "low", -1, "done"],
    ],
  },
  {
    name: "לימודים", color: "#8b46c1", view: "calendar",
    tasks: [
      ["להגיש תרגיל בסטטיסטיקה", "urgent", 1, "in_progress"],
      ["לקרוא פרק 4 לקורס פסיכולוגיה", "medium", -3],
      ["להתכונן למבחן באנגלית", "high", 4],
      ["להירשם לסמינר", "low", 8],
      ["לסכם את ההרצאה האחרונה", "medium", -2, "done"],
      ["להגיש עבודת אמצע", "high", -13, "done"],
    ],
  },
];

if ((await listSpaces()).length) {
  console.log("The database already has spaces, nothing was added.");
} else {
  const now = today();
  for (const { tasks, ...space } of spaces) {
    const { id } = await createSpace(space);
    for (const [title, priority, due, status = "new", notes = ""] of tasks) {
      const task = await createTask({ space_id: id, title, priority, status, notes, due_date: due === null ? null : addDays(now, due) });
      // Finished samples were closed on their due date, not at the moment of seeding.
      if (status === "done") await db.query("UPDATE mytasks_tasks SET completed_at = due_date + time '12:00' WHERE id = $1", [task.id]);
    }
  }
  const [{ n }] = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM mytasks_tasks");
  console.log(`Added ${spaces.length} spaces and ${n} tasks.`);
}
await closeDb();
