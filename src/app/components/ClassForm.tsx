"use client";
import { useState, type SubmitEvent } from "react";
import type { ClassModel, StudentModel, TeacherModel } from "@/data/models";
import type { Segment } from "@/data/database";
import {
  CLASS_NAMES,
  SEGMENTS,
  isSegment,
  matches,
  today,
} from "@/services/domain.ts";
import { Field } from "./Ui";

export function ClassForm({
  record,
  students,
  teachers,
  pending,
  submit,
  close,
}: {
  record?: ClassModel;
  students: StudentModel[];
  teachers: TeacherModel[];
  pending: boolean;
  submit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  close: () => void;
}) {
  const [segment, setSegment] = useState<Segment>(
      record?.segmento || "PREZINHO",
    ),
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
              if (isSegment(e.target.value)) setSegment(e.target.value);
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
