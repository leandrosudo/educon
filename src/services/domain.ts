import {
  SEGMENTS,
  CLASS_NAMES,
  SUBJECTS,
  CONCEPTS,
  TERMS,
  HOME,
} from "../data/data.ts";
import type { ClassModel, ForumAudience } from "../data/models.ts";
export * from "../data/data.ts";
export const digits = (value: unknown) =>
  String(value ?? "").replace(/\D/g, "");
export const normalize = (value: unknown) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const matches = (query: string, ...values: unknown[]) =>
  normalize(values.join(" ")).includes(normalize(query).trim());
export function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function validCpf(value: unknown) {
  const d = digits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const check = (n: number) => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i);
    return ((sum * 10) % 11) % 10;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}
export function teacherUsername(name: string) {
  const parts = normalize(name)
    .trim()
    .split(/\s+/)
    .filter((x) => x && !x.includes("."));
  if (parts.length < 2) throw new Error("Informe nome e sobrenome.");
  return `${parts[0]}.${parts.at(-1)}`.replace(/[^a-z0-9.]/g, "");
}
export function text(value: unknown, label: string, min = 1, max = 160) {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max
  )
    throw new Error(`${label}: informe entre ${min} e ${max} caracteres.`);
  return value.trim();
}
export function uuid(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    throw new Error("Identificador inválido.");
  return value;
}
export function date(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new Error("Data inválida.");
  return value;
}
export function password(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length < 10 ||
    value.length > 128 ||
    !/[a-zA-Z]/.test(value) ||
    !/\d/.test(value)
  )
    throw new Error("Use de 10 a 128 caracteres, com letras e números.");
  return value;
}
export function accountInput(kind: unknown, input: unknown) {
  const data = objectInput(input);
  if (kind !== "aluno" && kind !== "professor")
    throw new Error("Tipo de cadastro inválido.");
  const clean = {
    nome: text(data.nome, "Nome", 3, 120),
    email: text(data.email, "E-mail", 5, 254).toLowerCase(),
    telefone: digits(data.telefone),
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email))
    throw new Error("E-mail inválido.");
  if (![10, 11].includes(clean.telefone.length))
    throw new Error("Telefone inválido. Informe DDD e número.");
  if (kind === "professor") {
    teacherUsername(clean.nome);
    const cpf = digits(data.cpf);
    if (!validCpf(cpf)) throw new Error("CPF inválido.");
    return { ...clean, cpf };
  }
  if (!isSegment(data.segmento)) throw new Error("Segmento inválido.");
  const nascimento = date(data.nascimento);
  if (nascimento > today() || nascimento < "1900-01-01")
    throw new Error("Data de nascimento inválida.");
  return {
    ...clean,
    segmento: data.segmento,
    nascimento,
    responsavel: text(data.responsavel, "Responsável", 3, 120),
  };
}

export function classInput(input: unknown) {
  const data = objectInput(input);
  if (
    !isSegment(data.segmento) ||
    typeof data.nome !== "string" ||
    !CLASS_NAMES[data.segmento].includes(data.nome)
  )
    throw new Error("Selecione uma turma válida para o segmento.");
  if (data.turno !== "Matutino" && data.turno !== "Vespertino")
    throw new Error("Turno inválido.");
  const ano = Number(data.ano);
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100)
    throw new Error("Ano letivo inválido.");
  if (!Array.isArray(data.alunos) || data.alunos.length > 200)
    throw new Error("Seleção de alunos inválida.");
  return {
    id: data.id ? uuid(data.id) : null,
    nome: data.nome,
    segmento: data.segmento,
    turno: data.turno,
    ano,
    professor_id: uuid(data.professor_id),
    alunos: [...new Set(data.alunos.map(uuid))],
  };
}
export function teacherHasClassInShift(
  classes: Pick<ClassModel, "id" | "professor_id" | "turno" | "ano">[],
  teacherId: string,
  shift: ClassModel["turno"],
  year: number,
  editingId?: string,
) {
  return classes.some(
    (item) =>
      item.id !== editingId &&
      item.professor_id === teacherId &&
      item.turno === shift &&
      item.ano === year,
  );
}
export function canEnrollInSchoolYear(
  currentYear: number | undefined,
  targetYear: number | undefined,
  closedYears: readonly number[],
) {
  return (
    targetYear !== undefined &&
    !closedYears.includes(targetYear) &&
    (currentYear === undefined ||
      !closedYears.includes(currentYear) ||
      targetYear > currentYear)
  );
}
export function grade(value: unknown) {
  if (value === null || value === "" || value === undefined) return null;
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && !value.trim())
  )
    throw new Error("Nota inválida.");
  const n = typeof value === "number" ? value : Number(value.replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 10)
    throw new Error("As notas devem estar entre 0 e 10.");
  return Math.round(n * 10) / 10;
}
export function mean(
  a: number | null | undefined,
  b: number | null | undefined,
) {
  return typeof a === "number" &&
    typeof b === "number" &&
    Number.isFinite(a) &&
    Number.isFinite(b)
    ? Math.round((a + b) * 5) / 10
    : null;
}
export function average(values: (number | null | undefined)[]) {
  const valid = values.filter(
    (value): value is number =>
      typeof value === "number" && Number.isFinite(value),
  );
  return valid.length
    ? Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10
    : null;
}
export const formatGrade = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n)
    ? n.toLocaleString("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
    : "—";
export function frequency(rows: { status: string }[]) {
  const total = rows.length,
    presentes = rows.filter((x) => x.status === "P").length;
  return {
    total,
    presentes,
    faltas: total - presentes,
    percentual: total ? Math.round((presentes / total) * 100) : null,
  };
}
export const SCHEDULE_PERIODS = {
  Matutino: [
    { inicio: "07:00", fim: "07:50" },
    { inicio: "07:50", fim: "08:40" },
    { inicio: "08:40", fim: "09:30" },
    { inicio: "09:50", fim: "10:40" },
    { inicio: "10:40", fim: "11:30" },
    { inicio: "11:30", fim: "12:20" },
  ],
  Vespertino: [
    { inicio: "13:00", fim: "13:50" },
    { inicio: "13:50", fim: "14:40" },
    { inicio: "14:40", fim: "15:30" },
    { inicio: "15:50", fim: "16:40" },
    { inicio: "16:40", fim: "17:30" },
    { inicio: "17:30", fim: "18:20" },
  ],
} as const satisfies Record<
  ClassModel["turno"],
  readonly { inicio: string; fim: string }[]
>;
export const SCHEDULE_BREAKS = {
  Matutino: { afterPeriods: 3, inicio: "09:30", fim: "09:50" },
  Vespertino: { afterPeriods: 3, inicio: "15:30", fim: "15:50" },
} as const satisfies Record<
  ClassModel["turno"],
  { afterPeriods: number; inicio: string; fim: string }
>;
export function scheduleInput(input: unknown, shift: ClassModel["turno"]) {
  const data = objectInput(input);
  const weekday = Number(data.dia_semana);
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 6)
    throw new Error("Dia da semana inválido.");
  const period = SCHEDULE_PERIODS[shift].find(
    (item) => `${item.inicio}-${item.fim}` === data.periodo,
  );
  if (!period)
    throw new Error("Selecione um intervalo válido para o turno da turma.");
  const disciplina = text(data.disciplina, "Disciplina", 1, 80);
  if (!SUBJECTS.includes(disciplina))
    throw new Error("Selecione uma disciplina válida.");
  return {
    id: data.id ? uuid(data.id) : null,
    turma_id: uuid(data.turma_id),
    dia_semana: weekday,
    inicio: period.inicio,
    fim: period.fim,
    disciplina,
    sala: text(data.sala ?? "", "Sala", 0, 40),
  };
}
export function diaryInput(input: unknown) {
  const data = objectInput(input);
  const turma = uuid(data.turma),
    kind = data.kind;
  if (kind !== "frequencias" && kind !== "notas" && kind !== "conceitos")
    throw new Error("Lançamento inválido.");
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000)
    throw new Error("Selecione alunos para salvar.");
  const bimestre = Number(data.bimestre ?? 1);
  if (!TERMS.includes(bimestre)) throw new Error("Bimestre inválido.");
  const seen = new Set();
  const rows = data.rows.map((input: unknown) => {
    const row = objectInput(input);
    const aluno_id = uuid(row.aluno_id),
      key = `${aluno_id}:${kind === "notas" ? row.disciplina : ""}`;
    if (seen.has(key)) throw new Error("Aluno ou disciplina repetidos.");
    seen.add(key);
    if (kind === "frequencias") {
      if (row.status !== "P" && row.status !== "F")
        throw new Error("Presença inválida.");
      return {
        aluno_id,
        status: row.status,
        observacao: text(row.observacao ?? "", "Observação", 0, 160),
      };
    }
    if (kind === "conceitos") {
      const conceito = row.conceito || "";
      if (
        typeof conceito !== "string" ||
        (conceito && !CONCEPTS.includes(conceito))
      )
        throw new Error("Conceito inválido.");
      return {
        aluno_id,
        conceito,
        parecer: text(row.parecer ?? "", "Parecer", 0, 400),
      };
    }
    if (
      typeof row.disciplina !== "string" ||
      !SUBJECTS.includes(row.disciplina)
    )
      throw new Error("Disciplina inválida.");
    return {
      aluno_id,
      disciplina: row.disciplina,
      n1: grade(row.n1),
      n2: grade(row.n2),
    };
  });
  return {
    turma,
    kind,
    data: kind === "frequencias" ? date(data.data) : null,
    bimestre,
    rows,
  };
}

export function objectInput(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Dados inválidos.");
  return value as Record<string, unknown>;
}
export const FORUM_AUDIENCES: Record<ForumAudience, string> = {
  alunos: "Alunos",
  professores: "Professores",
  ambos: "Alunos e professores",
};
export const FORUM_IMAGE_BUCKET = "educon-forum";
export const FORUM_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const FORUM_IMAGE_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
type ForumImageType = keyof typeof FORUM_IMAGE_EXTENSIONS;
function isForumImageType(value: string): value is ForumImageType {
  return Object.hasOwn(FORUM_IMAGE_EXTENSIONS, value);
}
export function isForumAudience(value: unknown): value is ForumAudience {
  return typeof value === "string" && Object.hasOwn(FORUM_AUDIENCES, value);
}
export function forumNoticeInput(input: unknown) {
  const data = objectInput(input);
  if (!isForumAudience(data.publico_alvo))
    throw new Error("Selecione um público-alvo válido.");
  return {
    content: text(data.content, "Aviso", 1, 4000),
    publico_alvo: data.publico_alvo,
  };
}
export function forumImageInput(value: unknown) {
  if (value === null) return null;
  if (typeof File === "undefined" || !(value instanceof File))
    throw new Error("Arquivo de imagem inválido.");
  if (value.size === 0 && value.name === "") return null;
  if (value.size === 0) throw new Error("A imagem está vazia.");
  if (value.size > FORUM_IMAGE_MAX_BYTES)
    throw new Error("A imagem deve ter no máximo 5 MB.");
  if (!isForumImageType(value.type))
    throw new Error("Use uma imagem nos formatos JPG, PNG ou WEBP.");
  const extension = FORUM_IMAGE_EXTENSIONS[value.type];
  return { file: value, extension, contentType: value.type };
}
export function forumImageSignatureValid(
  contentType: string,
  bytes: Uint8Array,
) {
  if (contentType === "image/png")
    return [137, 80, 78, 71, 13, 10, 26, 10].every(
      (byte, index) => bytes[index] === byte,
    );
  if (contentType === "image/jpeg")
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (contentType === "image/webp")
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  return false;
}
export function isRole(value: unknown): value is keyof typeof HOME {
  return typeof value === "string" && Object.hasOwn(HOME, value);
}
export function isSegment(value: unknown): value is keyof typeof SEGMENTS {
  return typeof value === "string" && Object.hasOwn(SEGMENTS, value);
}
export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Não foi possível concluir a operação.";
}
