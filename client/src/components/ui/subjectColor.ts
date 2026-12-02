// each subject keeps one dot colour on every screen (Brand & UI); full class names so Tailwind sees them.
// no sage ("done") and no ember ("actual time" and the main action); the name is always shown, so a 5th subject may repeat
const DOTS = ["bg-indigo", "bg-teal", "bg-plum", "bg-gold"];

// subject id → its place in the user's list; filled by AppLayout from GET /subjects
const order = new Map<string, number>();

// oldest first, so adding a subject never changes the colours of the ones you already have
export function setSubjectOrder(idsOldestFirst: string[]) {
  order.clear();
  idsOldestFirst.forEach((id, i) => order.set(id, i));
}

// a hash of the id collided too often (3 of 4 subjects got one colour), so colours go by position instead
export function subjectDot(subjectId: string) {
  // a new subject, or a friend's subject in the feed, takes the next colour for the rest of the visit
  if (!order.has(subjectId)) order.set(subjectId, order.size);
  return DOTS[order.get(subjectId)! % DOTS.length];
}
