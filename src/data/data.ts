export const SEGMENTS = {
  PREZINHO: "Educação Infantil",
  FUNDAMENTAL_1: "Ensino Fundamental I",
};
export const CLASS_NAMES = {
  PREZINHO: ["Infantil 1", "Infantil 2", "Infantil 3", "Alfabetização"],
  FUNDAMENTAL_1: Array.from({ length: 5 }, (_, i) =>
    ["A", "B", "C"].map((x) => `${i + 1}º Ano ${x}`),
  ).flat(),
};
export const SUBJECTS = [
  "Língua Portuguesa",
  "Matemática",
  "Ciências",
  "História",
  "Geografia",
];
export const AREAS = ["Linguagem", "Matemática", "Natureza e Sociedade"];
export const CONCEPTS = ["Desenvolvimento Satisfatório", "Em Desenvolvimento"];
export const TERMS = [1, 2, 3, 4];
export const HOME = {
  coordenacao: "/coordenador",
  professor: "/professor",
  aluno: "/aluno",
};
