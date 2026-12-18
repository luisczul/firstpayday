"use client";

import { useTransition } from "react";
import { setSupportStatus } from "@/app/actions/platform";

type Status = "new" | "read" | "done";

const LABEL: Record<Status, string> = { new: "Mark new", read: "Mark read", done: "Done" };

/** The other two statuses a message can move to. */
export function StatusButtons({ messageId, status }: { messageId: string; status: Status }) {
  const [pending, start] = useTransition();
  const btn = "rounded-lg px-2 py-1 text-xs font-bold ring-1 ring-line hover:bg-paper disabled:opacity-40";
  return (
    <div className="flex flex-wrap gap-1">
      {(["read", "done", "new"] as const)
        .filter((s) => s !== status)
        .map((s) => (
          <button key={s} className={btn} disabled={pending} onClick={() => start(() => setSupportStatus(messageId, s))}>
            {LABEL[s]}
          </button>
        ))}
    </div>
  );
}
