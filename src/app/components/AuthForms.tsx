"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import {
  loginAction,
  passwordAction,
  recoveryAction,
  confirmRecoveryAction,
} from "@/app/actions/auth";
export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, {});
  return (
    <form action={action} className="stack">
      <label>
        Perfil
        <select name="perfil" required>
          <option value="aluno">Aluno</option>
          <option value="professor">Professor</option>
          <option value="coordenacao">Coordenação</option>
        </select>
      </label>
      <label>
        Usuário ou matrícula
        <input
          name="usuario"
          autoComplete="username"
          required
          maxLength={254}
          placeholder="Informe seu usuário"
        />
      </label>
      <label>
        Senha
        <input
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
        />
      </label>
      {state.error && (
        <p role="alert" className="notice error">
          {state.error}
        </p>
      )}
      <button disabled={pending}>
        {pending ? "Entrando…" : "Entrar no portal →"}
      </button>
      <p className="muted small">
        Esqueceu sua senha?{" "}
        <Link href="/recuperar-senha">Recupere seu acesso</Link>.
      </p>
    </form>
  );
}
export function RecoveryForm() {
  const [state, action, pending] = useActionState(recoveryAction, {});
  const [hasCode, setHasCode] = useState(false);
  return (
    <>
      <form action={action} className="stack">
        <p className="muted">
          Alunos recebem um código no e-mail de contato cadastrado para definir
          uma nova senha. Se o e-mail é compartilhado por irmãos, informe a
          matrícula. Professores e coordenação devem procurar o atendimento da
          escola.
        </p>
        <label>
          Matrícula ou e-mail do aluno
          <input
            name="identifier"
            autoComplete="username"
            required
            maxLength={254}
            placeholder="Informe sua matrícula ou e-mail"
          />
        </label>
        {state.error && (
          <p role="alert" className="notice error">
            {state.error}
          </p>
        )}
        {state.message && (
          <p role="status" className="notice success">
            {state.message}
          </p>
        )}
        <button disabled={pending}>
          {pending ? "Enviando…" : "Enviar código de recuperação"}
        </button>
      </form>
      {state.mode === "code" || hasCode ? (
        <RecoveryConfirmationForm
          key={state.identifier}
          identifier={state.identifier || ""}
        />
      ) : (
        <button
          type="button"
          className="ghost"
          onClick={() => setHasCode(true)}
        >
          Já tenho um código
        </button>
      )}
    </>
  );
}
function RecoveryConfirmationForm({ identifier }: { identifier: string }) {
  const [state, action, pending] = useActionState(confirmRecoveryAction, {});
  if (state.message)
    return (
      <div className="stack">
        <p role="status" className="notice success">
          {state.message}
        </p>
        <Link className="button" href="/login">
          Entrar no portal
        </Link>
      </div>
    );
  return (
    <form action={action} className="stack">
      <h3>Definir nova senha</h3>
      <label>
        Matrícula ou e-mail
        <input
          name="identifier"
          autoComplete="username"
          defaultValue={identifier}
          required
          maxLength={254}
        />
      </label>
      <label>
        Código recebido por e-mail
        <input
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6,10}"
          minLength={6}
          maxLength={10}
          required
        />
      </label>
      <label>
        Nova senha
        <input
          type="password"
          name="senha"
          autoComplete="new-password"
          minLength={10}
          maxLength={128}
          required
        />
      </label>
      <label>
        Confirmar nova senha
        <input
          type="password"
          name="confirmacao"
          autoComplete="new-password"
          minLength={10}
          maxLength={128}
          required
        />
      </label>
      <p className="muted small">
        Use pelo menos 10 caracteres, incluindo letras e números. Cada código só
        pode ser usado uma vez.
      </p>
      {state.error && (
        <p role="alert" className="notice error">
          {state.error}
        </p>
      )}
      <button disabled={pending}>
        {pending ? "Alterando…" : "Alterar senha"}
      </button>
    </form>
  );
}
export function PasswordForm({ first }: { first: boolean }) {
  const [state, action, pending] = useActionState(passwordAction, {});
  return (
    <form action={action} className="stack">
      <p className="muted">
        {first
          ? "Antes de continuar, substitua sua senha temporária."
          : "Confirme sua senha atual para definir uma nova."}{" "}
        Use pelo menos 10 caracteres, com letras e números.
      </p>
      <label>
        Senha atual
        <input
          type="password"
          name="atual"
          autoComplete="current-password"
          required
          maxLength={128}
        />
      </label>
      <label>
        Nova senha
        <input
          type="password"
          name="senha"
          autoComplete="new-password"
          minLength={10}
          maxLength={128}
          required
        />
      </label>
      <label>
        Confirmar nova senha
        <input
          type="password"
          name="confirmacao"
          autoComplete="new-password"
          minLength={10}
          maxLength={128}
          required
        />
      </label>
      {state.error && (
        <p className="notice error" role="alert">
          {state.error}
        </p>
      )}
      <button disabled={pending}>
        {pending ? "Salvando…" : "Salvar nova senha"}
      </button>
    </form>
  );
}
