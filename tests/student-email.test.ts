import test from "node:test";
import assert from "node:assert/strict";
import { createStudentMailer } from "../supabase/functions/_shared/student-email.ts";
import { accountInput } from "../src/services/domain.ts";

const config = {
  apiKey: "test-key",
  from: "Educon <acesso@example.com>",
  portalUrl: "https://portal.example.com",
};
const student = {
  name: "Aluno <Teste>",
  email: "responsavel@example.com",
  username: "2026000010",
};

test("cadastro envia matrícula e senha somente ao contato e escapa conteúdo HTML", async () => {
  let message: Record<string, unknown> | undefined;
  const mailer = createStudentMailer(config, async (url, init) => {
    assert.equal(url, "https://api.resend.com/emails");
    message = JSON.parse(String(init?.body));
    return Response.json({ id: "email-1" });
  });
  const result = await mailer.sendCredentials(student, "NovaSenha<&123");
  assert.deepEqual(result, { status: "sent", recipient: student.email });
  assert.deepEqual(message?.to, [student.email]);
  assert.match(String(message?.text), /Matrícula \(usuário\): 2026000010/);
  assert.match(String(message?.text), /NovaSenha<&123/);
  assert.match(String(message?.html), /Aluno &lt;Teste&gt;/);
  assert.match(String(message?.html), /NovaSenha&lt;&amp;123/);
  assert.doesNotMatch(String(message?.html), /<Teste>/);
  assert.match(String(message?.text), /https:\/\/portal\.example\.com\/login/);
  assert.doesNotMatch(JSON.stringify(message), /acesso\.educon\.invalid/);
});

test("sem e-mail ou configuração não faz envio nem impede o retorno das credenciais", async () => {
  const failIfCalled: typeof fetch = async () => {
    throw new Error("O provedor não deve ser chamado");
  };
  assert.deepEqual(
    await createStudentMailer(config, failIfCalled).sendCredentials(
      { ...student, email: "" },
      "Temporaria123",
    ),
    { status: "no_email" },
  );
  for (const incomplete of [
    {},
    { apiKey: "test-key" },
    { from: config.from },
  ]) {
    assert.deepEqual(
      await createStudentMailer(incomplete, failIfCalled).sendCredentials(
        student,
        "Temporaria123",
      ),
      { status: "not_configured", recipient: student.email },
    );
  }
});

test("falhas HTTP, resposta inválida e indisponibilidade retornam entrega falha sem lançar erro", async () => {
  const providers: (typeof fetch)[] = [
    async () => Response.json({ error: "rejected" }, { status: 403 }),
    async () => Response.json({ error: "rate limited" }, { status: 429 }),
    async () => Response.json({}, { status: 200 }),
    async () => new Response("unavailable", { status: 503 }),
    async () => {
      throw new Error("network unavailable");
    },
  ];
  for (const provider of providers) {
    assert.deepEqual(
      await createStudentMailer(config, provider).sendCredentials(
        student,
        "Temporaria123",
      ),
      { status: "failed", recipient: student.email },
    );
  }
});

test("e-mail ignora URLs inseguras ou inválidas do portal", async () => {
  for (const portalUrl of [
    "javascript:alert(1)",
    "http://example.com",
    "https://user:secret@example.com",
    "invalido",
  ]) {
    const mailer = createStudentMailer(
      { ...config, portalUrl },
      async (_url, init) => {
        const body = JSON.parse(String(init?.body));
        assert.doesNotMatch(body.text, /Acesse:/);
        return Response.json({ id: "email-2" });
      },
    );
    assert.equal(
      (await mailer.sendCredentials(student, "Temporaria123")).status,
      "sent",
    );
  }
});

test("aluno pode ser cadastrado sem e-mail, mas endereço informado precisa ser válido", () => {
  const data = {
    nome: "Aluno Demonstração",
    telefone: "83999990000",
    segmento: "FUNDAMENTAL_1",
    nascimento: "2017-05-12",
    responsavel: "Responsável Demonstração",
  };
  assert.equal(accountInput("aluno", data).email, "");
  assert.equal(accountInput("aluno", { ...data, email: "   " }).email, "");
  assert.equal(
    accountInput("aluno", { ...data, email: " CONTATO@EXAMPLE.COM " }).email,
    "contato@example.com",
  );
  assert.throws(() => accountInput("aluno", { ...data, email: "inválido" }));
  assert.throws(() =>
    accountInput("professor", { ...data, cpf: "52998224725" }),
  );
});
