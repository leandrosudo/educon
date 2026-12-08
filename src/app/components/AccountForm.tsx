"use client";
import type { SubmitEvent } from "react";
import type { AccountKind } from "@/data/models";
import { SEGMENTS, today } from "@/services/domain.ts";
import { Field } from "./Ui";

type AccountFormProps = {
  kind: AccountKind;
  pending: boolean;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  close: () => void;
};

export function AccountForm({
  kind,
  pending,
  onSubmit,
  close,
}: AccountFormProps) {
  return (
    <form className="stack" onSubmit={onSubmit}>
      <div className="form-grid">
        <Field
          label="Nome completo"
          name="nome"
          required
          minLength={3}
          maxLength={120}
        />
        <Field
          label={
            kind === "aluno"
              ? "E-mail do aluno ou responsável (opcional)"
              : "E-mail de contato"
          }
          name="email"
          type="email"
          required={kind === "professor"}
          maxLength={254}
        />
        <Field
          label="Telefone com DDD"
          name="telefone"
          type="tel"
          required
          maxLength={20}
        />
        {kind === "professor" ? (
          <Field label="CPF" name="cpf" required maxLength={14} />
        ) : (
          <>
            <Field
              label="Data de nascimento"
              name="nascimento"
              type="date"
              required
              max={today()}
              min="1900-01-01"
            />
            <Field
              label="Nome do responsável"
              name="responsavel"
              required
              minLength={3}
              maxLength={120}
            />
            <label>
              Segmento
              <select name="segmento">
                {Object.entries(SEGMENTS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      <p className="muted small">
        O usuário e a senha temporária serão exibidos após o cadastro. A troca
        de senha será obrigatória no primeiro acesso.
        {kind === "aluno" &&
          " Se houver e-mail informado, também tentaremos enviar os dados de acesso para esse endereço."}
      </p>
      <div className="modal-footer">
        <button
          type="button"
          className="secondary"
          onClick={close}
          disabled={pending}
        >
          Cancelar
        </button>
        <button disabled={pending}>
          {pending ? "Cadastrando…" : "Cadastrar"}
        </button>
      </div>
    </form>
  );
}
