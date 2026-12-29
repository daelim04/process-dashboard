"use server";

import { refresh, updateTag } from "next/cache";
import { requireSession } from "./_lib/auth";
import { DASHBOARD_CACHE_TAG } from "./_lib/common";
import { acknowledgeActiveAlarm } from "./_lib/data";
import { acknowledgeActiveDetailAlarm } from "./_lib/detail/data";

export async function refreshDashboard() {
  await requireSession();
  updateTag(DASHBOARD_CACHE_TAG);
  refresh();
}

export async function acknowledgeAlarm(formData: FormData) {
  await requireSession();
  const id = formData.get("id");
  if (typeof id === "string" && !(await acknowledgeActiveAlarm(id))) {
    await acknowledgeActiveDetailAlarm(id);
  }
  updateTag(DASHBOARD_CACHE_TAG);
  refresh();
}
