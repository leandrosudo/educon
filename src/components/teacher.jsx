"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveDiaryAction } from "@/app/actions";
import {
  SUBJECTS,
  TERMS,
  CONCEPTS,
  SEGMENTS,
  grade,
  mean,
  average,
  formatGrade,
} from "@/lib/domain.mjs";
import { Empty, Notice, useTask, Table } from "./ui";
export default function Teacher({
  classes,
  selected,
  day,
  term,
  tab,
  students,
  records,
}) {
  const router = useRouter(),
    { run, pending, notice } = useTask();
  const [dirty, setDirty] = useState(false);
  const kind =
    tab === "diario"
      ? "frequencias"
      : selected?.segmento === "PREZINHO"
        ? "conceitos"
        : "notas";
  const [draft, setDraft] = useState(() =>
    Object.fromEntries(
      students.map((s) => [
        s.id,
        kind === "frequencias"
          ? {
              status: records.find((r) => r.aluno_id === s.id)?.status || "P",
              observacao:
                records.find((r) => r.aluno_id === s.id)?.observacao || "",
            }
          : kind === "conceitos"
            ? {
                conceito:
                  records.find((r) => r.aluno_id === s.id)?.conceito || "",
                parecer:
                  records.find((r) => r.aluno_id === s.id)?.parecer || "",
              }
            : Object.fromEntries(
                SUBJECTS.map((d) => {
                  const r = records.find(
                    (r) => r.aluno_id === s.id && r.disciplina === d,
                  );
                  return [d, { n1: r?.n1 ?? "", n2: r?.n2 ?? "" }];
                }),
              ),
      ]),
    ),
  );
  useEffect(() => {
    const guard = (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  function change(id, field, value, discipline) {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      [id]: discipline
        ? {
            ...prev[id],
            [discipline]: { ...prev[id][discipline], [field]: value },
          }
        : { ...prev[id], [field]: value },
    }));
  }
  function choose(key, value) {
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
  async function save(event) {
    event.preventDefault();
    const rows = students.flatMap((s) =>
      kind === "notas"
        ? SUBJECTS.map((disciplina) => ({
            aluno_id: s.id,
            disciplina,
            ...draft[s.id][disciplina],
          }))
        : [{ aluno_id: s.id, ...draft[s.id] }],
    );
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
  function preview(a, b) {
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
      {!classes.length ? (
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
              ) : (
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
              )}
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
            {!students.length ? (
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
                                ...["n1", "n2"].map((n) => (
                                  <td key={d + n}>
                                    <input
                                      type="number"
                                      min={0}
                                      max={10}
                                      step="0.1"
                                      inputMode="decimal"
                                      value={draft[s.id][d][n]}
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
                                        draft[s.id][d].n1,
                                        draft[s.id][d].n2,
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
                                          draft[s.id][d].n1,
                                          draft[s.id][d].n2,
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
