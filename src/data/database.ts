import type { Database as Generated } from "./database.generated.ts";
import type { HOME, SEGMENTS } from "./data.ts";

export type Role = keyof typeof HOME;
export type Segment = keyof typeof SEGMENTS;
type Tables = Generated["public"]["Tables"];
type Functions = Generated["public"]["Functions"];
type RefineTable<T extends keyof Tables, Fields> = Omit<
  Tables[T],
  "Row" | "Insert" | "Update"
> & {
  Row: Omit<Tables[T]["Row"], keyof Fields> & Fields;
  Insert: Tables[T]["Insert"] & Partial<Fields>;
  Update: Tables[T]["Update"] & Partial<Fields>;
};

// CHECK constraints and nullable RPC arguments are not inferred by the generator.
// These refinements mirror supabase/migrations/20261206005032_educon_nextjs.sql.
export type Database = Omit<Generated, "public"> & {
  public: Omit<Generated["public"], "Tables" | "Functions"> & {
    Tables: Omit<
      Tables,
      | "educon_profiles"
      | "educon_students"
      | "educon_classes"
      | "educon_attendance"
      | "educon_forum_notices"
      | "educon_schedules"
    > & {
      educon_profiles: RefineTable<"educon_profiles", { perfil: Role }>;
      educon_students: RefineTable<"educon_students", { segmento: Segment }>;
      educon_classes: RefineTable<
        "educon_classes",
        { segmento: Segment; turno: "Matutino" | "Vespertino" }
      >;
      educon_attendance: RefineTable<
        "educon_attendance",
        { status: "P" | "F" }
      >;
      educon_forum_notices: RefineTable<
        "educon_forum_notices",
        { publico_alvo: "alunos" | "professores" | "ambos" }
      >;
      educon_schedules: Tables["educon_schedules"];
    };
    Functions: Omit<Functions, "educon_enroll" | "educon_save_diary"> & {
      educon_enroll: {
        Args: { p_class: string | null; p_student: string };
        Returns: undefined;
      };
      educon_save_diary: {
        Args: Omit<Functions["educon_save_diary"]["Args"], "p_date"> & {
          p_date: string | null;
        };
        Returns: number;
      };
    };
  };
};
export type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
