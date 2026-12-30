import { createServerSupabase } from "@/lib/supabase/server";

export async function logActivity(params: {
  actorRole: string;
  actorName: string;
  actionType: string;
  summary: string;
}) {
  try {
    const supabase = createServerSupabase();
    await supabase.from("activity_logs").insert({
      actor_role: params.actorRole,
      actor_name: params.actorName,
      action_type: params.actionType,
      summary: params.summary,
    });
  } catch {
    // Non-blocking audit log write
  }
}

export function generatePin4(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}
