import { postPair, type PairAnswer } from "./api";
import { flush, withSendingPaused } from "./outbox";
import { changeVehicle, read, write } from "./store";
import { deleteToken, saveToken } from "./token";

export type PairProblem = Extract<PairAnswer, { problem: string }>["problem"];

/**
 * Exchanges the code for a token. Never during a shift. Until the token is saved the phone counts as
 * unpaired, so a cut in the middle cannot leave one vehicle's token with another one's points.
 */
export async function pair(code: string): Promise<PairProblem | null> {
  if (read("shiftStartedAt") !== null) throw new Error("Pairing during a shift");
  await flush({ now: true }); // last chance for what the previous vehicle has left
  return withSendingPaused(async () => {
    const answer = await postPair(code);
    if ("problem" in answer) return answer.problem;
    changeVehicle(answer.vehicle);
    await deleteToken();
    await saveToken(answer.token);
    write({ linked: true, handledCode: code });
    return null;
  });
}
