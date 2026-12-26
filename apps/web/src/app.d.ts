import type { WebSession } from "@dsabot/db";

declare global {
  namespace App {
    interface Locals {
      session: WebSession | null;
    }
  }
}
