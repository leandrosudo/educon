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
  uuid,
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

export async function deleteForumNoticeAction(
  input: unknown,
): Promise<ActionResult> {
  const { client } = await requireProfile(["coordenacao"]);
  let imagePath: string | null = null;
  let image: Blob | null = null;
  let imageRemoved = false;
  try {
    const id = uuid(input);
    const { data: notice, error: readError } = await client
      .from("educon_forum_notices")
      .select("id,image_path")
      .eq("id", id)
      .maybeSingle();
    databaseError(readError);
    if (!notice) throw new Error("Aviso não encontrado.");
    imagePath = notice.image_path;
    if (imagePath) {
      const { data, error: downloadError } = await client.storage
        .from(FORUM_IMAGE_BUCKET)
        .download(imagePath);
      if (downloadError || !data)
        throw new Error(
          "Não foi possível acessar a imagem; o aviso não foi excluído.",
        );
      image = data;
      const { error: removeError } = await client.storage
        .from(FORUM_IMAGE_BUCKET)
        .remove([imagePath]);
      if (removeError)
        throw new Error("Não foi possível remover a imagem do armazenamento.");
      imageRemoved = true;
    }
    const { data: deleted, error: deleteError } = await client
      .from("educon_forum_notices")
      .delete()
      .eq("id", id)
      .select("id");
    databaseError(deleteError);
    if (!deleted?.length) {
      imageRemoved = false;
      revalidatePath("/coordenador/avisos");
      revalidatePath("/forum");
      return { ok: true };
    }
    imageRemoved = false;
    revalidatePath("/coordenador/avisos");
    revalidatePath("/forum");
    return { ok: true };
  } catch (error) {
    if (imageRemoved && imagePath && image) {
      const contentType = imagePath.endsWith(".jpg")
        ? "image/jpeg"
        : imagePath.endsWith(".png")
          ? "image/png"
          : "image/webp";
      try {
        const { error: restoreError } = await client.storage
          .from(FORUM_IMAGE_BUCKET)
          .upload(imagePath, image, { contentType, upsert: true });
        if (restoreError) throw restoreError;
      } catch {
        return {
          error:
            "A exclusão falhou e a imagem não pôde ser restaurada. Atualize o aviso ou contate o suporte.",
        };
      }
    }
    return { error: errorMessage(error) };
  }
}
