import test from "node:test";
import assert from "node:assert/strict";
import {
  requestStudentRecovery,
  confirmStudentRecovery,
  type RecoveryBackend,
  type RecoveryStudent,
} from "../supabase/functions/_shared/student-recovery.ts";
import { createStudentMailer } from "../supabase/functions/_shared/student-email.ts";
import { recoveryConfirmationInput } from "../src/services/domain.ts";

const student: RecoveryStudent = {
  id: "student-1",
  name: "Aluno Teste",
  email: "responsavel@example.com",
  username: "2026001",
  authEmail: "2026001@acesso.educon.invalid",
};
function scenario() {
  const events: string[] = [];
  let consumed = false;
  const backend: RecoveryBackend = {
    async findStudent(identifier) {
      return identifier === student.username || identifier === student.email
        ? student
        : null;
    },
    async issueCode() {
      events.push("issue");
      return "314159";
    },
    async consumeCode(_student, code) {
      events.push("verify");
      if (code !== "314159" || consumed) return null;
      consumed = true;
      return { userId: student.id, accessToken: "verified-session" };
    },
    async changePassword(token, password) {
      assert.equal(token, "verified-session");
      assert.equal(password, "NovaSenha1234");
      events.push("password");
    },
    async finishRecovery(target) {
      assert.equal(target.id, student.id);
      events.push("finish");
    },
    async signOut() {
      events.push("signout");
    },
  };
  const mailer = {
    configured: true,
    async sendRecoveryCode(target: RecoveryStudent, code: string) {
      assert.equal(target.email, student.email);
      assert.equal(code, "314159");
      events.push("email");
      return { status: "sent" as const, recipient: target.email };
    },
  };
  return { backend, mailer, events };
}
const confirmation = {
  identifier: student.username,
  code: "314159",
  password: "NovaSenha1234",
};

test("solicitar código envia ao contato cadastrado sem alterar a senha e sem retornar segredo", async () => {
  const { backend, mailer, events } = scenario();
  const result = await requestStudentRecovery(
    backend,
    mailer,
    student.username,
  );
  assert.deepEqual(result, { ok: true, mode: "code" });
  assert.deepEqual(events, ["issue", "email"]);
  assert.doesNotMatch(
    JSON.stringify(result),
    /314159|responsavel|acesso\.educon/,
  );
});

test("conta inexistente e falha de entrega recebem a mesma resposta pública", async () => {
  const { backend, mailer, events } = scenario();
  const missing = await requestStudentRecovery(backend, mailer, "inexistente");
  assert.equal(events.length, 0);
  const failed = await requestStudentRecovery(
    backend,
    {
      ...mailer,
      async sendRecoveryCode() {
        return { status: "failed" as const };
      },
    },
    student.username,
  );
  const success = await requestStudentRecovery(
    backend,
    mailer,
    student.username,
  );
  assert.deepEqual(missing, success);
  assert.deepEqual(failed, success);
  assert.ok(!events.includes("password"));
});

test("sem serviço configurado mantém atendimento manual e não gera um código inútil", async () => {
  const { backend, mailer, events } = scenario();
  assert.deepEqual(
    await requestStudentRecovery(
      backend,
      { ...mailer, configured: false },
      student.username,
    ),
    { ok: true, mode: "manual" },
  );
  assert.equal(events.length, 0);
});

test("código válido permite trocar senha uma única vez e encerra a sessão de recuperação", async () => {
  const { backend, events } = scenario();
  assert.deepEqual(await confirmStudentRecovery(backend, confirmation), {
    ok: true,
  });
  assert.deepEqual(events, ["verify", "password", "finish", "signout"]);
  await assert.rejects(
    confirmStudentRecovery(backend, confirmation),
    /Código inválido ou expirado/,
  );
  assert.equal(events.filter((event) => event === "password").length, 1);
});

test("código incorreto, expirado ou de outra identidade nunca altera a senha", async () => {
  for (const variant of [
    "wrong",
    "expired",
    "other-user",
    "missing",
  ] as const) {
    const { backend, events } = scenario();
    if (variant === "expired") backend.consumeCode = async () => null;
    if (variant === "other-user")
      backend.consumeCode = async () => ({
        userId: "other-student",
        accessToken: "another-session",
      });
    const input = {
      ...confirmation,
      ...(variant === "wrong" ? { code: "000000" } : {}),
      ...(variant === "missing" ? { identifier: "inexistente" } : {}),
    };
    await assert.rejects(
      confirmStudentRecovery(backend, input),
      /Código inválido ou expirado/,
    );
    assert.ok(!events.includes("password"));
    assert.ok(!events.includes("finish"));
    if (variant === "other-user") assert.deepEqual(events, ["signout"]);
  }
});

test("valida senha e código antes de consumir OTP, e encerra sessão se Auth recusar a senha", async () => {
  const { backend, events } = scenario();
  await assert.rejects(
    confirmStudentRecovery(backend, { ...confirmation, password: "curta" }),
    /Use de 10/,
  );
  await assert.rejects(
    confirmStudentRecovery(backend, { ...confirmation, code: "abcdef" }),
    /código numérico/,
  );
  assert.equal(events.length, 0);
  backend.changePassword = async () => {
    throw new Error("Auth indisponível");
  };
  await assert.rejects(
    confirmStudentRecovery(backend, confirmation),
    /Auth indisponível/,
  );
  assert.deepEqual(events, ["verify", "signout"]);
  assert.equal(
    recoveryConfirmationInput({
      ...confirmation,
      identifier: " RESPONSAVEL@EXAMPLE.COM ",
    }).identifier,
    "responsavel@example.com",
  );
});

test("mensagem de recuperação contém somente código, matrícula e instrução de nova senha", async () => {
  const mailer = createStudentMailer(
    { apiKey: "test-key", from: "acesso@example.com" },
    async (_url, init) => {
      const message = JSON.parse(String(init?.body));
      assert.deepEqual(message.to, [student.email]);
      assert.match(message.text, /Código de recuperação: 314159/);
      assert.match(message.text, /Matrícula: 2026001/);
      assert.doesNotMatch(message.text, /Senha temporária:/);
      return Response.json({ id: "email-code" });
    },
  );
  assert.equal(
    (await mailer.sendRecoveryCode(student, "314159")).status,
    "sent",
  );
});
