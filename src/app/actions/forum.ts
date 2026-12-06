"use server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/data/models";
import { requireProfile, databaseError } from "@/services/auth";
import {
  errorMessage,
  forumImageInput,
  forumImageSignatureValid,
  forumNoticeInput,
  FORUM_IMAGE_BUCKET,
} from "@/services/domain.ts";

export async function publishForumNoticeAction(
  formData: FormData,
): Promise<ActionResult> {
  const { client, profile } = await requireProfile(["coordenacao"]);
  let uploadedPath: string | null = null;
  try {
    const notice = forumNoticeInput({
      content: formData.get("content"),
      publico_alvo: formData.get("publico_alvo"),
    });
    const image = forumImageInput(formData.get("imagem"));
    const id = crypto.randomUUID();
    let imagePath: string | null = null;
    if (image) {
      const bytes = new Uint8Array(await image.file.arrayBuffer());
      if (!forumImageSignatureValid(image.contentType, bytes))
        throw new Error("O conteúdo do arquivo não corresponde a uma imagem.");
      imagePath = `${profile.id}/${id}.${image.extension}`;
      const { error: uploadError } = await client.storage
        .from(FORUM_IMAGE_BUCKET)
        .upload(imagePath, image.file, {
          cacheControl: "3600",
          contentType: image.contentType,
          upsert: false,
        });
      if (uploadError) throw new Error("Não foi possível enviar a imagem.");
      uploadedPath = imagePath;
    }
    const { error } = await client.from("educon_forum_notices").insert({
      id,
      ...notice,
      author_id: profile.id,
      image_path: imagePath,
    });
    databaseError(error);
    uploadedPath = null;
    revalidatePath("/coordenador/avisos");
    revalidatePath("/forum");
    return { ok: true };
  } catch (error) {
    if (uploadedPath) {
      const { error: cleanupError } = await client.storage
        .from(FORUM_IMAGE_BUCKET)
        .remove([uploadedPath]);
      if (cleanupError)
        return {
          error: `${errorMessage(error)} A imagem enviada não pôde ser removida; contate a coordenação.`,
        };
    }
    return { error: errorMessage(error) };
  }
}
