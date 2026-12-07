"use client";
import type { SubmitEvent } from "react";
import type {
  ClassModel,
  ClassStudent,
  DiaryRecord,
  ScheduleModel,
} from "@/data/models";
import { createDiaryDraft, diaryRows } from "@/services/diary";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveDiaryAction } from "@/app/actions/diary";
import {
  SUBJECTS,
  TERMS,
  CONCEPTS,
  SEGMENTS,
  grade,
  mean,
  average,
  formatGrade,
} from "@/services/domain.ts";
import { Empty, Notice, useTask, Table } from "./Ui";
export default function Teacher({
  classes,
  selected,
  day,
  term,
  tab,
  students,
  records,
  schedules,
  schedulesAvailable,
}: {
  classes: ClassModel[];
  selected?: ClassModel;
  day: string;
  term: number;
  tab: "diario" | "notas" | "horarios";
  students: ClassStudent[];
  records: DiaryRecord[];
  schedules: ScheduleModel[];
  schedulesAvailable: boolean;
}) {
  const router = useRouter(),
    { run, pending, notice } = useTask();
  const [dirty, setDirty] = useState(false);
  const kind =
    tab === "diario"
      ? "frequencias"
      : tab === "horarios"
        ? "frequencias"
        : selected?.segmento === "PREZINHO"
          ? "conceitos"
          : "notas";
  const [draft, setDraft] = useState(() => createDiaryDraft(students, records));
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  function change(
    id: string,
    field: "status" | "observacao" | "conceito" | "parecer" | "n1" | "n2",
    value: string,
    discipline?: string,
  ) {
    setDirty(true);
    setDraft((prev) => {
      const student = prev[id];
      if (discipline && (field === "n1" || field === "n2")) {
        return {
          ...prev,
          [id]: {
            ...student,
            grades: {
              ...student.grades,
              [discipline]: { ...student.grades[discipline], [field]: value },
            },
          },
        };
      }
      if (field === "status") {
        if (value !== "P" && value !== "F") return prev;
        return { ...prev, [id]: { ...student, status: value } };
      }
      if (field === "n1" || field === "n2") return prev;
      return { ...prev, [id]: { ...student, [field]: value } };
    });
  }
  function choose(key: string, value: string) {
    if (
      dirty &&
      !window.confirm(
        "Há alterações não salvas. Deseja descartá-las e mudar a seleção?",
      )
    )
      return;
    const params = new URLSearchParams({
      turma: selected?.id || "",
      data: day,
      bimestre: String(term),
      tab,
    });
    params.set(key, value);
    router.push(`/professor?${params}`);
  }
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const rows = diaryRows(students, draft, kind);
    const result = await run(
      () =>
        saveDiaryAction({
          turma: selected.id,
          kind,
          data: day,
          bimestre: term,
          rows,
        }),
      kind === "frequencias"
        ? "Chamada salva com sucesso."
        : "Avaliações salvas. O boletim já está atualizado.",
    );
    if (result) setDirty(false);
  }
  function preview(a: string | number, b: string | number) {
    try {
      return mean(grade(a), grade(b));
    } catch {
      return null;
    }
  }
  const present = students.filter((s) => draft[s.id]?.status === "P").length;
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ESPAÇO DO PROFESSOR</p>
          <h1>Diário de classe</h1>
          <p className="muted">
            Cada presença e cada conquista, acompanhadas de perto.
          </p>
        </div>
      </div>
      {!selected ? (
        <section className="card">
          <Empty>
            Nenhuma turma vinculada ao seu usuário. Procure a coordenação.
          </Empty>
        </section>
      ) : (
        <>
          <div className="tabs" role="tablist" aria-label="Diário e avaliações">
            <button
              role="tab"
              aria-selected={tab === "diario"}
              disabled={pending}
              onClick={() => choose("tab", "diario")}
            >
              Frequência
            </button>
            <button
              role="tab"
              aria-selected={tab === "notas"}
              disabled={pending}
              onClick={() => choose("tab", "notas")}
            >
              Notas e avaliações
            </button>
            <button
              role="tab"
              aria-selected={tab === "horarios"}
              disabled={pending}
              onClick={() => choose("tab", "horarios")}
            >
              Horários
            </button>
          </div>
          <Notice value={notice} />
          <section className="card">
            <div className="toolbar">
              <label>
                Turma
                <select
                  value={selected.id}
                  onChange={(e) => choose("turma", e.target.value)}
                  disabled={pending}
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome} · {c.ano} · {c.turno}
                    </option>
                  ))}
                </select>
              </label>
              {tab === "diario" ? (
                <label>
                  Data da aula
                  <input
                    type="date"
                    value={day}
                    min={`${selected.ano}-01-01`}
                    max={`${selected.ano}-12-31`}
                    onChange={(e) => {
                      if (e.target.value) choose("data", e.target.value);
                    }}
                    disabled={pending}
                  />
                </label>
              ) : tab === "notas" ? (
                <label>
                  Bimestre
                  <select
                    value={term}
                    onChange={(e) => choose("bimestre", e.target.value)}
                    disabled={pending}
                  >
                    {TERMS.map((n) => (
                      <option key={n} value={n}>
                        {n}º bimestre
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
            <div className="section-heading">
              <div>
                <h2>{selected.nome}</h2>
                <p className="muted small">
                  {SEGMENTS[selected.segmento]} · {students.length} alunos
                  {kind === "frequencias" &&
                    ` · ${present} presentes · ${students.length - present} faltas`}
                </p>
              </div>
              <span className={`badge ${dirty ? "amber" : "green"}`}>
                {dirty ? "Alterações não salvas" : "Dados carregados"}
              </span>
            </div>
            {tab === "horarios" ? (
              !schedulesAvailable ? (
                <p className="notice error" role="alert">
                  A visualização de horários ainda não está ativada no banco. A
                  coordenação precisa aplicar a migração{" "}
                  <code>20261207140000_school_schedules.sql</code>.
                </p>
              ) : schedules.length ? (
                <Table headers={["Dia", "Horário", "Disciplina", "Sala"]}>
                  {schedules.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>
                          {
                            [
                              "",
                              "Segunda-feira",
                              "Terça-feira",
                              "Quarta-feira",
                              "Quinta-feira",
                              "Sexta-feira",
                              "Sábado",
                            ][item.dia_semana]
                          }
                        </strong>
                      </td>
                      <td>
                        {item.inicio.slice(0, 5)}–{item.fim.slice(0, 5)}
                      </td>
                      <td>{item.disciplina}</td>
                      <td>{item.sala || "—"}</td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <Empty>
                  A coordenação ainda não publicou o horário desta turma.
                </Empty>
              )
            ) : !students.length ? (
              <Empty>
                Nenhum aluno enturmado. A coordenação precisa vincular os
                alunos.
              </Empty>
            ) : (
              <form onSubmit={save}>
                <fieldset disabled={pending} className="plain-fieldset">
                  {kind === "frequencias" && (
                    <Table headers={["Aluno", "Presença", "Observação"]}>
                      {students.map((s) => (
                        <tr key={s.id}>
                          <td>
                            <strong>{s.nome}</strong>
                            <small>{s.matricula}</small>
                          </td>
                          <td>
                            <label className="check-option">
                              <input
                                type="checkbox"
                                checked={draft[s.id].status === "P"}
                                onChange={(e) =>
                                  change(
                                    s.id,
                                    "status",
                                    e.target.checked ? "P" : "F",
                                  )
                                }
                                aria-label={`Presença de ${s.nome}`}
                              />
                              {draft[s.id].status === "P"
                                ? "Presente"
                                : "Falta"}
                            </label>
                          </td>
                          <td>
                            <input
                              aria-label={`Observação sobre ${s.nome}`}
                              value={draft[s.id].observacao}
                              maxLength={160}
                              onChange={(e) =>
                                change(s.id, "observacao", e.target.value)
                              }
                              placeholder="Observação opcional"
                            />
                          </td>
                        </tr>
                      ))}
                    </Table>
                  )}
                  {kind === "conceitos" && (
                    <Table
                      headers={["Aluno", "Conceito", "Parecer descritivo"]}
                    >
                      {students.map((s) => (
                        <tr key={s.id}>
                          <td>
                            <strong>{s.nome}</strong>
                          </td>
                          <td>
                            <select
                              aria-label={`Conceito de ${s.nome}`}
                              value={draft[s.id].conceito}
                              onChange={(e) =>
                                change(s.id, "conceito", e.target.value)
                              }
                            >
                              <option value="">Sem conceito</option>
                              {CONCEPTS.map((c) => (
                                <option key={c}>{c}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <textarea
                              aria-label={`Parecer de ${s.nome}`}
                              maxLength={400}
                              rows={3}
                              value={draft[s.id].parecer}
                              onChange={(e) =>
                                change(s.id, "parecer", e.target.value)
                              }
                              placeholder="Desenvolvimento no bimestre"
                            />
                          </td>
                        </tr>
                      ))}
                    </Table>
                  )}
                  {kind === "notas" && (
                    <div className="table-wrap">
                      <table className="grade-table">
                        <thead>
                          <tr>
                            <th rowSpan={2}>Aluno</th>
                            {SUBJECTS.map((d) => (
                              <th key={d} colSpan={3} scope="colgroup">
                                {d}
                              </th>
                            ))}
                            <th rowSpan={2}>Média geral</th>
                          </tr>
                          <tr>
                            {SUBJECTS.flatMap((d) =>
                              ["N1", "N2", "Média"].map((n) => (
                                <th key={d + n} scope="col">
                                  {n}
                                </th>
                              )),
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {students.map((s) => (
                            <tr key={s.id}>
                              <td>
                                <strong>{s.nome}</strong>
                              </td>
                              {SUBJECTS.flatMap((d) => [
                                ...(["n1", "n2"] as const).map((n) => (
                                  <td key={d + n}>
                                    <input
                                      type="number"
                                      min={0}
                                      max={10}
                                      step="0.1"
                                      inputMode="decimal"
                                      value={draft[s.id].grades[d][n]}
                                      aria-label={`${n.toUpperCase()} de ${d}, ${s.nome}`}
                                      onChange={(e) =>
                                        change(s.id, n, e.target.value, d)
                                      }
                                    />
                                  </td>
                                )),
                                <td key={d + "mean"}>
                                  <output>
                                    {formatGrade(
                                      preview(
                                        draft[s.id].grades[d].n1,
                                        draft[s.id].grades[d].n2,
                                      ),
                                    )}
                                  </output>
                                </td>,
                              ])}
                              <td>
                                <strong>
                                  {formatGrade(
                                    average(
                                      SUBJECTS.map((d) =>
                                        preview(
                                          draft[s.id].grades[d].n1,
                                          draft[s.id].grades[d].n2,
                                        ),
                                      ),
                                    ),
                                  )}
                                </strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="save-bar">
                    <p className="muted small">
                      {kind === "frequencias"
                        ? "Marque a presença e registre as observações da aula."
                        : "Campos vazios não contam como zero. Limpar os campos remove o lançamento."}
                    </p>
                    <button type="submit">
                      {pending
                        ? "Salvando…"
                        : kind === "frequencias"
                          ? "Salvar chamada"
                          : "Salvar avaliações"}
                    </button>
                  </div>
                </fieldset>
              </form>
            )}
          </section>
        </>
      )}
    </>
  );
}
