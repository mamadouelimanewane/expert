import { TRIAL_DAYS } from "@/lib/trial-duration";
import { getRegisteredTrial } from "@/lib/trial-requests";

export const TRIAL_COOKIE = "cabinet360_catalogue_trial";
export const TRIAL_SECONDS = TRIAL_DAYS * 24 * 60 * 60;

export async function hasCatalogueTrial() {
  return Boolean(await getRegisteredTrial());
}
