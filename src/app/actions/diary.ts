"use server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/data/models";
import { requireProfile, databaseError } from "@/services/auth";
import { errorMessage, diaryInput } from "@/services/domain.ts";

export async function saveDiaryAction(input: unknown): Promise<ActionResult> {
  const { client } = await requireProfile(["professor"]);
  try {
    const data = diaryInput(input);
    const { error } = await client.rpc("educon_save_diary", {
      p_turma: data.turma,
      p_kind: data.kind,
      p_date: data.data,
      p_bimestre: data.bimestre,
      p_rows: data.rows,
    });
    databaseError(error);
    revalidatePath("/professor");
    revalidatePath("/aluno");
    return { ok: true };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
