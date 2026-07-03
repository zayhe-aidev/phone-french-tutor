import { loadCurriculum } from "../curriculum/loadCurriculum.js";
import { planTutorTurn } from "../tutor/responsePlanner.js";

const input = process.argv.slice(2).join(" ").trim()
  || "How do I say I am from London?";

const curriculum = await loadCurriculum();
const turn = await planTutorTurn({
  input,
  curriculum,
  state: {
    learnerLevel: "beginner"
  }
});

console.log(JSON.stringify(turn, null, 2));

