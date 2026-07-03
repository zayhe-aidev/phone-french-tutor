import { loadCourse } from "../curriculum/loadCourse.js";
import { planTutorTurn } from "../tutor/responsePlanner.js";

// Simulate a short call: each arg is one learner turn, walked through the course.
// Usage: npm run demo -- "bonjour" "je m'appelle Marie" "j'habite à Londres"
const turns = process.argv.slice(2).filter(Boolean);
const inputs = turns.length ? turns : ["bonjour", "je m'appelle Marie", "i don't understand"];

const course = await loadCourse();
let state = { learnerLevel: "beginner" };

for (const input of inputs) {
  const turn = await planTutorTurn({ input, course, state });
  console.log(`\n🗣  ${input}`);
  console.log(`🎓 [L${turn.lesson.id}/${turn.phase}] ${turn.response}`);
  state = turn.nextState;
}
