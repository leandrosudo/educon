"use server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/data/models";
import { requireProfile, databaseError } from "@/services/auth";
import { errorMessage, forumNoticeInput } from "@/services/domain.ts";

export async function publishForumNoticeAction(
  formData: FormData,
): Promise<ActionResult> {
  const { client, profile } = await requireProfile(["coordenacao"]);
  try {
    const notice = forumNoticeInput({
      content: formData.get("content"),
      publico_alvo: formData.get("publico_alvo"),
    });
    const { error } = await client.from("educon_forum_notices").insert({
      ...notice,
      author_id: profile.id,
    });
    databaseError(error);
    revalidatePath("/coordenador/avisos");
    revalidatePath("/forum");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
