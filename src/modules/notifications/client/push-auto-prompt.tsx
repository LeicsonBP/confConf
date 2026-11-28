"use client";

import { useEffect } from "react";
import { autoEnablePush } from "@/modules/notifications/client/push-client";

export function PushAutoPrompt({ context }: { context: "signup" | "area" }) {
  useEffect(() => {
    void autoEnablePush(context);
  }, [context]);

  return null;
}
