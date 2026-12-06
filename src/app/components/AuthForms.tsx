"use client";
import { useActionState } from "react";
import { loginAction, passwordAction } from "@/app/actions/auth";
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
        Precisa recuperar seu acesso? Procure a coordenação da escola.
      </p>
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
