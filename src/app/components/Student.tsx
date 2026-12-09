"use client";
import type {
  StudentModel,
  ClassModel,
  GradeModel,
  ConceptModel,
  AttendanceModel,
  ScheduleModel,
} from "@/data/models";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  SUBJECTS,
  AREAS,
  TERMS,
  mean,
  average,
  formatGrade,
  frequency,
  SEGMENTS,
} from "@/services/domain.ts";
import {
  Empty,
  Table,
  PrintButton,
  RefreshButton,
  useRefreshOnFocus,
} from "./Ui";
import ScheduleGrid from "./ScheduleGrid";
export default function Student({
  student,
  classes,
  selected,
  grades,
  concepts,
  attendance,
  schedules,
  schedulesAvailable,
  initialTab,
}: {
  student: StudentModel;
  classes: ClassModel[];
  selected?: ClassModel;
  grades: GradeModel[];
  concepts: ConceptModel[];
  attendance: AttendanceModel[];
  schedules: ScheduleModel[];
  schedulesAvailable: boolean;
  initialTab?: string;
}) {
  useRefreshOnFocus();
  const router = useRouter(),
    summary = frequency(attendance),
    infantil = selected?.segmento === "PREZINHO";
  const tabs = {
    notas: "Notas",
    frequencia: "Frequência",
    horarios: "Horários",
  };
  type StudentTab = keyof typeof tabs;
  const tab: StudentTab =
    initialTab === "frequencia" || initialTab === "horarios"
      ? initialTab
      : "notas";
  const concept = (term: number) =>
    concepts.find((c) => c.bimestre === term)?.conceito;
  const code = (value: string | undefined) =>
    value === "Desenvolvimento Satisfatório"
      ? "D"
      : value === "Em Desenvolvimento"
        ? "EM"
        : "—";
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ESPAÇO DO ALUNO</p>
          <h1>Meu painel</h1>
          <p className="muted">
            Acompanhe seu desenvolvimento ao longo do ano.
          </p>
        </div>
        <div className="row-actions no-print">
          <RefreshButton />
          <PrintButton />
        </div>
      </div>
      <section className="card student-info">
        <div>
          <h2>{student.nome}</h2>
          <p className="muted">
            Matrícula {student.matricula} · {SEGMENTS[student.segmento]}
          </p>
          {!student.turma_id && (
            <p className="notice">
              Você ainda não está enturmado. Procure a coordenação.
            </p>
          )}
        </div>
        {selected && (
          <label className="no-print">
            Turma / ano letivo
            <select
              value={selected.id}
              onChange={(e) =>
                router.push(`/aluno?turma=${e.target.value}&aba=${tab}`)
              }
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} · {c.ano}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>
      {!selected ? (
        <section className="card">
          <Empty>
            Seu boletim estará disponível após a enturmação e os primeiros
            lançamentos.
          </Empty>
        </section>
      ) : (
        <>
          <nav className="tabs" aria-label="Seções do painel do aluno">
            {Object.entries(tabs).map(([key, label]) => (
              <Link
                key={key}
                href={`/aluno?turma=${selected.id}&aba=${key}`}
                aria-current={tab === key ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>

          {tab === "notas" && (
            <section className="card">
              <div className="section-heading">
                <div>
                  <h2>
                    {infantil
                      ? "Desenvolvimento e aprendizagem"
                      : "Boletim de notas"}
                  </h2>
                  <p className="muted">
                    {selected.nome} · Ano letivo {selected.ano}
                  </p>
                </div>
                <span className="badge">{SEGMENTS[selected.segmento]}</span>
              </div>
              {infantil ? (
                <>
                  <Table
                    headers={[
                      "Área de desenvolvimento",
                      ...TERMS.map((n) => `${n}º bim.`),
                    ]}
                  >
                    {AREAS.map((area) => (
                      <tr key={area}>
                        <td>
                          <strong>{area}</strong>
                        </td>
                        {TERMS.map((n) => (
                          <td key={n}>{code(concept(n))}</td>
                        ))}
                      </tr>
                    ))}
                  </Table>
                  <p className="muted small">
                    D — Desenvolvimento Satisfatório · EM — Em Desenvolvimento.
                  </p>
                  {concepts.map((c) => (
                    <article className="report" key={c.id}>
                      <h3>
                        {c.bimestre}º bimestre ·{" "}
                        {c.conceito || "Conceito não informado"}
                      </h3>
                      <p>{c.parecer || "Sem parecer descritivo."}</p>
                    </article>
                  ))}
                </>
              ) : (
                <>
                  <Table
                    headers={[
                      "Disciplina",
                      ...TERMS.map((n) => `${n}º bim.`),
                      "Média parcial / final",
                    ]}
                  >
                    {SUBJECTS.map((d) => {
                      const values = TERMS.map((term) => {
                        const g = grades.find(
                          (g) => g.disciplina === d && g.bimestre === term,
                        );
                        return g ? mean(g.n1, g.n2) : null;
                      });
                      return (
                        <tr key={d}>
                          <td>
                            <strong>{d}</strong>
                          </td>
                          {values.map((n, i) => (
                            <td key={i}>{formatGrade(n)}</td>
                          ))}
                          <td>
                            <strong>{formatGrade(average(values))}</strong>
                            <small>
                              {values.every(Number.isFinite)
                                ? "Final"
                                : "Parcial"}
                            </small>
                          </td>
                        </tr>
                      );
                    })}
                  </Table>
                  <p className="muted small">
                    Cada bimestre usa a média de N1 e N2. A média parcial
                    considera somente bimestres completos; a final estará
                    disponível após os quatro bimestres.
                  </p>
                </>
              )}
              {!(infantil ? concepts.length : grades.length) && (
                <p className="notice">
                  Ainda não há avaliações lançadas para esta turma.
                </p>
              )}
            </section>
          )}

          {tab === "frequencia" && (
            <>
              <div className="stats">
                <article className="stat">
                  <p>Frequência</p>
                  <strong>
                    {summary.percentual === null
                      ? "—"
                      : `${summary.percentual}%`}
                  </strong>
                  <small>{summary.total} aulas registradas</small>
                </article>
                <article className="stat">
                  <p>Presenças</p>
                  <strong>{summary.presentes}</strong>
                  <small>Na turma selecionada</small>
                </article>
                <article className="stat">
                  <p>Faltas</p>
                  <strong>{summary.faltas}</strong>
                  <small>Na turma selecionada</small>
                </article>
              </div>
              <section className="card">
                <h2>Histórico de frequência</h2>
                {attendance.length ? (
                  <Table headers={["Data", "Situação", "Observação"]}>
                    {attendance.map((r) => (
                      <tr key={r.id}>
                        <td>{r.data.split("-").reverse().join("/")}</td>
                        <td>
                          <span
                            className={`badge ${r.status === "P" ? "green" : "amber"}`}
                          >
                            {r.status === "P" ? "Presente" : "Falta"}
                          </span>
                        </td>
                        <td>{r.observacao || "—"}</td>
                      </tr>
                    ))}
                  </Table>
                ) : (
                  <Empty>Nenhuma chamada registrada.</Empty>
                )}
              </section>
            </>
          )}

          {tab === "horarios" && (
            <section className="card">
              <div className="section-heading">
                <div>
                  <h2>Horário da turma</h2>
                  <p className="muted">
                    {selected.nome} · Ano letivo {selected.ano}
                  </p>
                </div>
                <span className="badge">{selected.turno}</span>
              </div>
              {!schedulesAvailable ? (
                <p className="notice error" role="alert">
                  A visualização de horários ainda não está ativada no banco. A
                  coordenação precisa aplicar a migração{" "}
                  <code>20261207140000_school_schedules.sql</code> e depois{" "}
                  <code>20261209100000_fixed_school_schedule_periods.sql</code>.
                </p>
              ) : (
                <>
                  {!schedules.length && (
                    <p className="muted">
                      A coordenação ainda não publicou aulas para esta turma.
                    </p>
                  )}
                  <ScheduleGrid schedules={schedules} shift={selected.turno} />
                </>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}
