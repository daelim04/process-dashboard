"use server";

import { refresh } from "next/cache";
import { requireSession } from "./_lib/auth";
import { acknowledgeActiveAlarm } from "./_lib/data";

export async function refreshDashboard() {
  await requireSession();
  refresh();
}

export async function acknowledgeAlarm(formData: FormData) {
  await requireSession();
  const id = formData.get("id");
  if (typeof id === "string") await acknowledgeActiveAlarm(id);
  refresh();
}
