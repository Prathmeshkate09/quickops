import { runAssignment } from "@/lib/store";
import { respond } from "../respond";

export function POST() {
  return respond(runAssignment);
}
