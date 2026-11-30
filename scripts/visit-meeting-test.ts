/**
 * Meeting rules at the gate (pure logic, no database).
 *   npx tsx scripts/visit-meeting-test.ts
 */
import { checkVisitExit } from "../src/lib/visits/passes";
import { exitedWithoutHost } from "../src/components/visits/visit-exit";

let failures = 0;
const expect = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

const pass = (status: string) => ({ id: "p1", status, hostName: "Dr Rao" });

const none = checkVisitExit(null, undefined);
expect("no meeting -> may leave", none.ok && none.passId === null);

const left = checkVisitExit(pass("EXITED"), undefined);
expect("already left -> may leave", left.ok && left.passId === null);

const done = checkVisitExit(pass("MET"), undefined);
expect("host marked completed -> leaves, confirmed", done.ok && done.passId === "p1" && done.confirmed);

const ask = checkVisitExit(pass("INSIDE"), undefined);
expect("not completed -> asks first", !ask.ok && ask.needsConfirm && ask.hostName === "Dr Rao");

const askFalse = checkVisitExit(pass("INSIDE"), "yes");
expect("only a real true confirms", !askFalse.ok);

const anyway = checkVisitExit(pass("INSIDE"), true);
expect("mark exit anyway -> leaves, unconfirmed", anyway.ok && anyway.passId === "p1" && !anyway.confirmed);

const stale = checkVisitExit(pass("MET"), true);
expect("host confirmed meanwhile -> still counted confirmed", stale.ok && stale.confirmed);

expect("unconfirmed exit is flagged", exitedWithoutHost("NO_CONFIRMATION") && exitedWithoutHost("OVERRIDE"));
expect("confirmed exit is not flagged", !exitedWithoutHost("HOST_CONFIRMED") && !exitedWithoutHost("CODE") && !exitedWithoutHost(null));

if (failures) {
  console.error(`\n${failures} failed`);
  process.exit(1);
}
console.log("\nAll passed");
