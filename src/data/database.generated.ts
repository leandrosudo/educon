export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      educon_accounts: {
        Row: {
          auth_email: string;
          id: string;
          usuario: string;
        };
        ComputedFields: never;
        Insert: {
          auth_email: string;
          id: string;
          usuario: string;
        };
        Update: {
          auth_email?: string;
          id?: string;
          usuario?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_accounts_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "educon_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_attendance: {
        Row: {
          aluno_id: string;
          data: string;
          id: string;
          observacao: string;
          status: string;
          turma_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          aluno_id: string;
          data: string;
          id?: string;
          observacao?: string;
          status: string;
          turma_id: string;
          updated_at?: string;
        };
        Update: {
          aluno_id?: string;
          data?: string;
          id?: string;
          observacao?: string;
          status?: string;
          turma_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_attendance_aluno_id_fkey";
            columns: ["aluno_id"];
            isOneToOne: false;
            referencedRelation: "educon_students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "educon_attendance_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "educon_classes";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_classes: {
        Row: {
          ano: number;
          created_at: string;
          id: string;
          nome: string;
          professor_id: string;
          segmento: string;
          turno: string;
        };
        ComputedFields: never;
        Insert: {
          ano: number;
          created_at?: string;
          id?: string;
          nome: string;
          professor_id: string;
          segmento: string;
          turno: string;
        };
        Update: {
          ano?: number;
          created_at?: string;
          id?: string;
          nome?: string;
          professor_id?: string;
          segmento?: string;
          turno?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_classes_professor_id_fkey";
            columns: ["professor_id"];
            isOneToOne: false;
            referencedRelation: "educon_teachers";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_concepts: {
        Row: {
          aluno_id: string;
          bimestre: number;
          conceito: string;
          id: string;
          parecer: string;
          turma_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          aluno_id: string;
          bimestre: number;
          conceito?: string;
          id?: string;
          parecer?: string;
          turma_id: string;
          updated_at?: string;
        };
        Update: {
          aluno_id?: string;
          bimestre?: number;
          conceito?: string;
          id?: string;
          parecer?: string;
          turma_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_concepts_aluno_id_fkey";
            columns: ["aluno_id"];
            isOneToOne: false;
            referencedRelation: "educon_students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "educon_concepts_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "educon_classes";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_grades: {
        Row: {
          aluno_id: string;
          bimestre: number;
          disciplina: string;
          id: string;
          n1: number | null;
          n2: number | null;
          turma_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          aluno_id: string;
          bimestre: number;
          disciplina: string;
          id?: string;
          n1?: number | null;
          n2?: number | null;
          turma_id: string;
          updated_at?: string;
        };
        Update: {
          aluno_id?: string;
          bimestre?: number;
          disciplina?: string;
          id?: string;
          n1?: number | null;
          n2?: number | null;
          turma_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_grades_aluno_id_fkey";
            columns: ["aluno_id"];
            isOneToOne: false;
            referencedRelation: "educon_students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "educon_grades_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "educon_classes";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_forum_notices: {
        Row: {
          author_id: string;
          content: string;
          created_at: string;
          id: string;
          image_path: string | null;
          publico_alvo: string;
        };
        Insert: {
          author_id: string;
          content: string;
          created_at?: string;
          id?: string;
          image_path?: string | null;
          publico_alvo: string;
        };
        Update: {
          author_id?: string;
          content?: string;
          created_at?: string;
          id?: string;
          image_path?: string | null;
          publico_alvo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_forum_notices_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "educon_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_login_limits: {
        Row: {
          attempts: number;
          key: string;
          started_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts: number;
          key: string;
          started_at: string;
        };
        Update: {
          attempts?: number;
          key?: string;
          started_at?: string;
        };
        Relationships: [];
      };
      educon_profiles: {
        Row: {
          ativo: boolean;
          created_at: string;
          id: string;
          nome: string;
          perfil: string;
          primeiro_acesso: boolean;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          created_at?: string;
          id: string;
          nome: string;
          perfil: string;
          primeiro_acesso?: boolean;
        };
        Update: {
          ativo?: boolean;
          created_at?: string;
          id?: string;
          nome?: string;
          perfil?: string;
          primeiro_acesso?: boolean;
        };
        Relationships: [];
      };
      educon_password_recovery_requests: {
        Row: {
          handled_at: string | null;
          handled_by: string | null;
          id: string;
          identifier: string;
          requested_at: string;
          status: string;
        };
        Insert: {
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          identifier: string;
          requested_at?: string;
          status?: string;
        };
        Update: {
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          identifier?: string;
          requested_at?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_password_recovery_requests_handled_by_fkey";
            columns: ["handled_by"];
            isOneToOne: false;
            referencedRelation: "educon_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_school_years: {
        Row: {
          ano: number;
          fechado_em: string;
          fechado_por: string;
        };
        Insert: {
          ano: number;
          fechado_em?: string;
          fechado_por: string;
        };
        Update: {
          ano?: number;
          fechado_em?: string;
          fechado_por?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_school_years_fechado_por_fkey";
            columns: ["fechado_por"];
            isOneToOne: false;
            referencedRelation: "educon_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_schedules: {
        Row: {
          created_at: string;
          dia_semana: number;
          disciplina: string;
          fim: string;
          id: string;
          inicio: string;
          sala: string;
          turma_id: string;
        };
        Insert: {
          created_at?: string;
          dia_semana: number;
          disciplina: string;
          fim: string;
          id?: string;
          inicio: string;
          sala?: string;
          turma_id: string;
        };
        Update: {
          created_at?: string;
          dia_semana?: number;
          disciplina?: string;
          fim?: string;
          id?: string;
          inicio?: string;
          sala?: string;
          turma_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_schedules_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "educon_classes";
            referencedColumns: ["id"];
          },
        ];
        ComputedFields: never;
      };
      educon_students: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          matricula: string;
          nascimento: string;
          nome: string;
          responsavel: string;
          segmento: string;
          telefone: string;
          turma_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          id: string;
          matricula: string;
          nascimento: string;
          nome: string;
          responsavel: string;
          segmento: string;
          telefone: string;
          turma_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          matricula?: string;
          nascimento?: string;
          nome?: string;
          responsavel?: string;
          segmento?: string;
          telefone?: string;
          turma_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "educon_students_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "educon_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "educon_students_turma_id_fkey";
            columns: ["turma_id"];
            isOneToOne: false;
            referencedRelation: "educon_classes";
            referencedColumns: ["id"];
          },
        ];
      };
      educon_teachers: {
        Row: {
          cpf: string | null;
          created_at: string;
          email: string;
          id: string;
          nome: string;
          telefone: string;
        };
        ComputedFields: never;
        Insert: {
          cpf?: string | null;
          created_at?: string;
          email: string;
          id: string;
          nome: string;
          telefone: string;
        };
        Update: {
          cpf?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          nome?: string;
          telefone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "educon_teachers_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "educon_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      educon_enroll: {
        Args: { p_class: string; p_student: string };
        Returns: undefined;
      };
      educon_login_attempt: { Args: { p_key: string }; Returns: boolean };
      educon_next_matricula: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      educon_provision: {
        Args: {
          p_data: Json;
          p_email: string;
          p_id: string;
          p_kind: string;
          p_username: string;
        };
        Returns: undefined;
      };
      educon_save_class: { Args: { p_data: Json }; Returns: string };
      educon_save_diary: {
        Args: {
          p_bimestre: number;
          p_date: string;
          p_kind: string;
          p_rows: Json;
          p_turma: string;
        };
        Returns: number;
      };
      educon_save_schedule: {
        Args: { p_data: Json };
        Returns: string;
      };
      educon_delete_schedule: {
        Args: { p_id: string };
        Returns: undefined;
      };
      educon_close_school_year: {
        Args: { p_year: number };
        Returns: undefined;
      };
      educon_resolve_password_recovery_request: {
        Args: { p_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
