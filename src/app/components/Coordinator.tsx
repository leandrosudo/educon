"use client";
import type { SubmitEvent } from "react";
import type {
  AccountKind,
  Credentials,
  StudentModel,
  ClassModel,
  TeacherModel,
  ScheduleModel,
  PasswordRecoveryRequest,
} from "@/data/models";
import { AccountForm } from "./AccountForm";
import { ClassForm } from "./ClassForm";
import { useState } from "react";
import Link from "next/link";
import {
  createAccountAction,
  saveClassAction,
  enrollAction,
  deleteClassAction,
  manageAccountAction,
  saveScheduleAction,
  deleteScheduleAction,
  closeSchoolYearAction,
  resolvePasswordRecoveryAction,
} from "@/app/actions/coordinator";
import {
  SEGMENTS,
  SUBJECTS,
  SCHEDULE_PERIODS,
  matches,
  canEnrollInSchoolYear,
} from "@/services/domain.ts";
import { Empty, Modal, Notice, useTask, Table } from "./Ui";
import ScheduleGrid from "./ScheduleGrid";
const labels = {
  inicio: "Visão geral",
  alunos: "Alunos",
  turmas: "Turmas",
  professores: "Professores",
  enturmar: "Enturmação",
  horarios: "Horários",
};
type CoordinatorTab = keyof typeof labels;
type CoordinatorData = {
  students: StudentModel[];
  teachers: TeacherModel[];
  classes: ClassModel[];
  schedules: ScheduleModel[];
  schedulesAvailable: boolean;
  schoolYear: number;
  schoolYearClosed: boolean;
  schoolYearAvailable: boolean;
  closedSchoolYears: number[];
  recoveryRequests: PasswordRecoveryRequest[];
  recoveryRequestsAvailable: boolean;
};
type CoordinatorModal =
  | { type: "account"; kind: AccountKind }
  | { type: "class"; record?: ClassModel }
  | { type: "delete"; kind: "aluno"; record: StudentModel }
  | { type: "delete"; kind: "turma"; record: ClassModel }
  | { type: "schedule"; record?: ScheduleModel };
function isTab(value: string | undefined): value is CoordinatorTab {
  return value !== undefined && Object.hasOwn(labels, value);
}
export default function Coordinator({
  data,
  initialTab,
}: {
  data: CoordinatorData;
  initialTab?: string;
}) {
  const tab = isTab(initialTab) ? initialTab : "inicio";
  const [search, setSearch] = useState(""),
    [modal, setModal] = useState<CoordinatorModal | null>(null),
    [credentials, setCredentials] = useState<Credentials | null>(null),
    [target, setTarget] = useState(""),
    [scheduleClassId, setScheduleClassId] = useState(""),
    [schedulePeriod, setSchedulePeriod] = useState("");
  const { students, teachers, classes, schedules } = data;
  const { run, pending, notice, setNotice } = useTask();
  const editableScheduleClasses = classes.filter(
    (item) => !data.closedSchoolYears.includes(item.ano),
  );
  const scheduleClassLocked =
    modal?.type === "schedule" &&
    Boolean(
      modal.record &&
        data.closedSchoolYears.includes(
          classes.find((item) => item.id === modal.record?.turma_id)?.ano || -1,
        ),
    );
  const scheduleShift =
    classes.find((item) => item.id === scheduleClassId)?.turno || "Matutino";
  const scheduleRecord = modal?.type === "schedule" ? modal.record : undefined;
  const scheduleRecordShift = scheduleRecord
    ? classes.find((item) => item.id === scheduleRecord.turma_id)?.turno
    : undefined;
  const scheduleRecordOutsidePeriods = Boolean(
    scheduleRecord &&
    scheduleRecordShift &&
    !SCHEDULE_PERIODS[scheduleRecordShift].some(
      (period) =>
        period.inicio === scheduleRecord.inicio.slice(0, 5) &&
        period.fim === scheduleRecord.fim.slice(0, 5),
    ),
  );
  const scheduleGroups = classes
    .map((classItem) => ({
      classItem,
      entries: schedules.filter((item) => item.turma_id === classItem.id),
    }))
    .filter(({ classItem, entries }) =>
      matches(
        search,
        classItem.nome,
        classItem.ano,
        ...entries.flatMap((item) => [item.disciplina, item.sala]),
      ),
    );
  const className = (id: string | null) => {
    const c = classes.find((c) => c.id === id);
    return c ? `${c.nome} · ${c.ano}` : "Não enturmado";
  };
  const open = (value: CoordinatorModal) => {
    setNotice(null);
    if (value.type === "schedule") {
      const classId =
        value.record?.turma_id || editableScheduleClasses[0]?.id || "";
      const shift = classes.find((item) => item.id === classId)?.turno;
      const period =
        value.record && shift
          ? SCHEDULE_PERIODS[shift].find(
              (item) =>
                item.inicio === value.record?.inicio.slice(0, 5) &&
                item.fim === value.record?.fim.slice(0, 5),
            )
          : undefined;
      setScheduleClassId(classId);
      setSchedulePeriod(period ? `${period.inicio}-${period.fim}` : "");
    }
    setModal(value);
  };
  const close = () => {
    if (!pending) setModal(null);
  };
  async function closeSchoolYear() {
    if (
      !window.confirm(
        `Encerrar o ano letivo de ${data.schoolYear}? Os registros desse ano ficarão bloqueados para alterações. Os alunos poderão ser transferidos para um ano posterior aberto.`,
      )
    )
      return;
    await run(
      closeSchoolYearAction,
      `Ano letivo ${data.schoolYear} encerrado. Os registros foram preservados e bloqueados.`,
    );
  }
  async function resolveRecoveryRequest(id: string) {
    await run(
      () => resolvePasswordRecoveryAction(id),
      "Solicitação marcada como atendida.",
    );
  }
  async function submitAccount(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (modal?.type !== "account") return;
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
  async function submitClass(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (modal?.type !== "class") return;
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
  async function submitSchedule(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (modal?.type !== "schedule") return;
    const form = new FormData(event.currentTarget);
    const result = await run(
      () =>
        saveScheduleAction({
          ...Object.fromEntries(form),
          id: modal.record?.id,
        }),
      "Horário salvo com sucesso.",
    );
    if (result) setModal(null);
  }
  async function confirmDelete() {
    if (modal?.type !== "delete") return;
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
        <div className="school-year-control">
          <span className={`badge ${data.schoolYearClosed ? "green" : "amber"}`}>
            Ano {data.schoolYear} ·{" "}
            {data.schoolYearClosed ? "Encerrado" : "Em andamento"}
          </span>
          <button
            className="danger ghost"
            disabled={
              pending ||
              data.schoolYearClosed ||
              !data.schoolYearAvailable
            }
            onClick={closeSchoolYear}
          >
            {data.schoolYearClosed ? "Ano encerrado" : "Fechar ano letivo"}
          </button>
        </div>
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
      {!modal && !data.schedulesAvailable && (
        <p className="notice error" role="alert">
          O gerenciamento de horários ainda não está ativado no banco. Aplique a
          migração <code>20261207140000_school_schedules.sql</code> pelo SQL
          Editor do Supabase. Depois, aplique também a migração{" "}
          <code>20261209100000_fixed_school_schedule_periods.sql</code>.
        </p>
      )}
      {!modal && !data.schoolYearAvailable && (
        <p className="notice error" role="alert">
          O fechamento do ano letivo ainda não está ativado no banco. Aplique a
          migração{" "}
          <code>20261208110000_password_recovery_and_school_year_close.sql</code>.
        </p>
      )}
      {!modal && !data.recoveryRequestsAvailable && (
        <p className="notice error" role="alert">
          As solicitações de recuperação ainda não estão ativadas no banco.
          Aplique a migração{" "}
          <code>20261208110000_password_recovery_and_school_year_close.sql</code>.
        </p>
      )}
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
          {data.recoveryRequestsAvailable && (
            <section className="card">
              <div className="section-heading">
                <div>
                  <h2>Solicitações de recuperação de acesso</h2>
                  <p className="muted">
                    Após orientar o usuário sobre a redefinição, marque a
                    solicitação como atendida.
                  </p>
                </div>
              </div>
              {!data.recoveryRequests.length ? (
                <p className="muted">Não há solicitações pendentes.</p>
              ) : (
                <Table headers={["Usuário ou e-mail informado", "Solicitada em", "Ação"]}>
                  {data.recoveryRequests.map((request) => (
                    <tr key={request.id}>
                      <td>{request.identifier}</td>
                      <td>
                        {new Intl.DateTimeFormat("pt-BR", {
                          dateStyle: "short",
                          timeStyle: "short",
                          timeZone: "America/Fortaleza",
                        }).format(new Date(request.requested_at))}
                      </td>
                      <td>
                        <button
                          className="secondary compact"
                          disabled={pending}
                          onClick={() => resolveRecoveryRequest(request.id)}
                        >
                          Marcar como atendida
                        </button>
                      </td>
                    </tr>
                  ))}
                </Table>
              )}
            </section>
          )}
        </>
      )}
      {tab !== "inicio" && (
        <section className="card">
          <div className="section-heading">
            <h2>{labels[tab]}</h2>
            {tab !== "enturmar" && (
              <button
                disabled={
                  tab === "horarios" && !data.schedulesAvailable
                }
                onClick={() =>
                  open(
                    tab === "horarios"
                      ? { type: "schedule" }
                      : tab === "turmas"
                        ? { type: "class" }
                        : {
                            type: "account",
                            kind: tab === "alunos" ? "aluno" : "professor",
                          },
                  )
                }
              >
                +{" "}
                {tab === "turmas"
                  ? "Criar turma"
                  : tab === "horarios"
                    ? "Novo horário"
                    : "Novo cadastro"}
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
            {tab === "horarios" && (
              <>
                {!schedules.length && classes.length > 0 && (
                  <p className="muted">
                    Nenhum horário cadastrado. As grades abaixo já mostram os
                    períodos disponíveis.
                  </p>
                )}
                {scheduleGroups.map(({ classItem, entries }) => (
                  <section className="schedule-group" key={classItem.id}>
                    <div className="section-heading">
                      <div>
                        <h3>{classItem.nome}</h3>
                        <p className="muted small">
                          Ano letivo {classItem.ano} · {classItem.turno}
                        </p>
                      </div>
                    </div>
                    <ScheduleGrid
                      schedules={entries}
                      shift={classItem.turno}
                      renderEntry={(item) => (
                        <>
                          <strong>{item.disciplina}</strong>
                          {item.sala && <small>{item.sala}</small>}
                          <div className="row-actions">
                            <button
                              className="ghost"
                              disabled={
                                pending ||
                                data.closedSchoolYears.includes(
                                  classes.find((c) => c.id === item.turma_id)
                                    ?.ano || -1,
                                )
                              }
                              onClick={() =>
                                open({ type: "schedule", record: item })
                              }
                            >
                              Editar
                            </button>
                            <button
                              className="danger ghost"
                              disabled={
                                pending ||
                                data.closedSchoolYears.includes(
                                  classes.find((c) => c.id === item.turma_id)
                                    ?.ano || -1,
                                )
                              }
                              onClick={() =>
                                run(
                                  () => deleteScheduleAction(item.id),
                                  "Horário excluído.",
                                )
                              }
                            >
                              Excluir
                            </button>
                          </div>
                        </>
                      )}
                    />
                  </section>
                ))}
                {!scheduleGroups.length && (
                  <Empty>
                    {classes.length
                      ? "Nenhuma turma encontrada para essa busca."
                      : "Cadastre uma turma para montar o horário."}
                  </Empty>
                )}
              </>
            )}
            {tab === "enturmar" && (
              <label>
                Turma de destino
                <select
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value="">Selecione uma turma</option>
                  {classes.map((c) => (
                    <option
                      key={c.id}
                      value={c.id}
                      disabled={data.closedSchoolYears.includes(c.ano)}
                    >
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
                      {t.cpf?.replace(
                        /(\d{3})(\d{3})(\d{3})(\d{2})/,
                        "$1.$2.$3-$4",
                      ) || "Não informado"}
                    </td>
                    <td>
                      <span className={`badge ${t.ativo ? "green" : ""}`}>
                        {t.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="ghost"
                        disabled={
                          pending
                        }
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
                          disabled={
                            pending ||
                            data.closedSchoolYears.includes(c.ano)
                          }
                          onClick={() => open({ type: "class", record: c })}
                        >
                          Editar
                        </button>
                        <button
                          className="danger ghost"
                          disabled={
                            pending ||
                            data.closedSchoolYears.includes(c.ano)
                          }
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
                              !canEnrollInSchoolYear(
                                classes.find((c) => c.id === s.turma_id)?.ano,
                                classes.find((c) => c.id === target)?.ano,
                                data.closedSchoolYears,
                              ) ||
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
                              disabled={
                                pending ||
                                data.closedSchoolYears.includes(
                                  classes.find((c) => c.id === s.turma_id)?.ano ||
                                    -1,
                                )
                              }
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
                : tab === "horarios"
                  ? schedules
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
                : modal.type === "schedule"
                  ? modal.record
                    ? "Editar horário"
                    : "Novo horário"
                  : `Excluir ${modal.kind}`
          }
          close={close}
          busy={pending}
        >
          <Notice value={notice} />
          {modal.type === "account" && (
            <AccountForm
              kind={modal.kind}
              pending={pending}
              onSubmit={submitAccount}
              close={close}
            />
          )}
          {modal.type === "class" && (
            <ClassForm
              record={modal.record}
              students={students}
              teachers={teachers}
              classes={classes}
              closedYears={data.closedSchoolYears}
              pending={pending}
              submit={submitClass}
              close={close}
            />
          )}
          {modal.type === "schedule" && (
            <form onSubmit={submitSchedule}>
              {scheduleClassLocked && (
                <p className="notice error" role="alert">
                  O ano letivo de {data.schoolYear} foi encerrado. Este horário
                  está disponível somente para consulta.
                </p>
              )}
              {!editableScheduleClasses.length && (
                <p className="notice error" role="alert">
                  Não há turmas abertas para receber alterações de horário.
                </p>
              )}
              {scheduleRecordOutsidePeriods && (
                <p className="notice" role="status">
                  Este horário antigo está fora dos períodos definidos.
                  Selecione um novo período para atualizá-lo.
                </p>
              )}
              <fieldset
                disabled={
                  pending ||
                  scheduleClassLocked ||
                  !editableScheduleClasses.length
                }
                className="plain-fieldset"
              >
                <div className="form-grid">
                  <label>
                    Turma
                    <select
                      name="turma_id"
                      required
                      value={scheduleClassId}
                      onChange={(event) => {
                        setScheduleClassId(event.target.value);
                        setSchedulePeriod("");
                      }}
                    >
                      <option value="" disabled>
                        Selecione uma turma
                      </option>
                      {classes.map((item) => (
                        <option
                          key={item.id}
                          value={item.id}
                          disabled={
                            data.closedSchoolYears.includes(item.ano)
                          }
                        >
                          {item.nome} · {item.ano} · {item.turno}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Intervalo da aula
                    <select
                      name="periodo"
                      required
                      value={schedulePeriod}
                      onChange={(event) =>
                        setSchedulePeriod(event.target.value)
                      }
                    >
                      <option value="" disabled>
                        Selecione um intervalo
                      </option>
                      {SCHEDULE_PERIODS[scheduleShift].map((period) => (
                        <option
                          key={`${period.inicio}-${period.fim}`}
                          value={`${period.inicio}-${period.fim}`}
                        >
                          {period.inicio}–{period.fim}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Dia da semana
                    <select
                      name="dia_semana"
                      required
                      defaultValue={String(modal.record?.dia_semana || 1)}
                    >
                      <option value="1">Segunda-feira</option>
                      <option value="2">Terça-feira</option>
                      <option value="3">Quarta-feira</option>
                      <option value="4">Quinta-feira</option>
                      <option value="5">Sexta-feira</option>
                      <option value="6">Sábado</option>
                    </select>
                  </label>
                  <label className="span-2">
                    Disciplina
                    <select
                      name="disciplina"
                      required
                      defaultValue={modal.record?.disciplina || ""}
                    >
                      <option value="" disabled>
                        Selecione uma disciplina
                      </option>
                      {SUBJECTS.map((subject) => (
                        <option key={subject} value={subject}>
                          {subject}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="span-2">
                    Sala
                    <input
                      name="sala"
                      maxLength={40}
                      defaultValue={modal.record?.sala || ""}
                      placeholder="Ex.: Sala 12"
                    />
                  </label>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="secondary"
                    onClick={close}
                    disabled={pending}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={
                      pending ||
                      scheduleClassLocked ||
                      !editableScheduleClasses.length
                    }
                  >
                    {pending ? "Salvando…" : "Salvar horário"}
                  </button>
                </div>
              </fieldset>
            </form>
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
function Stat({
  title,
  value,
  hint,
}: {
  title: string;
  value: number;
  hint: string;
}) {
  return (
    <article className="stat">
      <p>{title}</p>
      <strong>{value}</strong>
      <small>{hint}</small>
    </article>
  );
}
