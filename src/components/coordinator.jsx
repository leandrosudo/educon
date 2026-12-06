"use client";
import { useState } from "react";
import Link from "next/link";
import {
  createAccountAction,
  saveClassAction,
  enrollAction,
  deleteClassAction,
  manageAccountAction,
} from "@/app/actions";
import { SEGMENTS, CLASS_NAMES, matches, today } from "@/lib/domain.mjs";
import { Empty, Modal, Notice, useTask, Field, Table } from "./ui";
const labels = {
  inicio: "Visão geral",
  alunos: "Alunos",
  turmas: "Turmas",
  professores: "Professores",
  enturmar: "Enturmação",
};
export default function Coordinator({ data, initialTab }) {
  const tab = labels[initialTab] ? initialTab : "inicio";
  const [search, setSearch] = useState(""),
    [modal, setModal] = useState(null),
    [credentials, setCredentials] = useState(null),
    [target, setTarget] = useState("");
  const { students, teachers, classes } = data;
  const { run, pending, notice, setNotice } = useTask();
  const className = (id) => {
    const c = classes.find((c) => c.id === id);
    return c ? `${c.nome} · ${c.ano}` : "Não enturmado";
  };
  const open = (value) => {
    setNotice(null);
    setModal(value);
  };
  const close = () => {
    if (!pending) setModal(null);
  };
  async function submitAccount(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const result = await run(
      () => createAccountAction(modal.kind, data),
      "Cadastro criado com sucesso.",
    );
    if (result) {
      setModal(null);
      setCredentials(result.credentials);
    }
  }
  async function submitClass(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run(
      () =>
        saveClassAction({
          ...Object.fromEntries(form),
          id: modal.record?.id,
          alunos: form.getAll("alunos"),
        }),
      "Turma salva com sucesso.",
    );
    if (result) setModal(null);
  }
  async function confirmDelete() {
    const result = await run(
      () =>
        modal.kind === "aluno"
          ? manageAccountAction("delete-student", modal.record.id)
          : deleteClassAction(modal.record.id),
      "Cadastro excluído.",
    );
    if (result) setModal(null);
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">GESTÃO ESCOLAR</p>
          <h1>{labels[tab]}</h1>
          <p className="muted">Organize a escola e acompanhe cada etapa.</p>
        </div>
        <span className="date-badge">Colégio Primeiro Sol</span>
      </div>
      <nav className="tabs" aria-label="Áreas da coordenação">
        {Object.entries(labels).map(([key, label]) => (
          <Link
            key={key}
            href={`/coordenador?tab=${key}`}
            aria-current={tab === key ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {!modal && <Notice value={notice} />}
      {tab === "inicio" && (
        <>
          <div className="stats">
            <Stat
              title="Alunos matriculados"
              value={students.length}
              hint={`${students.filter((s) => !s.turma_id).length} aguardando enturmação`}
            />
            <Stat
              title="Turmas cadastradas"
              value={classes.length}
              hint="Infantil e Fundamental I"
            />
            <Stat
              title="Professores ativos"
              value={teachers.filter((t) => t.ativo).length}
              hint={`${teachers.length} professores cadastrados`}
            />
          </div>
          <section className="card">
            <h2>Por onde vamos começar?</h2>
            <p className="muted">
              Cadastre a equipe e os alunos, crie as turmas e organize os
              vínculos.
            </p>
            <div className="quick-actions">
              <button onClick={() => open({ type: "account", kind: "aluno" })}>
                + Cadastrar aluno
              </button>
              <button
                className="secondary"
                onClick={() => open({ type: "account", kind: "professor" })}
              >
                + Cadastrar professor
              </button>
              <button
                className="secondary"
                onClick={() => open({ type: "class" })}
              >
                + Criar turma
              </button>
            </div>
          </section>
        </>
      )}
      {tab !== "inicio" && (
        <section className="card">
          <div className="section-heading">
            <h2>{labels[tab]}</h2>
            {tab !== "enturmar" && (
              <button
                onClick={() =>
                  open(
                    tab === "turmas"
                      ? { type: "class" }
                      : {
                          type: "account",
                          kind: tab === "alunos" ? "aluno" : "professor",
                        },
                  )
                }
              >
                + {tab === "turmas" ? "Criar turma" : "Novo cadastro"}
              </button>
            )}
          </div>
          <div className="toolbar">
            <label className="search">
              Buscar
              <input
                type="search"
                placeholder="Nome, matrícula, turma…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            {tab === "enturmar" && (
              <label>
                Turma de destino
                <select
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value="">Selecione uma turma</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} · {c.ano} · {c.turno}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {tab === "alunos" && (
            <Table
              headers={["Aluno", "Matrícula", "Segmento", "Turma", "Ações"]}
            >
              {students
                .filter((s) =>
                  matches(search, s.nome, s.matricula, className(s.turma_id)),
                )
                .map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.nome}</strong>
                      <small>{s.responsavel}</small>
                    </td>
                    <td>{s.matricula}</td>
                    <td>{SEGMENTS[s.segmento]}</td>
                    <td>{className(s.turma_id)}</td>
                    <td>
                      <button
                        className="danger ghost"
                        disabled={pending}
                        onClick={() =>
                          open({ type: "delete", kind: "aluno", record: s })
                        }
                      >
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
            </Table>
          )}
          {tab === "professores" && (
            <Table
              headers={["Professor", "Contato", "CPF", "Situação", "Ações"]}
            >
              {teachers
                .filter((t) => matches(search, t.nome, t.email, t.cpf))
                .map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.nome}</strong>
                    </td>
                    <td>
                      {t.email}
                      <small>{t.telefone}</small>
                    </td>
                    <td>
                      {t.cpf.replace(
                        /(\d{3})(\d{3})(\d{3})(\d{2})/,
                        "$1.$2.$3-$4",
                      )}
                    </td>
                    <td>
                      <span className={`badge ${t.ativo ? "green" : ""}`}>
                        {t.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="ghost"
                        disabled={pending}
                        onClick={() =>
                          run(
                            () =>
                              manageAccountAction(
                                "teacher-status",
                                t.id,
                                !t.ativo,
                              ),
                            t.ativo
                              ? "Professor desativado."
                              : "Professor ativado.",
                          )
                        }
                      >
                        {t.ativo ? "Desativar" : "Ativar"}
                      </button>
                    </td>
                  </tr>
                ))}
            </Table>
          )}
          {tab === "turmas" && (
            <Table
              headers={[
                "Turma",
                "Segmento / turno",
                "Professor regente",
                "Alunos",
                "Ações",
              ]}
            >
              {classes
                .filter((c) =>
                  matches(
                    search,
                    c.nome,
                    c.ano,
                    teachers.find((t) => t.id === c.professor_id)?.nome,
                  ),
                )
                .map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.nome}</strong>
                      <small>Ano letivo {c.ano}</small>
                    </td>
                    <td>
                      {SEGMENTS[c.segmento]}
                      <small>{c.turno}</small>
                    </td>
                    <td>
                      {teachers.find((t) => t.id === c.professor_id)?.nome ||
                        "—"}
                    </td>
                    <td>
                      {students.filter((s) => s.turma_id === c.id).length}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="ghost"
                          disabled={pending}
                          onClick={() => open({ type: "class", record: c })}
                        >
                          Editar
                        </button>
                        <button
                          className="danger ghost"
                          disabled={pending}
                          onClick={() =>
                            open({ type: "delete", kind: "turma", record: c })
                          }
                        >
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </Table>
          )}
          {tab === "enturmar" && (
            <>
              <p className="muted small">
                Selecione a turma de destino para incluir ou transferir alunos
                do mesmo segmento. O histórico permanece na turma de origem.
              </p>
              <Table headers={["Aluno", "Segmento", "Turma atual", "Ações"]}>
                {students
                  .filter((s) =>
                    matches(search, s.nome, s.matricula, className(s.turma_id)),
                  )
                  .map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.nome}</strong>
                        <small>{s.matricula}</small>
                      </td>
                      <td>{SEGMENTS[s.segmento]}</td>
                      <td>{className(s.turma_id)}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="secondary compact"
                            disabled={
                              pending ||
                              !target ||
                              target === s.turma_id ||
                              classes.find((c) => c.id === target)?.segmento !==
                                s.segmento
                            }
                            onClick={() =>
                              run(
                                () => enrollAction(s.id, target),
                                "Enturmação atualizada.",
                              )
                            }
                          >
                            {s.turma_id ? "Transferir" : "Enturmar"}
                          </button>
                          {s.turma_id && (
                            <button
                              className="ghost danger"
                              disabled={pending}
                              onClick={() =>
                                run(
                                  () => enrollAction(s.id, null),
                                  "Aluno removido da turma.",
                                )
                              }
                            >
                              Remover
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </Table>
            </>
          )}
          {!(
            tab === "alunos" || tab === "enturmar"
              ? students
              : tab === "turmas"
                ? classes
                : teachers
          ).length && (
            <Empty>Nenhum cadastro encontrado. Comece pelo botão acima.</Empty>
          )}
        </section>
      )}
      {modal && (
        <Modal
          title={
            modal.type === "account"
              ? `Cadastrar ${modal.kind}`
              : modal.type === "class"
                ? modal.record
                  ? "Editar turma"
                  : "Criar turma"
                : `Excluir ${modal.kind}`
          }
          close={close}
          busy={pending}
        >
          <Notice value={notice} />
          {modal.type === "account" && (
            <form className="stack" onSubmit={submitAccount}>
              <div className="form-grid">
                <Field
                  label="Nome completo"
                  name="nome"
                  required
                  minLength={3}
                  maxLength={120}
                />
                <Field
                  label="E-mail de contato"
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                />
                <Field
                  label="Telefone com DDD"
                  name="telefone"
                  type="tel"
                  required
                  maxLength={20}
                />
                {modal.kind === "professor" ? (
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
                O usuário e a senha temporária serão exibidos após o cadastro. A
                troca de senha será obrigatória no primeiro acesso.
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
          )}
          {modal.type === "class" && (
            <ClassForm
              record={modal.record}
              students={students}
              teachers={teachers}
              pending={pending}
              submit={submitClass}
              close={close}
            />
          )}
          {modal.type === "delete" && (
            <>
              <p>
                Excluir <strong>{modal.record.nome}</strong>?
              </p>
              <p className="muted">
                {modal.kind === "aluno"
                  ? "A conta de acesso também será removida."
                  : "Os alunos ficarão sem turma."}{" "}
                Cadastros com frequência ou avaliações registradas não podem ser
                excluídos.
              </p>
              <div className="modal-footer">
                <button
                  className="secondary"
                  onClick={close}
                  disabled={pending}
                >
                  Cancelar
                </button>
                <button
                  className="danger-button"
                  onClick={confirmDelete}
                  disabled={pending}
                >
                  {pending ? "Excluindo…" : "Confirmar exclusão"}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {credentials && (
        <Modal title="Cadastro realizado" close={() => setCredentials(null)}>
          <p>
            Entregue os dados abaixo ao {credentials.perfil}. A senha temporária
            será exibida apenas agora.
          </p>
          <dl className="credentials">
            <dt>Usuário</dt>
            <dd>{credentials.usuario}</dd>
            <dt>Senha temporária</dt>
            <dd>
              <code>{credentials.senha}</code>
            </dd>
          </dl>
          <p className="muted small">
            A troca de senha é obrigatória no primeiro acesso.
          </p>
          <div className="modal-footer">
            <button onClick={() => setCredentials(null)}>Concluir</button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Stat({ title, value, hint }) {
  return (
    <article className="stat">
      <p>{title}</p>
      <strong>{value}</strong>
      <small>{hint}</small>
    </article>
  );
}
function ClassForm({ record, students, teachers, pending, submit, close }) {
  const [segment, setSegment] = useState(record?.segmento || "PREZINHO"),
    [search, setSearch] = useState("");
  const [selected, setSelected] = useState(
    students.filter((s) => record && s.turma_id === record.id).map((s) => s.id),
  );
  const eligible = students.filter(
    (s) => s.segmento === segment && (!s.turma_id || s.turma_id === record?.id),
  );
  return (
    <form className="stack" onSubmit={submit}>
      <div className="form-grid">
        <label>
          Segmento
          <select
            name="segmento"
            value={segment}
            onChange={(e) => {
              setSegment(e.target.value);
              setSelected([]);
            }}
          >
            {Object.entries(SEGMENTS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Turma
          <select
            key={segment}
            name="nome"
            defaultValue={
              record?.segmento === segment
                ? record.nome
                : CLASS_NAMES[segment][0]
            }
          >
            {CLASS_NAMES[segment].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Turno
          <select name="turno" defaultValue={record?.turno || "Matutino"}>
            <option>Matutino</option>
            <option>Vespertino</option>
          </select>
        </label>
        <Field
          label="Ano letivo"
          name="ano"
          type="number"
          min={2000}
          max={2100}
          defaultValue={record?.ano || Number(today().slice(0, 4))}
          required
        />
        <label className="span-2">
          Professor regente
          <select
            name="professor_id"
            defaultValue={record?.professor_id || ""}
            required
          >
            <option value="">Selecione um professor ativo</option>
            {teachers
              .filter((t) => t.ativo)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
          </select>
        </label>
      </div>
      {!teachers.some((t) => t.ativo) && (
        <p className="notice error">
          Cadastre ou ative um professor antes de criar a turma.
        </p>
      )}
      <fieldset>
        <legend>Alunos da turma · {selected.length} selecionados</legend>
        <label>
          Buscar alunos
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="student-options">
          {eligible.map((s) => (
            <label
              key={s.id}
              className="check-option"
              hidden={!matches(search, s.nome, s.matricula)}
            >
              <input
                type="checkbox"
                name="alunos"
                value={s.id}
                checked={selected.includes(s.id)}
                onChange={(e) =>
                  setSelected((prev) =>
                    e.target.checked
                      ? [...prev, s.id]
                      : prev.filter((id) => id !== s.id),
                  )
                }
              />
              <span>
                {s.nome}
                <small>{s.matricula}</small>
              </span>
            </label>
          ))}
          {!eligible.length && (
            <p className="muted">Nenhum aluno disponível neste segmento.</p>
          )}
        </div>
      </fieldset>
      <div className="modal-footer">
        <button
          type="button"
          className="secondary"
          onClick={close}
          disabled={pending}
        >
          Cancelar
        </button>
        <button disabled={pending || !teachers.some((t) => t.ativo)}>
          {pending ? "Salvando…" : "Salvar turma"}
        </button>
      </div>
    </form>
  );
}
