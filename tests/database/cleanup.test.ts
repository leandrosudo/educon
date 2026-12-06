import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { before, beforeEach, afterEach, test } from "node:test";
import assert from "node:assert/strict";

let db: PGlite;
let migration: string;
before(async () => {
  const directory = new URL("../../supabase/migrations/", import.meta.url);
  const filename = (await readdir(directory)).find((file) =>
    file.endsWith("_remove_unused_legacy_tables.sql"),
  );
  assert.ok(filename);
  migration = await readFile(new URL(filename, directory), "utf8");
});
beforeEach(async () => {
  db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users(id integer primary key);
    insert into auth.users values (1);
    create table public.educon_profiles(id integer primary key references auth.users);
    insert into public.educon_profiles values (1);
    create table public.perfis(id integer primary key, usuario_id integer references auth.users);
    create table public.professores(id integer primary key, perfil_id integer references public.perfis);
    create table public.turmas(id integer primary key, professor_id integer references public.professores);
    create table public.alunos(id integer primary key, perfil_id integer references public.perfis, turma_id integer references public.turmas);
    create table public.frequencias(id integer primary key, aluno_id integer references public.alunos, turma_id integer references public.turmas);
    create table public.notas(id integer primary key, aluno_id integer references public.alunos, turma_id integer references public.turmas);
  `);
});
afterEach(() => db.close());

async function tables() {
  return (
    await db.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname='public' order by tablename",
    )
  ).rows.map((row) => row.tablename);
}

test("limpeza remove somente as tabelas antigas vazias, preservando aplicação e Auth", async () => {
  await db.exec(migration);
  assert.deepEqual(await tables(), ["educon_profiles"]);
  assert.deepEqual((await db.query("select * from auth.users")).rows, [
    { id: 1 },
  ]);
  assert.deepEqual(
    (await db.query("select * from public.educon_profiles")).rows,
    [{ id: 1 }],
  );
});

test("limpeza recusa tabela com dados e mantém todas as tabelas", async () => {
  await db.exec("insert into public.perfis values(1,1)");
  const before = await tables();
  await assert.rejects(db.exec(migration), /Limpeza cancelada/);
  assert.deepEqual(await tables(), before);
  assert.deepEqual((await db.query("select * from public.perfis")).rows, [
    { id: 1, usuario_id: 1 },
  ]);
});

test("limpeza recusa dependência externa sem usar CASCADE", async () => {
  await db.exec(
    "create view public.relatorio_externo as select * from public.alunos",
  );
  const before = await tables();
  await assert.rejects(db.exec(migration), /depend/);
  assert.deepEqual(await tables(), before);
  await db.query("select * from public.relatorio_externo");
});

test("limpeza aceita reexecução quando as tabelas antigas não existem", async () => {
  await db.exec(migration);
  await db.exec(migration);
  assert.deepEqual(await tables(), ["educon_profiles"]);
});
