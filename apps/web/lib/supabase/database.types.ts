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
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      budgets: {
        Row: {
          amount: number;
          category_id: string;
          created_at: string;
          currency: string;
          id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          category_id: string;
          created_at?: string;
          currency?: string;
          id?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          category_id?: string;
          created_at?: string;
          currency?: string;
          id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          color: string;
          created_at: string;
          description: string | null;
          icon: string;
          id: string;
          name: string;
          type: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          color?: string;
          created_at?: string;
          description?: string | null;
          icon?: string;
          id?: string;
          name: string;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          description?: string | null;
          icon?: string;
          id?: string;
          name?: string;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      custody_movements: {
        Row: {
          amount: number;
          created_at: string;
          custody_order_id: string;
          id: string;
          method: string | null;
          notes: string | null;
          occurred_on: string;
          type: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          custody_order_id: string;
          id?: string;
          method?: string | null;
          notes?: string | null;
          occurred_on: string;
          type: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          custody_order_id?: string;
          id?: string;
          method?: string | null;
          notes?: string | null;
          occurred_on?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "custody_movements_custody_order_id_fkey";
            columns: ["custody_order_id"];
            isOneToOne: false;
            referencedRelation: "custody_orders";
            referencedColumns: ["id"];
          },
        ];
      };
      custody_orders: {
        Row: {
          created_at: string;
          currency: string;
          expected_on: string | null;
          id: string;
          notes: string | null;
          person_name: string;
          status: string;
          target_amount: number | null;
          title: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          currency?: string;
          expected_on?: string | null;
          id?: string;
          notes?: string | null;
          person_name: string;
          status?: string;
          target_amount?: number | null;
          title: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          expected_on?: string | null;
          id?: string;
          notes?: string | null;
          person_name?: string;
          status?: string;
          target_amount?: number | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          budget_amount: number | null;
          color: string;
          created_at: string;
          currency: string;
          description: string | null;
          end_date: string | null;
          id: string;
          name: string;
          start_date: string | null;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          budget_amount?: number | null;
          color?: string;
          created_at?: string;
          currency?: string;
          description?: string | null;
          end_date?: string | null;
          id?: string;
          name: string;
          start_date?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          budget_amount?: number | null;
          color?: string;
          created_at?: string;
          currency?: string;
          description?: string | null;
          end_date?: string | null;
          id?: string;
          name?: string;
          start_date?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      installment_payments: {
        Row: {
          amount: number;
          created_at: string;
          due_on: string;
          id: string;
          paid_externally: boolean;
          payment_number: number;
          purchase_id: string;
          transaction_id: string | null;
        };
        Insert: {
          amount: number;
          created_at?: string;
          due_on: string;
          id?: string;
          paid_externally?: boolean;
          payment_number: number;
          purchase_id: string;
          transaction_id?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          due_on?: string;
          id?: string;
          paid_externally?: boolean;
          payment_number?: number;
          purchase_id?: string;
          transaction_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "installment_payments_purchase_id_fkey";
            columns: ["purchase_id"];
            isOneToOne: false;
            referencedRelation: "installment_purchases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "installment_payments_transaction_id_fkey";
            columns: ["transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
        ];
      };
      installment_purchases: {
        Row: {
          category_id: string | null;
          created_at: string;
          description: string;
          first_payment_on: string;
          id: string;
          installment_amount: number;
          interest_amount: number;
          notes: string | null;
          total_installments: number;
          user_id: string;
        };
        Insert: {
          category_id?: string | null;
          created_at?: string;
          description: string;
          first_payment_on: string;
          id?: string;
          installment_amount: number;
          interest_amount?: number;
          notes?: string | null;
          total_installments: number;
          user_id: string;
        };
        Update: {
          category_id?: string | null;
          created_at?: string;
          description?: string;
          first_payment_on?: string;
          id?: string;
          installment_amount?: number;
          interest_amount?: number;
          notes?: string | null;
          total_installments?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "installment_purchases_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      loan_disbursements: {
        Row: {
          amount: number;
          created_at: string;
          description: string | null;
          first_interest_on: string | null;
          id: string;
          interest_rate: number;
          is_sale: boolean;
          loan_id: string;
          notes: string | null;
          occurred_on: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          description?: string | null;
          first_interest_on?: string | null;
          id?: string;
          interest_rate?: number;
          is_sale?: boolean;
          loan_id: string;
          notes?: string | null;
          occurred_on: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          description?: string | null;
          first_interest_on?: string | null;
          id?: string;
          interest_rate?: number;
          is_sale?: boolean;
          loan_id?: string;
          notes?: string | null;
          occurred_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "loan_disbursements_loan_id_fkey";
            columns: ["loan_id"];
            isOneToOne: false;
            referencedRelation: "loans";
            referencedColumns: ["id"];
          },
        ];
      };
      loan_payments: {
        Row: {
          amount: number;
          created_at: string;
          disbursement_id: string;
          id: string;
          loan_id: string;
          notes: string | null;
          occurred_on: string;
          principal_only: boolean;
        };
        Insert: {
          amount: number;
          created_at?: string;
          disbursement_id: string;
          id?: string;
          loan_id: string;
          notes?: string | null;
          occurred_on: string;
          principal_only?: boolean;
        };
        Update: {
          amount?: number;
          created_at?: string;
          disbursement_id?: string;
          id?: string;
          loan_id?: string;
          notes?: string | null;
          occurred_on?: string;
          principal_only?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "loan_payments_disbursement_loan_fkey";
            columns: ["disbursement_id", "loan_id"];
            isOneToOne: false;
            referencedRelation: "loan_disbursements";
            referencedColumns: ["id", "loan_id"];
          },
          {
            foreignKeyName: "loan_payments_loan_id_fkey";
            columns: ["loan_id"];
            isOneToOne: false;
            referencedRelation: "loans";
            referencedColumns: ["id"];
          },
        ];
      };
      loans: {
        Row: {
          amount: number;
          created_at: string;
          currency: string;
          direction: string;
          expected_on: string | null;
          id: string;
          loaned_on: string;
          notes: string | null;
          person_name: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          currency?: string;
          direction?: string;
          expected_on?: string | null;
          id?: string;
          loaned_on: string;
          notes?: string | null;
          person_name: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          currency?: string;
          direction?: string;
          expected_on?: string | null;
          id?: string;
          loaned_on?: string;
          notes?: string | null;
          person_name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      monthly_budget_totals: {
        Row: {
          amount: number;
          created_at: string;
          currency: string;
          id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          currency: string;
          id?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          currency?: string;
          id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      monthly_plans: {
        Row: {
          created_at: string;
          id: string;
          month: string;
          notes: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          month: string;
          notes?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          month?: string;
          notes?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      payment_alert_connections: {
        Row: {
          created_at: string;
          last_synced_at: string | null;
          token_hash: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          last_synced_at?: string | null;
          token_hash: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          last_synced_at?: string | null;
          token_hash?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      payment_alerts: {
        Row: {
          amount: number;
          counterparty: string;
          created_at: string;
          currency: string;
          direction: string;
          id: string;
          kind: string;
          occurred_at: string;
          operation_number: string | null;
          provider: string;
          source: string;
          source_id: string;
          status: string;
          transaction_id: string | null;
          user_id: string;
        };
        Insert: {
          amount: number;
          counterparty: string;
          created_at?: string;
          currency: string;
          direction: string;
          id?: string;
          kind: string;
          occurred_at: string;
          operation_number?: string | null;
          provider: string;
          source: string;
          source_id: string;
          status?: string;
          transaction_id?: string | null;
          user_id: string;
        };
        Update: {
          amount?: number;
          counterparty?: string;
          created_at?: string;
          currency?: string;
          direction?: string;
          id?: string;
          kind?: string;
          occurred_at?: string;
          operation_number?: string | null;
          provider?: string;
          source?: string;
          source_id?: string;
          status?: string;
          transaction_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_alerts_transaction_id_fkey";
            columns: ["transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          owner_id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          owner_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          owner_id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          user_id: string;
        };
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      recurring_expenses: {
        Row: {
          amount: number;
          billing_day: number;
          category_id: string | null;
          created_at: string;
          currency: string;
          description: string;
          frequency: string;
          id: string;
          interval_months: number;
          is_active: boolean;
          next_due_on: string;
          notes: string | null;
          payment_kind: string;
          type: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          billing_day: number;
          category_id?: string | null;
          created_at?: string;
          currency?: string;
          description: string;
          frequency?: string;
          id?: string;
          interval_months?: number;
          is_active?: boolean;
          next_due_on?: string;
          notes?: string | null;
          payment_kind?: string;
          type?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          billing_day?: number;
          category_id?: string | null;
          created_at?: string;
          currency?: string;
          description?: string;
          frequency?: string;
          id?: string;
          interval_months?: number;
          is_active?: boolean;
          next_due_on?: string;
          notes?: string | null;
          payment_kind?: string;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_expenses_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      savings_goals: {
        Row: {
          color: string;
          created_at: string;
          current_amount: number;
          id: string;
          name: string;
          notes: string | null;
          target_amount: number;
          target_date: string | null;
          user_id: string;
        };
        Insert: {
          color?: string;
          created_at?: string;
          current_amount?: number;
          id?: string;
          name: string;
          notes?: string | null;
          target_amount: number;
          target_date?: string | null;
          user_id: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          current_amount?: number;
          id?: string;
          name?: string;
          notes?: string | null;
          target_amount?: number;
          target_date?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      telegram_connections: {
        Row: {
          active_event_id: string | null;
          created_at: string | null;
          id: string;
          telegram_user_id: number;
          telegram_username: string | null;
          user_id: string;
        };
        Insert: {
          active_event_id?: string | null;
          created_at?: string | null;
          id?: string;
          telegram_user_id: number;
          telegram_username?: string | null;
          user_id: string;
        };
        Update: {
          active_event_id?: string | null;
          created_at?: string | null;
          id?: string;
          telegram_user_id?: number;
          telegram_username?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "telegram_connections_active_event_id_fkey";
            columns: ["active_event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
      telegram_link_tokens: {
        Row: {
          expires_at: string;
          token: string;
          used_at: string | null;
          user_id: string;
        };
        Insert: {
          expires_at?: string;
          token?: string;
          used_at?: string | null;
          user_id: string;
        };
        Update: {
          expires_at?: string;
          token?: string;
          used_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      tickets: {
        Row: {
          completed_at: string | null;
          created_at: string;
          due_date: string | null;
          id: string;
          note: string | null;
          planned_start_date: string | null;
          position: number;
          priority: string;
          project_id: string;
          status: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          due_date?: string | null;
          id?: string;
          note?: string | null;
          planned_start_date?: string | null;
          position?: number;
          priority?: string;
          project_id: string;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          due_date?: string | null;
          id?: string;
          note?: string | null;
          planned_start_date?: string | null;
          position?: number;
          priority?: string;
          project_id?: string;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tickets_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      timer_sessions: {
        Row: {
          ended_at: string | null;
          id: string;
          owner_id: string;
          started_at: string;
          ticket_id: string;
        };
        Insert: {
          ended_at?: string | null;
          id?: string;
          owner_id: string;
          started_at?: string;
          ticket_id: string;
        };
        Update: {
          ended_at?: string | null;
          id?: string;
          owner_id?: string;
          started_at?: string;
          ticket_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "timer_sessions_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      transactions: {
        Row: {
          amount: number;
          category_id: string | null;
          created_at: string;
          credit_card_due_on: string | null;
          credit_card_name: string | null;
          credit_card_paid_on: string | null;
          currency: string;
          description: string;
          event_id: string | null;
          id: string;
          loan_payment_id: string | null;
          monthly_plan_id: string | null;
          notes: string | null;
          occurred_on: string;
          payment_method: string;
          recurring_expense_id: string | null;
          source: string;
          type: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          amount: number;
          category_id?: string | null;
          created_at?: string;
          credit_card_due_on?: string | null;
          credit_card_name?: string | null;
          credit_card_paid_on?: string | null;
          currency?: string;
          description: string;
          event_id?: string | null;
          id?: string;
          loan_payment_id?: string | null;
          monthly_plan_id?: string | null;
          notes?: string | null;
          occurred_on?: string;
          payment_method?: string;
          recurring_expense_id?: string | null;
          source?: string;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          category_id?: string | null;
          created_at?: string;
          credit_card_due_on?: string | null;
          credit_card_name?: string | null;
          credit_card_paid_on?: string | null;
          currency?: string;
          description?: string;
          event_id?: string | null;
          id?: string;
          loan_payment_id?: string | null;
          monthly_plan_id?: string | null;
          notes?: string | null;
          occurred_on?: string;
          payment_method?: string;
          recurring_expense_id?: string | null;
          source?: string;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_loan_payment_id_fkey";
            columns: ["loan_payment_id"];
            isOneToOne: false;
            referencedRelation: "loan_payments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_monthly_plan_id_fkey";
            columns: ["monthly_plan_id"];
            isOneToOne: false;
            referencedRelation: "monthly_plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transactions_recurring_expense_id_fkey";
            columns: ["recurring_expense_id"];
            isOneToOne: false;
            referencedRelation: "recurring_expenses";
            referencedColumns: ["id"];
          },
        ];
      };
      user_settings: {
        Row: {
          created_at: string | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      wishlist_items: {
        Row: {
          created_at: string;
          currency: string;
          estimated_price: number;
          id: string;
          name: string;
          notes: string | null;
          priority: string;
          status: string;
          url: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          currency?: string;
          estimated_price: number;
          id?: string;
          name: string;
          notes?: string | null;
          priority?: string;
          status?: string;
          url?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          estimated_price?: number;
          id?: string;
          name?: string;
          notes?: string | null;
          priority?: string;
          status?: string;
          url?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      start_ticket_timer: {
        Args: { p_ticket_id: string };
        Returns: {
          ended_at: string | null;
          id: string;
          owner_id: string;
          started_at: string;
          ticket_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "timer_sessions";
          isOneToOne: true;
          isSetofReturn: false;
        };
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
