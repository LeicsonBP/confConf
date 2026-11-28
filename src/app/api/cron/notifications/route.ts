import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { dispatchPendingNotifications } from "@/modules/notifications/server/dispatch";
import { createDueReminders } from "@/modules/notifications/server/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;

  const expected = `Bearer ${secret}`;
  const received = Buffer.from(header);
  const expectedBuffer = Buffer.from(expected);
  return (
    received.length === expectedBuffer.length && timingSafeEqual(received, expectedBuffer)
  );
}

export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const reminders = await createDueReminders();
  const dispatch = await dispatchPendingNotifications({ limit: 100 });

  return NextResponse.json({
    ok: true,
    remindersCreated: reminders.created,
    sent: dispatch.sent,
    failed: dispatch.failed,
    skipped: dispatch.skipped,
  });
}
