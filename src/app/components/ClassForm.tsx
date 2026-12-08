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
  teacherHasClassInShift,
} from "@/services/domain.ts";
import { Field } from "./Ui";

export function ClassForm({
  record,
  students,
  teachers,
  classes,
  closedYears,
  pending,
  submit,
  close,
}: {
  record?: ClassModel;
  students: StudentModel[];
  teachers: TeacherModel[];
  classes: ClassModel[];
  closedYears: number[];
  pending: boolean;
  submit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  close: () => void;
}) {
  const [segment, setSegment] = useState<Segment>(
      record?.segmento || "PREZINHO",
    ),
    [search, setSearch] = useState("");
  const [shift, setShift] = useState<ClassModel["turno"]>(
    record?.turno || "Matutino",
  );
  const [year, setYear] = useState(
    String(record?.ano || Number(today().slice(0, 4))),
  );
  const [teacherId, setTeacherId] = useState(record?.professor_id || "");
  const availableTeachers = teachers.filter(
    (teacher) =>
      teacher.ativo &&
      !teacherHasClassInShift(
        classes,
        teacher.id,
        shift,
        Number(year),
        record?.id,
      ),
  );
  const selectedTeacher = availableTeachers.some((t) => t.id === teacherId)
    ? teacherId
    : "";
  const yearClosed =
    closedYears.includes(Number(year)) ||
    (record !== undefined && closedYears.includes(record.ano));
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
          <select
            name="turno"
            value={shift}
            onChange={(e) => {
              if (
                e.target.value === "Matutino" ||
                e.target.value === "Vespertino"
              )
                setShift(e.target.value);
            }}
          >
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
          value={year}
          onChange={(e) => setYear(e.target.value)}
          required
        />
        <label className="span-2">
          Professor regente
          <select
            name="professor_id"
            value={selectedTeacher}
            onChange={(e) => setTeacherId(e.target.value)}
            required
          >
            <option value="">Selecione um professor disponível</option>
            {availableTeachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted">
        Cada professor pode assumir uma turma por turno em cada ano letivo.
      </p>
      {!availableTeachers.length && (
        <p className="notice error">
          {teachers.some((t) => t.ativo)
            ? "Nenhum professor disponível para este turno e ano letivo. Selecione outro turno ou cadastre outro professor."
            : "Cadastre ou ative um professor antes de criar a turma."}
        </p>
      )}
      {yearClosed && (
        <p className="notice error" role="alert">
          O ano letivo selecionado está encerrado. Esta turma não pode ser
          criada, editada ou receber alterações.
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
        <button disabled={pending || !selectedTeacher || yearClosed}>
          {pending ? "Salvando…" : "Salvar turma"}
        </button>
      </div>
    </form>
  );
}
