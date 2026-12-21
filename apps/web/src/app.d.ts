import type { Session } from "@dsabot/db";

declare global {
  namespace App {
    interface Locals {
      session: Session | null;
    }
  }
}
