export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_events: {
        Row: {
          actor: string | null
          agent_id: string | null
          agent_run_id: string | null
          client_id: string | null
          client_project_id: string | null
          created_at: string
          description: string | null
          id: string
          kind: string
          metadata: NonNullable<Json>
          occurred_at: string
          title: string
          venture_id: string | null
          venture_launch_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          agent_id?: string | null
          agent_run_id?: string | null
          client_id?: string | null
          client_project_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          title: string
          venture_id?: string | null
          venture_launch_id?: string | null
        }
        Update: {
          actor?: string | null
          agent_id?: string | null
          agent_run_id?: string | null
          client_id?: string | null
          client_project_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          title?: string
          venture_id?: string | null
          venture_launch_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_events_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_events_agent_run_id_fkey"
            columns: ["agent_run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_events_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_events_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_events_venture_launch_id_fkey"
            columns: ["venture_launch_id"]
            isOneToOne: false
            referencedRelation: "venture_launches"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_users: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_actions: {
        Row: {
          agent_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          description: string | null
          error: string | null
          executed_at: string | null
          id: string
          kind: string
          outward: boolean
          payload: NonNullable<Json>
          result: Json | null
          run_id: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          description?: string | null
          error?: string | null
          executed_at?: string | null
          id?: string
          kind: string
          outward?: boolean
          payload?: NonNullable<Json>
          result?: Json | null
          run_id: string
          status?: string
          title: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          description?: string | null
          error?: string | null
          executed_at?: string | null
          id?: string
          kind?: string
          outward?: boolean
          payload?: NonNullable<Json>
          result?: Json | null
          run_id?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_actions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_actions_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_conversations: {
        Row: {
          agent_id: string
          brief_debounce_until: string | null
          context_hash: string | null
          created_at: string
          created_by: string | null
          id: string
          last_briefed_at: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          brief_debounce_until?: string | null
          context_hash?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_briefed_at?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: string
          brief_debounce_until?: string | null
          context_hash?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          last_briefed_at?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_conversations_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_message_steps: {
        Row: {
          created_at: string
          detail: Json | null
          id: string
          kind: string
          label: string
          message_id: string
          seq: number
          status: string
          tool_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: Json | null
          id?: string
          kind: string
          label: string
          message_id: string
          seq: number
          status?: string
          tool_name?: string | null
        }
        Update: {
          created_at?: string
          detail?: Json | null
          id?: string
          kind?: string
          label?: string
          message_id?: string
          seq?: number
          status?: string
          tool_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_message_steps_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "agent_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_messages: {
        Row: {
          action_ids: string[]
          cache_read_tokens: number | null
          completed_at: string | null
          content: string
          conversation_id: string
          created_at: string
          duration_ms: number | null
          error: string | null
          id: string
          input_tokens: number | null
          iterations: number | null
          output_tokens: number | null
          questions: Json | null
          role: string
          run_id: string | null
          status: string
          stopped_by: string | null
          tool_calls: number | null
        }
        ComputedFields: never
        Insert: {
          action_ids?: string[]
          cache_read_tokens?: number | null
          completed_at?: string | null
          content?: string
          conversation_id: string
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          input_tokens?: number | null
          iterations?: number | null
          output_tokens?: number | null
          questions?: Json | null
          role: string
          run_id?: string | null
          status?: string
          stopped_by?: string | null
          tool_calls?: number | null
        }
        Update: {
          action_ids?: string[]
          cache_read_tokens?: number | null
          completed_at?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          duration_ms?: number | null
          error?: string | null
          id?: string
          input_tokens?: number | null
          iterations?: number | null
          output_tokens?: number | null
          questions?: Json | null
          role?: string
          run_id?: string | null
          status?: string
          stopped_by?: string | null
          tool_calls?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_rules: {
        Row: {
          agent_id: string | null
          body: string
          category: string
          created_at: string
          enabled: boolean
          id: string
          label: string
          order_index: number
          scope: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          body: string
          category?: string
          created_at?: string
          enabled?: boolean
          id?: string
          label: string
          order_index?: number
          scope?: string
          updated_at?: string
        }
        Update: {
          agent_id?: string | null
          body?: string
          category?: string
          created_at?: string
          enabled?: boolean
          id?: string
          label?: string
          order_index?: number
          scope?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_rules_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          agent_id: string
          cache_read_tokens: number | null
          client_id: string | null
          conversation_id: string | null
          created_at: string
          detail: NonNullable<Json>
          error: string | null
          finished_at: string | null
          headline: string | null
          id: string
          input_tokens: number | null
          output_tokens: number | null
          started_at: string
          status: string
          summary: string | null
          trigger: string
          venture_id: string | null
          venture_launch_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          cache_read_tokens?: number | null
          client_id?: string | null
          conversation_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          error?: string | null
          finished_at?: string | null
          headline?: string | null
          id?: string
          input_tokens?: number | null
          output_tokens?: number | null
          started_at?: string
          status?: string
          summary?: string | null
          trigger?: string
          venture_id?: string | null
          venture_launch_id?: string | null
        }
        Update: {
          agent_id?: string
          cache_read_tokens?: number | null
          client_id?: string | null
          conversation_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          error?: string | null
          finished_at?: string | null
          headline?: string | null
          id?: string
          input_tokens?: number | null
          output_tokens?: number | null
          started_at?: string
          status?: string
          summary?: string | null
          trigger?: string
          venture_id?: string | null
          venture_launch_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_venture_launch_id_fkey"
            columns: ["venture_launch_id"]
            isOneToOne: false
            referencedRelation: "venture_launches"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          accent_color: string | null
          autonomy: string
          avatar_url: string | null
          config: NonNullable<Json>
          created_at: string
          delivery: NonNullable<Json>
          description: string | null
          effort: string
          enabled: boolean
          id: string
          key: string
          last_run_at: string | null
          model: string
          name: string
          next_run_at: string | null
          role: string
          schedule_cron: string | null
          system_prompt: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          autonomy?: string
          avatar_url?: string | null
          config?: NonNullable<Json>
          created_at?: string
          delivery?: NonNullable<Json>
          description?: string | null
          effort?: string
          enabled?: boolean
          id?: string
          key: string
          last_run_at?: string | null
          model?: string
          name: string
          next_run_at?: string | null
          role: string
          schedule_cron?: string | null
          system_prompt?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          accent_color?: string | null
          autonomy?: string
          avatar_url?: string | null
          config?: NonNullable<Json>
          created_at?: string
          delivery?: NonNullable<Json>
          description?: string | null
          effort?: string
          enabled?: boolean
          id?: string
          key?: string
          last_run_at?: string | null
          model?: string
          name?: string
          next_run_at?: string | null
          role?: string
          schedule_cron?: string | null
          system_prompt?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_tokens: {
        Row: {
          created_at: string
          id: string
          label: string
          last_used_at: string | null
          revoked: boolean
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          last_used_at?: string | null
          revoked?: boolean
          token_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          last_used_at?: string | null
          revoked?: boolean
          token_hash?: string
        }
        Relationships: []
      }
      app_secrets: {
        Row: {
          key: string
          rotated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          rotated_at?: string
          value: string
        }
        Update: {
          key?: string
          rotated_at?: string
          value?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          id: number
          review_email_html: string | null
          review_email_subject: string | null
          review_email_template_uuid: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          review_email_html?: string | null
          review_email_subject?: string | null
          review_email_template_uuid?: string | null
          updated_at?: string
        }
        Update: {
          id?: number
          review_email_html?: string | null
          review_email_subject?: string | null
          review_email_template_uuid?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      audit_login_attempts: {
        Row: {
          created_at: string
          id: string
          ip: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          ip?: string
          slug?: string
        }
        Relationships: []
      }
      audit_report_versions: {
        Row: {
          audited_at: string
          client_audit_id: string
          created_at: string
          id: string
          storage_path: string
          version: number | null
        }
        ComputedFields: never
        Insert: {
          audited_at: string
          client_audit_id: string
          created_at?: string
          id?: string
          storage_path: string
          version?: number | null
        }
        Update: {
          audited_at?: string
          client_audit_id?: string
          created_at?: string
          id?: string
          storage_path?: string
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_report_versions_client_audit_id_fkey"
            columns: ["client_audit_id"]
            isOneToOne: false
            referencedRelation: "client_audits"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_sessions: {
        Row: {
          created_at: string
          expires_at: string
          slug: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          slug: string
          token?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          slug?: string
          token?: string
        }
        Relationships: []
      }
      brief_item_completions: {
        Row: {
          brief_date: string | null
          completed_at: string
          completed_by: string | null
          issue_identifier: string | null
          item_id: string
          item_text: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          brief_date?: string | null
          completed_at?: string
          completed_by?: string | null
          issue_identifier?: string | null
          item_id: string
          item_text: string
          note?: string | null
        }
        Update: {
          brief_date?: string | null
          completed_at?: string
          completed_by?: string | null
          issue_identifier?: string | null
          item_id?: string
          item_text?: string
          note?: string | null
        }
        Relationships: []
      }
      briefs: {
        Row: {
          approvals: Json | null
          calendar_events: Json | null
          created_at: string
          delivered_to_chat: boolean
          done_items: Json | null
          done_range: Json | null
          external_id: string | null
          id: string
          in_flight: Json | null
          money_stats: Json | null
          needs_you: Json | null
          period: string
          pipeline: Json | null
          sections: NonNullable<Json>
          source: string
          title: string
        }
        ComputedFields: never
        Insert: {
          approvals?: Json | null
          calendar_events?: Json | null
          created_at?: string
          delivered_to_chat?: boolean
          done_items?: Json | null
          done_range?: Json | null
          external_id?: string | null
          id?: string
          in_flight?: Json | null
          money_stats?: Json | null
          needs_you?: Json | null
          period: string
          pipeline?: Json | null
          sections: NonNullable<Json>
          source?: string
          title: string
        }
        Update: {
          approvals?: Json | null
          calendar_events?: Json | null
          created_at?: string
          delivered_to_chat?: boolean
          done_items?: Json | null
          done_range?: Json | null
          external_id?: string | null
          id?: string
          in_flight?: Json | null
          money_stats?: Json | null
          needs_you?: Json | null
          period?: string
          pipeline?: Json | null
          sections?: NonNullable<Json>
          source?: string
          title?: string
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          all_day: boolean
          attendees: NonNullable<Json>
          calendar_id: string | null
          client_id: string | null
          client_project_id: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          external_id: string
          id: string
          join_url: string | null
          location: string | null
          organizer_email: string | null
          organizer_name: string | null
          provider: string
          starts_at: string | null
          status: string | null
          synced_at: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          attendees?: NonNullable<Json>
          calendar_id?: string | null
          client_id?: string | null
          client_project_id?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          external_id: string
          id?: string
          join_url?: string | null
          location?: string | null
          organizer_email?: string | null
          organizer_name?: string | null
          provider: string
          starts_at?: string | null
          status?: string | null
          synced_at?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          attendees?: NonNullable<Json>
          calendar_id?: string | null
          client_id?: string | null
          client_project_id?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          external_id?: string
          id?: string
          join_url?: string | null
          location?: string | null
          organizer_email?: string | null
          organizer_name?: string | null
          provider?: string
          starts_at?: string | null
          status?: string | null
          synced_at?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_provider_fkey"
            columns: ["provider"]
            isOneToOne: false
            referencedRelation: "oauth_connections"
            referencedColumns: ["provider"]
          },
        ]
      }
      client_audits: {
        Row: {
          client_name: string
          client_project_id: string | null
          cover_note: string | null
          created_at: string
          id: string
          kind: string | null
          password: string
          password_rotated_at: string
          report_url: string | null
          reviewed_at: string | null
          shared_at: string | null
          slug: string
          status: string
        }
        ComputedFields: never
        Insert: {
          client_name: string
          client_project_id?: string | null
          cover_note?: string | null
          created_at?: string
          id?: string
          kind?: string | null
          password: string
          password_rotated_at?: string
          report_url?: string | null
          reviewed_at?: string | null
          shared_at?: string | null
          slug: string
          status?: string
        }
        Update: {
          client_name?: string
          client_project_id?: string | null
          cover_note?: string | null
          created_at?: string
          id?: string
          kind?: string | null
          password?: string
          password_rotated_at?: string
          report_url?: string | null
          reviewed_at?: string | null
          shared_at?: string | null
          slug?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_audits_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_automations: {
        Row: {
          client_id: string
          client_project_id: string | null
          created_at: string
          id: string
          name: string
          notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_project_id?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          client_project_id?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_automations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_automations_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_checklist_items: {
        Row: {
          client_id: string
          client_project_id: string | null
          completed: boolean
          created_at: string
          id: string
          label: string
          order_index: number
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_project_id?: string | null
          completed?: boolean
          created_at?: string
          id?: string
          label: string
          order_index?: number
        }
        Update: {
          client_id?: string
          client_project_id?: string | null
          completed?: boolean
          created_at?: string
          id?: string
          label?: string
          order_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_checklist_items_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_checklist_items_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_companies: {
        Row: {
          archived: boolean
          client_id: string
          created_at: string
          email: string | null
          id: string
          is_primary: boolean
          name: string
          notes: string | null
          order_index: number
          phone: string | null
          surecontact_company_uuid: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          client_id: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name: string
          notes?: string | null
          order_index?: number
          phone?: string | null
          surecontact_company_uuid?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          archived?: boolean
          client_id?: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name?: string
          notes?: string | null
          order_index?: number
          phone?: string | null
          surecontact_company_uuid?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_companies_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_contacts: {
        Row: {
          client_id: string
          company_id: string | null
          created_at: string
          email: string | null
          id: string
          is_primary: boolean
          name: string | null
          order_index: number
          phone: string | null
          role: string | null
          surecontact_contact_uuid: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          company_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name?: string | null
          order_index?: number
          phone?: string | null
          role?: string | null
          surecontact_contact_uuid?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          company_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name?: string | null
          order_index?: number
          phone?: string | null
          role?: string | null
          surecontact_contact_uuid?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "client_companies"
            referencedColumns: ["id"]
          },
        ]
      }
      client_contracts: {
        Row: {
          agency_countersigned_at: string
          agency_signer_name: string
          client_audit: Json | null
          client_id: string
          client_ip: string | null
          client_project_id: string | null
          client_signature_data: string
          client_signature_name: string
          client_signature_type: string
          client_signed_at: string
          client_user_agent: string | null
          created_at: string
          id: string
          pdf_generated_at: string | null
          pdf_path: string | null
          pdf_url: string | null
          template_version: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agency_countersigned_at?: string
          agency_signer_name?: string
          client_audit?: Json | null
          client_id: string
          client_ip?: string | null
          client_project_id?: string | null
          client_signature_data: string
          client_signature_name: string
          client_signature_type: string
          client_signed_at?: string
          client_user_agent?: string | null
          created_at?: string
          id?: string
          pdf_generated_at?: string | null
          pdf_path?: string | null
          pdf_url?: string | null
          template_version: string
          tier: string
          updated_at?: string
        }
        Update: {
          agency_countersigned_at?: string
          agency_signer_name?: string
          client_audit?: Json | null
          client_id?: string
          client_ip?: string | null
          client_project_id?: string | null
          client_signature_data?: string
          client_signature_name?: string
          client_signature_type?: string
          client_signed_at?: string
          client_user_agent?: string | null
          created_at?: string
          id?: string
          pdf_generated_at?: string | null
          pdf_path?: string | null
          pdf_url?: string | null
          template_version?: string
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contracts_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_deliveries: {
        Row: {
          client_id: string
          client_project_id: string | null
          created_at: string
          delivery_date: string
          description: string | null
          id: string
          link_url: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_project_id?: string | null
          created_at?: string
          delivery_date?: string
          description?: string | null
          id?: string
          link_url?: string | null
          title: string
        }
        Update: {
          client_id?: string
          client_project_id?: string | null
          created_at?: string
          delivery_date?: string
          description?: string | null
          id?: string
          link_url?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_deliveries_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_deliveries_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_email_tracking: {
        Row: {
          client_id: string
          day3_opened_at: string | null
          day3_sent_at: string | null
          delivery_opened_at: string | null
          delivery_sent_at: string | null
          kickoff_opened_at: string | null
          kickoff_sent_at: string | null
          scope_opened_at: string | null
          scope_sent_at: string | null
          updated_at: string
          welcome_opened_at: string | null
          welcome_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          day3_opened_at?: string | null
          day3_sent_at?: string | null
          delivery_opened_at?: string | null
          delivery_sent_at?: string | null
          kickoff_opened_at?: string | null
          kickoff_sent_at?: string | null
          scope_opened_at?: string | null
          scope_sent_at?: string | null
          updated_at?: string
          welcome_opened_at?: string | null
          welcome_sent_at?: string | null
        }
        Update: {
          client_id?: string
          day3_opened_at?: string | null
          day3_sent_at?: string | null
          delivery_opened_at?: string | null
          delivery_sent_at?: string | null
          kickoff_opened_at?: string | null
          kickoff_sent_at?: string | null
          scope_opened_at?: string | null
          scope_sent_at?: string | null
          updated_at?: string
          welcome_opened_at?: string | null
          welcome_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_email_tracking_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_logins: {
        Row: {
          client_id: string
          client_project_id: string | null
          created_at: string
          created_by: string | null
          encrypted_password: string | null
          id: string
          label: string
          note: string | null
          sort_order: number | null
          updated_at: string
          url: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_project_id?: string | null
          created_at?: string
          created_by?: string | null
          encrypted_password?: string | null
          id?: string
          label: string
          note?: string | null
          sort_order?: number | null
          updated_at?: string
          url?: string | null
          username?: string | null
        }
        Update: {
          client_id?: string
          client_project_id?: string | null
          created_at?: string
          created_by?: string | null
          encrypted_password?: string | null
          id?: string
          label?: string
          note?: string | null
          sort_order?: number | null
          updated_at?: string
          url?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_logins_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_logins_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_notes: {
        Row: {
          body: string
          client_id: string
          created_at: string
          created_by: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          client_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          updated_at?: string
        }
        Update: {
          body?: string
          client_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_portal_users: {
        Row: {
          activated_at: string | null
          client_id: string
          contact_id: string | null
          created_at: string
          email: string
          id: string
          invited_at: string | null
          invited_by: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          client_id: string
          contact_id?: string | null
          created_at?: string
          email: string
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          activated_at?: string | null
          client_id?: string
          contact_id?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_portal_users_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_portal_users_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "client_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      client_project_files: {
        Row: {
          category: string | null
          client_id: string
          client_project_id: string | null
          created_at: string
          direction: string
          id: string
          mime: string | null
          name: string
          size_bytes: number | null
          storage_path: string
          uploaded_by_name: string | null
          visible_to_client: boolean
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          client_id: string
          client_project_id?: string | null
          created_at?: string
          direction?: string
          id?: string
          mime?: string | null
          name: string
          size_bytes?: number | null
          storage_path: string
          uploaded_by_name?: string | null
          visible_to_client?: boolean
        }
        Update: {
          category?: string | null
          client_id?: string
          client_project_id?: string | null
          created_at?: string
          direction?: string
          id?: string
          mime?: string | null
          name?: string
          size_bytes?: number | null
          storage_path?: string
          uploaded_by_name?: string | null
          visible_to_client?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "client_project_files_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_project_files_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_projects: {
        Row: {
          agent_autonomy: string | null
          build_notes: string | null
          business_name: string | null
          client_id: string
          company_id: string | null
          created_at: string
          delivery_mode: string
          deploy_project_id: string | null
          deploy_project_name: string | null
          deploy_provider: string | null
          id: string
          name: string
          notes: string | null
          primary_contact_id: string | null
          progress_report_enabled: boolean
          progress_report_last_sent_at: string | null
          progress_report_recipient_ids: string[]
          queue_enabled: boolean
          repo_branch: string
          repo_url: string | null
          social_settings: NonNullable<Json>
          source_order_id: string | null
          status: string
          subscription_status: string | null
          surecontact_deal_id: string | null
          surecontact_deal_stage: string | null
          timezone: string | null
          toolchain: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_autonomy?: string | null
          build_notes?: string | null
          business_name?: string | null
          client_id: string
          company_id?: string | null
          created_at?: string
          delivery_mode?: string
          deploy_project_id?: string | null
          deploy_project_name?: string | null
          deploy_provider?: string | null
          id?: string
          name: string
          notes?: string | null
          primary_contact_id?: string | null
          progress_report_enabled?: boolean
          progress_report_last_sent_at?: string | null
          progress_report_recipient_ids?: string[]
          queue_enabled?: boolean
          repo_branch?: string
          repo_url?: string | null
          social_settings?: NonNullable<Json>
          source_order_id?: string | null
          status?: string
          subscription_status?: string | null
          surecontact_deal_id?: string | null
          surecontact_deal_stage?: string | null
          timezone?: string | null
          toolchain?: string
          type: string
          updated_at?: string
        }
        Update: {
          agent_autonomy?: string | null
          build_notes?: string | null
          business_name?: string | null
          client_id?: string
          company_id?: string | null
          created_at?: string
          delivery_mode?: string
          deploy_project_id?: string | null
          deploy_project_name?: string | null
          deploy_provider?: string | null
          id?: string
          name?: string
          notes?: string | null
          primary_contact_id?: string | null
          progress_report_enabled?: boolean
          progress_report_last_sent_at?: string | null
          progress_report_recipient_ids?: string[]
          queue_enabled?: boolean
          repo_branch?: string
          repo_url?: string | null
          social_settings?: NonNullable<Json>
          source_order_id?: string | null
          status?: string
          subscription_status?: string | null
          surecontact_deal_id?: string | null
          surecontact_deal_stage?: string | null
          timezone?: string | null
          toolchain?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_projects_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "client_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_projects_primary_contact_id_fkey"
            columns: ["primary_contact_id"]
            isOneToOne: false
            referencedRelation: "client_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      client_proposal_versions: {
        Row: {
          changed_by: string | null
          changed_by_agent: string | null
          content: NonNullable<Json>
          created_at: string
          id: string
          note: string | null
          proposal_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          changed_by_agent?: string | null
          content: NonNullable<Json>
          created_at?: string
          id?: string
          note?: string | null
          proposal_id: string
          version: number
        }
        Update: {
          changed_by?: string | null
          changed_by_agent?: string | null
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          note?: string | null
          proposal_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_proposal_versions_changed_by_agent_fkey"
            columns: ["changed_by_agent"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_proposal_versions_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "client_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      client_proposals: {
        Row: {
          agency_countersigned_at: string | null
          agency_signer_name: string
          client_audit: Json | null
          client_id: string
          client_ip: string | null
          client_project_id: string
          client_signature_data: string | null
          client_signature_name: string | null
          client_signature_type: string | null
          client_signed_at: string | null
          client_user_agent: string | null
          content: Json | null
          content_version: number
          created_at: string
          created_by_agent: string | null
          currency: string
          decline_reason: string | null
          declined_at: string | null
          description: string | null
          first_opened_at: string | null
          first_viewed_at: string | null
          followup_count: number
          id: string
          last_activity_at: string | null
          meeting_link: string | null
          next_followup_at: string | null
          payment_due_days: number | null
          payment_terms: Json | null
          pdf_generated_at: string | null
          send_message_id: string | null
          sent_at: string | null
          sent_to: string | null
          signed_pdf_path: string | null
          signed_pdf_sha256: string | null
          source_pdf_path: string | null
          source_pdf_sha256: string | null
          source_pdf_version: number
          status: string
          supersedes_id: string | null
          title: string
          total_cents: number | null
          updated_at: string
          version: number
          version_group_id: string | null
        }
        ComputedFields: never
        Insert: {
          agency_countersigned_at?: string | null
          agency_signer_name?: string
          client_audit?: Json | null
          client_id: string
          client_ip?: string | null
          client_project_id: string
          client_signature_data?: string | null
          client_signature_name?: string | null
          client_signature_type?: string | null
          client_signed_at?: string | null
          client_user_agent?: string | null
          content?: Json | null
          content_version?: number
          created_at?: string
          created_by_agent?: string | null
          currency?: string
          decline_reason?: string | null
          declined_at?: string | null
          description?: string | null
          first_opened_at?: string | null
          first_viewed_at?: string | null
          followup_count?: number
          id?: string
          last_activity_at?: string | null
          meeting_link?: string | null
          next_followup_at?: string | null
          payment_due_days?: number | null
          payment_terms?: Json | null
          pdf_generated_at?: string | null
          send_message_id?: string | null
          sent_at?: string | null
          sent_to?: string | null
          signed_pdf_path?: string | null
          signed_pdf_sha256?: string | null
          source_pdf_path?: string | null
          source_pdf_sha256?: string | null
          source_pdf_version?: number
          status?: string
          supersedes_id?: string | null
          title: string
          total_cents?: number | null
          updated_at?: string
          version?: number
          version_group_id?: string | null
        }
        Update: {
          agency_countersigned_at?: string | null
          agency_signer_name?: string
          client_audit?: Json | null
          client_id?: string
          client_ip?: string | null
          client_project_id?: string
          client_signature_data?: string | null
          client_signature_name?: string | null
          client_signature_type?: string | null
          client_signed_at?: string | null
          client_user_agent?: string | null
          content?: Json | null
          content_version?: number
          created_at?: string
          created_by_agent?: string | null
          currency?: string
          decline_reason?: string | null
          declined_at?: string | null
          description?: string | null
          first_opened_at?: string | null
          first_viewed_at?: string | null
          followup_count?: number
          id?: string
          last_activity_at?: string | null
          meeting_link?: string | null
          next_followup_at?: string | null
          payment_due_days?: number | null
          payment_terms?: Json | null
          pdf_generated_at?: string | null
          send_message_id?: string | null
          sent_at?: string | null
          sent_to?: string | null
          signed_pdf_path?: string | null
          signed_pdf_sha256?: string | null
          source_pdf_path?: string | null
          source_pdf_sha256?: string | null
          source_pdf_version?: number
          status?: string
          supersedes_id?: string | null
          title?: string
          total_cents?: number | null
          updated_at?: string
          version?: number
          version_group_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_proposals_created_by_agent_fkey"
            columns: ["created_by_agent"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_proposals_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "client_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          archived: boolean
          brand_kit_conversation: NonNullable<Json>
          brand_kit_intake: Json | null
          brand_kit_intake_submitted_at: string | null
          brand_voice_approved: boolean
          brand_voice_approved_at: string | null
          brand_voice_content: string | null
          brand_voice_doc: string | null
          brand_voice_error: string | null
          brand_voice_generated_at: string | null
          brand_voice_pdf_generated_at: string | null
          brand_voice_pdf_path: string | null
          brand_voice_pdf_url: string | null
          brand_voice_quick_ref: string | null
          brand_voice_started_at: string | null
          brand_voice_status: string
          brand_voice_url: string | null
          build_start_date: string | null
          build_update_note: string | null
          business_name: string | null
          client_account_access: NonNullable<Json>
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          delivery_date: string | null
          delivery_video_url: string | null
          email_tracking_complete_at: string | null
          email_tracking_last_polled_at: string | null
          email_tracking_paused_at: string | null
          email_tracking_paused_reason: string | null
          id: string
          intake_data: Json | null
          intake_summary: string | null
          internal: boolean
          kickoff_webhook_confirmed_at: string | null
          kickoff_webhook_fired_at: string | null
          notes: string | null
          onboarding_submission_id: string | null
          payment_provider: string | null
          pipeline_stage: string
          purchased_at: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_cancel_at_period_end: boolean
          subscription_canceled_at: string | null
          subscription_current_period_end: string | null
          subscription_status: string | null
          surecart_customer_id: string | null
          surecart_order_id: string | null
          surecart_subscription_id: string | null
          surecontact_contact_uuid: string | null
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          brand_kit_conversation?: NonNullable<Json>
          brand_kit_intake?: Json | null
          brand_kit_intake_submitted_at?: string | null
          brand_voice_approved?: boolean
          brand_voice_approved_at?: string | null
          brand_voice_content?: string | null
          brand_voice_doc?: string | null
          brand_voice_error?: string | null
          brand_voice_generated_at?: string | null
          brand_voice_pdf_generated_at?: string | null
          brand_voice_pdf_path?: string | null
          brand_voice_pdf_url?: string | null
          brand_voice_quick_ref?: string | null
          brand_voice_started_at?: string | null
          brand_voice_status?: string
          brand_voice_url?: string | null
          build_start_date?: string | null
          build_update_note?: string | null
          business_name?: string | null
          client_account_access?: NonNullable<Json>
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          delivery_date?: string | null
          delivery_video_url?: string | null
          email_tracking_complete_at?: string | null
          email_tracking_last_polled_at?: string | null
          email_tracking_paused_at?: string | null
          email_tracking_paused_reason?: string | null
          id?: string
          intake_data?: Json | null
          intake_summary?: string | null
          internal?: boolean
          kickoff_webhook_confirmed_at?: string | null
          kickoff_webhook_fired_at?: string | null
          notes?: string | null
          onboarding_submission_id?: string | null
          payment_provider?: string | null
          pipeline_stage?: string
          purchased_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_cancel_at_period_end?: boolean
          subscription_canceled_at?: string | null
          subscription_current_period_end?: string | null
          subscription_status?: string | null
          surecart_customer_id?: string | null
          surecart_order_id?: string | null
          surecart_subscription_id?: string | null
          surecontact_contact_uuid?: string | null
          tier?: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          brand_kit_conversation?: NonNullable<Json>
          brand_kit_intake?: Json | null
          brand_kit_intake_submitted_at?: string | null
          brand_voice_approved?: boolean
          brand_voice_approved_at?: string | null
          brand_voice_content?: string | null
          brand_voice_doc?: string | null
          brand_voice_error?: string | null
          brand_voice_generated_at?: string | null
          brand_voice_pdf_generated_at?: string | null
          brand_voice_pdf_path?: string | null
          brand_voice_pdf_url?: string | null
          brand_voice_quick_ref?: string | null
          brand_voice_started_at?: string | null
          brand_voice_status?: string
          brand_voice_url?: string | null
          build_start_date?: string | null
          build_update_note?: string | null
          business_name?: string | null
          client_account_access?: NonNullable<Json>
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          delivery_date?: string | null
          delivery_video_url?: string | null
          email_tracking_complete_at?: string | null
          email_tracking_last_polled_at?: string | null
          email_tracking_paused_at?: string | null
          email_tracking_paused_reason?: string | null
          id?: string
          intake_data?: Json | null
          intake_summary?: string | null
          internal?: boolean
          kickoff_webhook_confirmed_at?: string | null
          kickoff_webhook_fired_at?: string | null
          notes?: string | null
          onboarding_submission_id?: string | null
          payment_provider?: string | null
          pipeline_stage?: string
          purchased_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_cancel_at_period_end?: boolean
          subscription_canceled_at?: string | null
          subscription_current_period_end?: string | null
          subscription_status?: string | null
          surecart_customer_id?: string | null
          surecart_order_id?: string | null
          surecart_subscription_id?: string | null
          surecontact_contact_uuid?: string | null
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_onboarding_submission_id_fkey"
            columns: ["onboarding_submission_id"]
            isOneToOne: false
            referencedRelation: "onboarding_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      decide_actions: {
        Row: {
          acted_by: string | null
          action: string
          action_type: string | null
          created_at: string
          id: string
          option_chosen: string | null
          question: string | null
          result: Json | null
          row_id: string
          status: string
          task_ids: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          acted_by?: string | null
          action: string
          action_type?: string | null
          created_at?: string
          id?: string
          option_chosen?: string | null
          question?: string | null
          result?: Json | null
          row_id: string
          status?: string
          task_ids?: string[]
          title: string
        }
        Update: {
          acted_by?: string | null
          action?: string
          action_type?: string | null
          created_at?: string
          id?: string
          option_chosen?: string | null
          question?: string | null
          result?: Json | null
          row_id?: string
          status?: string
          task_ids?: string[]
          title?: string
        }
        Relationships: []
      }
      decide_snoozes: {
        Row: {
          created_at: string
          id: string
          snoozed_until: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          snoozed_until: string
        }
        Update: {
          created_at?: string
          id?: string
          snoozed_until?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      funnel_events: {
        Row: {
          anon_id: string | null
          created_at: string
          email_hash: string | null
          event_key: string | null
          id: string
          launch_id: string | null
          metadata: NonNullable<Json>
          occurred_at: string
          source: string
          stage: string
          utm: NonNullable<Json>
          venture_id: string
        }
        ComputedFields: never
        Insert: {
          anon_id?: string | null
          created_at?: string
          email_hash?: string | null
          event_key?: string | null
          id?: string
          launch_id?: string | null
          metadata?: NonNullable<Json>
          occurred_at?: string
          source?: string
          stage: string
          utm?: NonNullable<Json>
          venture_id: string
        }
        Update: {
          anon_id?: string | null
          created_at?: string
          email_hash?: string | null
          event_key?: string | null
          id?: string
          launch_id?: string | null
          metadata?: NonNullable<Json>
          occurred_at?: string
          source?: string
          stage?: string
          utm?: NonNullable<Json>
          venture_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "funnel_events_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "venture_launches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "funnel_events_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_nodes: {
        Row: {
          asset_label: string | null
          asset_url: string | null
          checklist: NonNullable<Json>
          client_id: string
          client_project_id: string | null
          completed_at: string | null
          created_at: string
          id: string
          key: string
          label: string
          notes: string | null
          order_index: number
          started_at: string | null
          status: string
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_label?: string | null
          asset_url?: string | null
          checklist?: NonNullable<Json>
          client_id: string
          client_project_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          key: string
          label: string
          notes?: string | null
          order_index: number
          started_at?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          asset_label?: string | null
          asset_url?: string | null
          checklist?: NonNullable<Json>
          client_id?: string
          client_project_id?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          key?: string
          label?: string
          notes?: string | null
          order_index?: number
          started_at?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journey_nodes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journey_nodes_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journey_nodes_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "journey_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      journey_templates: {
        Row: {
          checklist: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          key: string
          label: string
          order_index: number
          tier: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          key: string
          label: string
          order_index: number
          tier: string
        }
        Update: {
          checklist?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          label?: string
          order_index?: number
          tier?: string
        }
        Relationships: []
      }
      launch_checklist_items: {
        Row: {
          checklist: NonNullable<Json>
          completed_at: string | null
          created_at: string
          due_date: string | null
          id: string
          key: string
          label: string
          launch_id: string
          notes: string | null
          order_index: number
          status: string
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          due_date?: string | null
          id?: string
          key: string
          label: string
          launch_id: string
          notes?: string | null
          order_index?: number
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          checklist?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          due_date?: string | null
          id?: string
          key?: string
          label?: string
          launch_id?: string
          notes?: string | null
          order_index?: number
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_checklist_items_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "venture_launches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "launch_checklist_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "launch_checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      launch_checklist_templates: {
        Row: {
          checklist: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          key: string
          label: string
          offset_days: number | null
          order_index: number
          venture_id: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          key: string
          label: string
          offset_days?: number | null
          order_index?: number
          venture_id: string
        }
        Update: {
          checklist?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          label?: string
          offset_days?: number | null
          order_index?: number
          venture_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "launch_checklist_templates_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      mcp_oauth_clients: {
        Row: {
          client_id: string
          client_name: string | null
          created_at: string
          grant_types: string[]
          metadata: NonNullable<Json>
          redirect_uris: string[]
          response_types: string[]
          scope: string | null
          token_endpoint_auth_method: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_name?: string | null
          created_at?: string
          grant_types?: string[]
          metadata?: NonNullable<Json>
          redirect_uris?: string[]
          response_types?: string[]
          scope?: string | null
          token_endpoint_auth_method?: string
        }
        Update: {
          client_id?: string
          client_name?: string | null
          created_at?: string
          grant_types?: string[]
          metadata?: NonNullable<Json>
          redirect_uris?: string[]
          response_types?: string[]
          scope?: string | null
          token_endpoint_auth_method?: string
        }
        Relationships: []
      }
      mcp_oauth_codes: {
        Row: {
          client_id: string
          code: string
          code_challenge: string
          code_challenge_method: string
          created_at: string
          expires_at: string
          redirect_uri: string
          scope: string | null
          used: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          code: string
          code_challenge: string
          code_challenge_method?: string
          created_at?: string
          expires_at: string
          redirect_uri: string
          scope?: string | null
          used?: boolean
          user_id: string
        }
        Update: {
          client_id?: string
          code?: string
          code_challenge?: string
          code_challenge_method?: string
          created_at?: string
          expires_at?: string
          redirect_uri?: string
          scope?: string | null
          used?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mcp_oauth_codes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "mcp_oauth_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      mcp_oauth_tokens: {
        Row: {
          client_id: string
          created_at: string
          expires_at: string
          id: string
          last_used_at: string | null
          revoked: boolean
          scope: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          expires_at: string
          id?: string
          last_used_at?: string | null
          revoked?: boolean
          scope?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          last_used_at?: string | null
          revoked?: boolean
          scope?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mcp_oauth_tokens_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "mcp_oauth_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      meeting_notes: {
        Row: {
          action_items: NonNullable<Json>
          created_at: string
          event_id: string
          notes: string | null
          summarised_at: string | null
          summary: Json | null
          summary_error: string | null
          summary_model: string | null
          transcript: string | null
          transcript_added_at: string | null
          transcript_source: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_items?: NonNullable<Json>
          created_at?: string
          event_id: string
          notes?: string | null
          summarised_at?: string | null
          summary?: Json | null
          summary_error?: string | null
          summary_model?: string | null
          transcript?: string | null
          transcript_added_at?: string | null
          transcript_source?: string | null
          updated_at?: string
        }
        Update: {
          action_items?: NonNullable<Json>
          created_at?: string
          event_id?: string
          notes?: string | null
          summarised_at?: string | null
          summary?: Json | null
          summary_error?: string | null
          summary_model?: string | null
          transcript?: string | null
          transcript_added_at?: string | null
          transcript_source?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_notes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
        ]
      }
      metric_snapshots: {
        Row: {
          captured_on: string
          created_at: string
          id: string
          metric_key: string
          notes: string | null
          source: string
          value: number
          venture_id: string
        }
        ComputedFields: never
        Insert: {
          captured_on: string
          created_at?: string
          id?: string
          metric_key: string
          notes?: string | null
          source?: string
          value: number
          venture_id: string
        }
        Update: {
          captured_on?: string
          created_at?: string
          id?: string
          metric_key?: string
          notes?: string | null
          source?: string
          value?: number
          venture_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "metric_snapshots_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_connections: {
        Row: {
          account_email: string | null
          account_label: string | null
          connected_at: string | null
          created_at: string
          id: string
          last_error: string | null
          last_sync_at: string | null
          oauth_state: string | null
          oauth_state_expires_at: string | null
          provider: string
          region: string | null
          scopes: string[]
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_email?: string | null
          account_label?: string | null
          connected_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          oauth_state?: string | null
          oauth_state_expires_at?: string | null
          provider: string
          region?: string | null
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Update: {
          account_email?: string | null
          account_label?: string | null
          connected_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          last_sync_at?: string | null
          oauth_state?: string | null
          oauth_state_expires_at?: string | null
          provider?: string
          region?: string | null
          scopes?: string[]
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      oauth_tokens: {
        Row: {
          access_token: string
          expires_at: string | null
          provider: string
          refresh_token: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          expires_at?: string | null
          provider: string
          refresh_token?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string
          expires_at?: string | null
          provider?: string
          refresh_token?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_tokens_provider_fkey"
            columns: ["provider"]
            isOneToOne: true
            referencedRelation: "oauth_connections"
            referencedColumns: ["provider"]
          },
        ]
      }
      onboarding_chat_requests: {
        Row: {
          created_at: string
          id: string
          ip: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip: string
        }
        Update: {
          created_at?: string
          id?: string
          ip?: string
        }
        Relationships: []
      }
      onboarding_invites: {
        Row: {
          business_name: string | null
          completed_at: string | null
          contact_email: string | null
          contact_name: string | null
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          last_opened_at: string | null
          note: string | null
          revoked: boolean
          source_order_id: string | null
          submission_id: string | null
          surecart_customer_id: string | null
          surecart_subscription_id: string | null
          tier: string | null
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_name?: string | null
          completed_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          last_opened_at?: string | null
          note?: string | null
          revoked?: boolean
          source_order_id?: string | null
          submission_id?: string | null
          surecart_customer_id?: string | null
          surecart_subscription_id?: string | null
          tier?: string | null
          token: string
          updated_at?: string
        }
        Update: {
          business_name?: string | null
          completed_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          last_opened_at?: string | null
          note?: string | null
          revoked?: boolean
          source_order_id?: string | null
          submission_id?: string | null
          surecart_customer_id?: string | null
          surecart_subscription_id?: string | null
          tier?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      onboarding_submissions: {
        Row: {
          business_name: string | null
          completed: boolean
          contact_email: string | null
          contact_name: string | null
          conversation: NonNullable<Json>
          created_at: string
          id: string
          invite_id: string | null
          last_activity_at: string | null
          submitted_ip: string | null
          summary: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_name?: string | null
          completed?: boolean
          contact_email?: string | null
          contact_name?: string | null
          conversation?: NonNullable<Json>
          created_at?: string
          id?: string
          invite_id?: string | null
          last_activity_at?: string | null
          submitted_ip?: string | null
          summary?: Json | null
          updated_at?: string
        }
        Update: {
          business_name?: string | null
          completed?: boolean
          contact_email?: string | null
          contact_name?: string | null
          conversation?: NonNullable<Json>
          created_at?: string
          id?: string
          invite_id?: string | null
          last_activity_at?: string | null
          submitted_ip?: string | null
          summary?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      payment_connections: {
        Row: {
          account_label: string | null
          connected_at: string | null
          created_at: string
          last_error: string | null
          last_sync_at: string | null
          live_mode: boolean | null
          provider: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_label?: string | null
          connected_at?: string | null
          created_at?: string
          last_error?: string | null
          last_sync_at?: string | null
          live_mode?: boolean | null
          provider: string
          status?: string
          updated_at?: string
        }
        Update: {
          account_label?: string | null
          connected_at?: string | null
          created_at?: string
          last_error?: string | null
          last_sync_at?: string | null
          live_mode?: boolean | null
          provider?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_credentials: {
        Row: {
          provider: string
          secret: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          provider: string
          secret: string
          updated_at?: string
        }
        Update: {
          provider?: string
          secret?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_credentials_provider_fkey"
            columns: ["provider"]
            isOneToOne: true
            referencedRelation: "payment_connections"
            referencedColumns: ["provider"]
          },
        ]
      }
      payment_schedules: {
        Row: {
          client_id: string
          client_project_id: string
          created_at: string
          currency: string
          id: string
          proposal_id: string | null
          source: string
          status: string
          title: string
          total_cents: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_project_id: string
          created_at?: string
          currency?: string
          id?: string
          proposal_id?: string | null
          source: string
          status?: string
          title?: string
          total_cents?: number | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          client_project_id?: string
          created_at?: string
          currency?: string
          id?: string
          proposal_id?: string | null
          source?: string
          status?: string
          title?: string
          total_cents?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_schedules_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_schedules_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_schedules_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: true
            referencedRelation: "client_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount_cents: number
          checkout_id: string | null
          client_id: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string | null
          customer_ref: string | null
          description: string | null
          external_id: string
          id: string
          live_mode: boolean
          paid_at: string | null
          processor_ref: string | null
          provider: string
          refunded_cents: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          checkout_id?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_ref?: string | null
          description?: string | null
          external_id: string
          id?: string
          live_mode?: boolean
          paid_at?: string | null
          processor_ref?: string | null
          provider: string
          refunded_cents?: number
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          checkout_id?: string | null
          client_id?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_ref?: string | null
          description?: string | null
          external_id?: string
          id?: string
          live_mode?: boolean
          paid_at?: string | null
          processor_ref?: string | null
          provider?: string
          refunded_cents?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_view_as_log: {
        Row: {
          actor_label: string
          actor_user_id: string | null
          client_id: string
          created_at: string
          event: string
          expires_at: string
          id: string
          issuer: string
          jti: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          actor_label: string
          actor_user_id?: string | null
          client_id: string
          created_at?: string
          event: string
          expires_at: string
          id?: string
          issuer: string
          jti: string
          user_agent?: string | null
        }
        Update: {
          actor_label?: string
          actor_user_id?: string | null
          client_id?: string
          created_at?: string
          event?: string
          expires_at?: string
          id?: string
          issuer?: string
          jti?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_view_as_log_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_approval_events: {
        Row: {
          action: string
          approver_name: string | null
          created_at: string
          id: string
          kind: string
          note: string | null
          path: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          approver_name?: string | null
          created_at?: string
          id?: string
          kind: string
          note?: string | null
          path: string
          project_id: string
        }
        Update: {
          action?: string
          approver_name?: string | null
          created_at?: string
          id?: string
          kind?: string
          note?: string | null
          path?: string
          project_id?: string
        }
        Relationships: []
      }
      preview_approvals: {
        Row: {
          approved_at: string
          approver_name: string | null
          created_at: string
          id: string
          kind: string
          path: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approver_name?: string | null
          created_at?: string
          id?: string
          kind: string
          path: string
          project_id: string
        }
        Update: {
          approved_at?: string
          approver_name?: string | null
          created_at?: string
          id?: string
          kind?: string
          path?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preview_approvals_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "preview_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_comment_replies: {
        Row: {
          author_name: string | null
          body: string
          comment_id: string
          created_at: string
          edit_token: string | null
          id: string
          is_admin: boolean
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body: string
          comment_id: string
          created_at?: string
          edit_token?: string | null
          id?: string
          is_admin?: boolean
        }
        Update: {
          author_name?: string | null
          body?: string
          comment_id?: string
          created_at?: string
          edit_token?: string | null
          id?: string
          is_admin?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "preview_comment_replies_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "preview_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_comments: {
        Row: {
          author_name: string | null
          body: string
          created_at: string
          edit_token: string | null
          id: string
          page_path: string
          pin_number: number
          project_id: string
          selector: string
          status: string
          updated_at: string
          viewport_width: number | null
          x_pct: number
          y_pct: number
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body: string
          created_at?: string
          edit_token?: string | null
          id?: string
          page_path?: string
          pin_number: number
          project_id: string
          selector: string
          status?: string
          updated_at?: string
          viewport_width?: number | null
          x_pct?: number
          y_pct?: number
        }
        Update: {
          author_name?: string | null
          body?: string
          created_at?: string
          edit_token?: string | null
          id?: string
          page_path?: string
          pin_number?: number
          project_id?: string
          selector?: string
          status?: string
          updated_at?: string
          viewport_width?: number | null
          x_pct?: number
          y_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "preview_comments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "preview_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_external_pages: {
        Row: {
          created_at: string
          group_label: string | null
          id: string
          label: string | null
          order_index: number
          path: string
          project_id: string
          visible_to_client: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_label?: string | null
          id?: string
          label?: string | null
          order_index?: number
          path: string
          project_id: string
          visible_to_client?: boolean
        }
        Update: {
          created_at?: string
          group_label?: string | null
          id?: string
          label?: string | null
          order_index?: number
          path?: string
          project_id?: string
          visible_to_client?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "preview_external_pages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "preview_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_files: {
        Row: {
          content_type: string | null
          created_at: string
          group_label: string | null
          id: string
          label: string | null
          order_index: number
          path: string
          project_id: string
          size_bytes: number | null
          visible_to_client: boolean
        }
        ComputedFields: never
        Insert: {
          content_type?: string | null
          created_at?: string
          group_label?: string | null
          id?: string
          label?: string | null
          order_index?: number
          path: string
          project_id: string
          size_bytes?: number | null
          visible_to_client?: boolean
        }
        Update: {
          content_type?: string | null
          created_at?: string
          group_label?: string | null
          id?: string
          label?: string | null
          order_index?: number
          path?: string
          project_id?: string
          size_bytes?: number | null
          visible_to_client?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "preview_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "preview_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_page_comments: {
        Row: {
          author_name: string | null
          body: string
          created_at: string
          id: string
          path: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body: string
          created_at?: string
          id?: string
          path: string
          project_id: string
        }
        Update: {
          author_name?: string | null
          body?: string
          created_at?: string
          id?: string
          path?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preview_page_comments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "preview_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      preview_projects: {
        Row: {
          archived: boolean
          client_label: string | null
          client_project_id: string | null
          created_at: string
          entry_path: string
          external_base_url: string | null
          feedback_enabled: boolean
          id: string
          is_multi_page: boolean
          last_crawled_at: string | null
          name: string
          slug: string
          source_type: string
          storage_prefix: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          client_label?: string | null
          client_project_id?: string | null
          created_at?: string
          entry_path?: string
          external_base_url?: string | null
          feedback_enabled?: boolean
          id?: string
          is_multi_page?: boolean
          last_crawled_at?: string | null
          name: string
          slug: string
          source_type?: string
          storage_prefix: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          client_label?: string | null
          client_project_id?: string | null
          created_at?: string
          entry_path?: string
          external_base_url?: string | null
          feedback_enabled?: boolean
          id?: string
          is_multi_page?: boolean
          last_crawled_at?: string | null
          name?: string
          slug?: string
          source_type?: string
          storage_prefix?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "preview_projects_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_invoices: {
        Row: {
          amount_cents: number
          checkout_url: string | null
          client_id: string
          client_project_id: string
          created_at: string
          currency: string
          due_date: string | null
          due_days: number | null
          id: string
          label: string
          notes: string | null
          paid_at: string | null
          proposal_id: string | null
          schedule_id: string | null
          sent_at: string | null
          sequence: number
          status: string
          surecart_checkout_id: string | null
          surecart_invoice_id: string | null
          surecart_order_id: string | null
          trigger: string | null
          updated_at: string
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          checkout_url?: string | null
          client_id: string
          client_project_id: string
          created_at?: string
          currency?: string
          due_date?: string | null
          due_days?: number | null
          id?: string
          label: string
          notes?: string | null
          paid_at?: string | null
          proposal_id?: string | null
          schedule_id?: string | null
          sent_at?: string | null
          sequence?: number
          status?: string
          surecart_checkout_id?: string | null
          surecart_invoice_id?: string | null
          surecart_order_id?: string | null
          trigger?: string | null
          updated_at?: string
          voided_at?: string | null
        }
        Update: {
          amount_cents?: number
          checkout_url?: string | null
          client_id?: string
          client_project_id?: string
          created_at?: string
          currency?: string
          due_date?: string | null
          due_days?: number | null
          id?: string
          label?: string
          notes?: string | null
          paid_at?: string | null
          proposal_id?: string | null
          schedule_id?: string | null
          sent_at?: string | null
          sequence?: number
          status?: string
          surecart_checkout_id?: string | null
          surecart_invoice_id?: string | null
          surecart_order_id?: string | null
          trigger?: string | null
          updated_at?: string
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_invoices_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "client_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_invoices_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "payment_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      project_links: {
        Row: {
          client_project_id: string
          created_at: string
          id: string
          label: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          client_project_id: string
          created_at?: string
          id?: string
          label: string
          updated_at?: string
          url: string
        }
        Update: {
          client_project_id?: string
          created_at?: string
          id?: string
          label?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      project_notes: {
        Row: {
          body: string
          client_project_id: string
          created_at: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          client_project_id: string
          created_at?: string
          id?: string
          updated_at?: string
        }
        Update: {
          body?: string
          client_project_id?: string
          created_at?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_progress_reports: {
        Row: {
          client_project_id: string
          created_at: string
          error: string | null
          id: string
          period_end: string
          period_start: string
          recipients: string[]
          sent_at: string | null
          summary_html: string | null
          summary_markdown: string | null
          task_ids: string[]
        }
        ComputedFields: never
        Insert: {
          client_project_id: string
          created_at?: string
          error?: string | null
          id?: string
          period_end: string
          period_start: string
          recipients?: string[]
          sent_at?: string | null
          summary_html?: string | null
          summary_markdown?: string | null
          task_ids?: string[]
        }
        Update: {
          client_project_id?: string
          created_at?: string
          error?: string | null
          id?: string
          period_end?: string
          period_start?: string
          recipients?: string[]
          sent_at?: string | null
          summary_html?: string | null
          summary_markdown?: string | null
          task_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "project_progress_reports_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_secrets: {
        Row: {
          client_project_id: string
          created_at: string
          created_by: string | null
          encrypted_value: string
          hint: string | null
          id: string
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_project_id: string
          created_at?: string
          created_by?: string | null
          encrypted_value: string
          hint?: string | null
          id?: string
          key: string
          updated_at?: string
        }
        Update: {
          client_project_id?: string
          created_at?: string
          created_by?: string | null
          encrypted_value?: string
          hint?: string | null
          id?: string
          key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_secrets_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_task_activity: {
        Row: {
          created_at: string
          dedup_key: string
          id: string
          kind: string
          message: string
          metadata: NonNullable<Json>
          occurred_at: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedup_key?: string
          id?: string
          kind: string
          message: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          task_id: string
        }
        Update: {
          created_at?: string
          dedup_key?: string
          id?: string
          kind?: string
          message?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_task_activity_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      project_task_attachments: {
        Row: {
          bucket: string
          created_at: string
          file_name: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          task_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          bucket?: string
          created_at?: string
          file_name: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          task_id: string
          uploaded_by?: string | null
        }
        Update: {
          bucket?: string
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          task_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      project_task_comments: {
        Row: {
          acknowledged_by: string[]
          author_name: string
          author_user_id: string | null
          body: string
          created_at: string
          id: string
          mentions: string[]
          task_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_by?: string[]
          author_name: string
          author_user_id?: string | null
          body: string
          created_at?: string
          id?: string
          mentions?: string[]
          task_id: string
          updated_at?: string
        }
        Update: {
          acknowledged_by?: string[]
          author_name?: string
          author_user_id?: string | null
          body?: string
          created_at?: string
          id?: string
          mentions?: string[]
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      project_task_epics: {
        Row: {
          client_project_id: string
          color: string | null
          created_at: string
          id: string
          journey_stage_key: string | null
          locked: boolean
          name: string
          order_index: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_project_id: string
          color?: string | null
          created_at?: string
          id?: string
          journey_stage_key?: string | null
          locked?: boolean
          name: string
          order_index?: number
          updated_at?: string
        }
        Update: {
          client_project_id?: string
          color?: string | null
          created_at?: string
          id?: string
          journey_stage_key?: string | null
          locked?: boolean
          name?: string
          order_index?: number
          updated_at?: string
        }
        Relationships: []
      }
      project_tasks: {
        Row: {
          acceptance_criteria: NonNullable<Json>
          assignee_admin_id: string | null
          assignee_kind: Database["public"]["Enums"]["project_task_assignee_kind"]
          auto_key: string | null
          blocked_by: string[]
          claimed_at: string | null
          claimed_by: string | null
          client_project_id: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string | null
          design_url: string | null
          due_date: string | null
          email_template: Json | null
          epic_id: string | null
          id: string
          journey_item_key: string | null
          manual_prereqs: string | null
          name: string
          order_index: number
          parent_task_id: string | null
          platform: string | null
          priority: Database["public"]["Enums"]["project_task_priority"]
          size: string | null
          status: Database["public"]["Enums"]["project_task_status"]
          tags: string[]
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          acceptance_criteria?: NonNullable<Json>
          assignee_admin_id?: string | null
          assignee_kind?: Database["public"]["Enums"]["project_task_assignee_kind"]
          auto_key?: string | null
          blocked_by?: string[]
          claimed_at?: string | null
          claimed_by?: string | null
          client_project_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          design_url?: string | null
          due_date?: string | null
          email_template?: Json | null
          epic_id?: string | null
          id?: string
          journey_item_key?: string | null
          manual_prereqs?: string | null
          name: string
          order_index?: number
          parent_task_id?: string | null
          platform?: string | null
          priority?: Database["public"]["Enums"]["project_task_priority"]
          size?: string | null
          status?: Database["public"]["Enums"]["project_task_status"]
          tags?: string[]
          updated_at?: string
          url?: string | null
        }
        Update: {
          acceptance_criteria?: NonNullable<Json>
          assignee_admin_id?: string | null
          assignee_kind?: Database["public"]["Enums"]["project_task_assignee_kind"]
          auto_key?: string | null
          blocked_by?: string[]
          claimed_at?: string | null
          claimed_by?: string | null
          client_project_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          design_url?: string | null
          due_date?: string | null
          email_template?: Json | null
          epic_id?: string | null
          id?: string
          journey_item_key?: string | null
          manual_prereqs?: string | null
          name?: string
          order_index?: number
          parent_task_id?: string | null
          platform?: string | null
          priority?: Database["public"]["Enums"]["project_task_priority"]
          size?: string | null
          status?: Database["public"]["Enums"]["project_task_status"]
          tags?: string[]
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_tasks_assignee_admin_id_fkey"
            columns: ["assignee_admin_id"]
            isOneToOne: false
            referencedRelation: "admin_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "project_task_epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      proposal_events: {
        Row: {
          actor: string
          client_id: string | null
          created_at: string
          detail: NonNullable<Json>
          event_type: string
          id: string
          occurred_at: string
          proposal_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          client_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          event_type: string
          id?: string
          occurred_at?: string
          proposal_id: string
        }
        Update: {
          actor?: string
          client_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          event_type?: string
          id?: string
          occurred_at?: string
          proposal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposal_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proposal_events_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "client_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_approval_attachments: {
        Row: {
          created_at: string
          feedback_id: string | null
          file_name: string
          id: string
          mime_type: string | null
          prospect_id: string
          size_bytes: number | null
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feedback_id?: string | null
          file_name: string
          id?: string
          mime_type?: string | null
          prospect_id: string
          size_bytes?: number | null
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          feedback_id?: string | null
          file_name?: string
          id?: string
          mime_type?: string | null
          prospect_id?: string
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prospect_approval_attachments_feedback_id_fkey"
            columns: ["feedback_id"]
            isOneToOne: false
            referencedRelation: "prospect_approval_feedback"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospect_approval_attachments_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospect_approvals"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_approval_feedback: {
        Row: {
          approval_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          preview_version: string
          prospect_key: string
          round: number
        }
        ComputedFields: never
        Insert: {
          approval_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          preview_version: string
          prospect_key: string
          round: number
        }
        Update: {
          approval_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          preview_version?: string
          prospect_key?: string
          round?: number
        }
        Relationships: [
          {
            foreignKeyName: "prospect_approval_feedback_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "prospect_approvals"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_approvals: {
        Row: {
          batch: string
          city: string | null
          company: string
          contact_email: string | null
          contact_name: string | null
          created_at: string
          current_site_url: string | null
          decided_at: string | null
          decided_by: string | null
          email_body: string | null
          email_subject: string | null
          hook: string | null
          id: string
          notes: string | null
          preview_image_url: string | null
          preview_url: string | null
          rebuild_issue_closed_at: string | null
          rebuild_issue_id: string | null
          rebuild_issue_identifier: string | null
          rebuild_round: number
          rebuild_status: string | null
          rebuild_stuck_reason: string | null
          rebuilt_from: string | null
          slug: string
          status: string
          trade: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch: string
          city?: string | null
          company: string
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          current_site_url?: string | null
          decided_at?: string | null
          decided_by?: string | null
          email_body?: string | null
          email_subject?: string | null
          hook?: string | null
          id?: string
          notes?: string | null
          preview_image_url?: string | null
          preview_url?: string | null
          rebuild_issue_closed_at?: string | null
          rebuild_issue_id?: string | null
          rebuild_issue_identifier?: string | null
          rebuild_round?: number
          rebuild_status?: string | null
          rebuild_stuck_reason?: string | null
          rebuilt_from?: string | null
          slug: string
          status?: string
          trade?: string | null
          updated_at?: string
        }
        Update: {
          batch?: string
          city?: string | null
          company?: string
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          current_site_url?: string | null
          decided_at?: string | null
          decided_by?: string | null
          email_body?: string | null
          email_subject?: string | null
          hook?: string | null
          id?: string
          notes?: string | null
          preview_image_url?: string | null
          preview_url?: string | null
          rebuild_issue_closed_at?: string | null
          rebuild_issue_id?: string | null
          rebuild_issue_identifier?: string | null
          rebuild_round?: number
          rebuild_status?: string | null
          rebuild_stuck_reason?: string | null
          rebuilt_from?: string | null
          slug?: string
          status?: string
          trade?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospect_approvals_rebuilt_from_fkey"
            columns: ["rebuilt_from"]
            isOneToOne: false
            referencedRelation: "prospect_approvals"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      queue_fire_log: {
        Row: {
          client_project_id: string | null
          detail: string | null
          fired_at: string
          id: number
          outcome: string
          route_id: string | null
          task_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_project_id?: string | null
          detail?: string | null
          fired_at?: string
          id?: number
          outcome: string
          route_id?: string | null
          task_id?: string | null
        }
        Update: {
          client_project_id?: string | null
          detail?: string | null
          fired_at?: string
          id?: number
          outcome?: string
          route_id?: string | null
          task_id?: string | null
        }
        Relationships: []
      }
      queue_fire_routes: {
        Row: {
          client_project_id: string | null
          created_at: string
          debounce_seconds: number
          enabled: boolean
          id: string
          secret_prefix: string
          target: string
        }
        ComputedFields: never
        Insert: {
          client_project_id?: string | null
          created_at?: string
          debounce_seconds?: number
          enabled?: boolean
          id?: string
          secret_prefix: string
          target?: string
        }
        Update: {
          client_project_id?: string | null
          created_at?: string
          debounce_seconds?: number
          enabled?: boolean
          id?: string
          secret_prefix?: string
          target?: string
        }
        Relationships: [
          {
            foreignKeyName: "queue_fire_routes_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_entries: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string | null
          description: string | null
          external_id: string | null
          id: string
          kind: string
          launch_id: string | null
          metadata: NonNullable<Json>
          occurred_at: string
          source: string
          venture_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          description?: string | null
          external_id?: string | null
          id?: string
          kind?: string
          launch_id?: string | null
          metadata?: NonNullable<Json>
          occurred_at: string
          source?: string
          venture_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          description?: string | null
          external_id?: string | null
          id?: string
          kind?: string
          launch_id?: string | null
          metadata?: NonNullable<Json>
          occurred_at?: string
          source?: string
          venture_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "revenue_entries_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "venture_launches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_entries_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      social_design_templates: {
        Row: {
          active: boolean
          client_project_id: string
          created_at: string
          created_by: string | null
          design_notes: string | null
          format_support: string
          html_source: string
          id: string
          name: string
          slide_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          client_project_id: string
          created_at?: string
          created_by?: string | null
          design_notes?: string | null
          format_support?: string
          html_source: string
          id?: string
          name: string
          slide_count?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          client_project_id?: string
          created_at?: string
          created_by?: string | null
          design_notes?: string | null
          format_support?: string
          html_source?: string
          id?: string
          name?: string
          slide_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_design_templates_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      social_follower_snapshots: {
        Row: {
          captured_at: string
          client_project_id: string
          created_at: string
          follower_count: number
          id: string
          platform: string
          source: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          client_project_id: string
          created_at?: string
          follower_count: number
          id?: string
          platform: string
          source?: string
        }
        Update: {
          captured_at?: string
          client_project_id?: string
          created_at?: string
          follower_count?: number
          id?: string
          platform?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_follower_snapshots_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      social_images: {
        Row: {
          caption: string | null
          caption_error: string | null
          caption_status: string
          client_project_id: string
          copost_error: string | null
          copost_sent_at: string | null
          copost_status: string
          created_at: string
          created_by: string | null
          hashtags: string[]
          height: number | null
          id: string
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          updated_at: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          caption_error?: string | null
          caption_status?: string
          client_project_id: string
          copost_error?: string | null
          copost_sent_at?: string | null
          copost_status?: string
          created_at?: string
          created_by?: string | null
          hashtags?: string[]
          height?: number | null
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          width?: number | null
        }
        Update: {
          caption?: string | null
          caption_error?: string | null
          caption_status?: string
          client_project_id?: string
          copost_error?: string | null
          copost_sent_at?: string | null
          copost_status?: string
          created_at?: string
          created_by?: string | null
          hashtags?: string[]
          height?: number | null
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "social_images_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_batches: {
        Row: {
          brief: string | null
          carousel_count: number
          client_project_id: string
          created_at: string
          created_by: string | null
          design_template_id: string | null
          error: string | null
          id: string
          platform: string | null
          single_count: number
          slides_per_carousel: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brief?: string | null
          carousel_count?: number
          client_project_id: string
          created_at?: string
          created_by?: string | null
          design_template_id?: string | null
          error?: string | null
          id?: string
          platform?: string | null
          single_count?: number
          slides_per_carousel?: number
          status?: string
          updated_at?: string
        }
        Update: {
          brief?: string | null
          carousel_count?: number
          client_project_id?: string
          created_at?: string
          created_by?: string | null
          design_template_id?: string | null
          error?: string | null
          id?: string
          platform?: string | null
          single_count?: number
          slides_per_carousel?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_post_batches_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_batches_design_template_id_fkey"
            columns: ["design_template_id"]
            isOneToOne: false
            referencedRelation: "social_design_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_events: {
        Row: {
          client_project_id: string | null
          copost_post_id: string | null
          event: string
          id: number
          payload: NonNullable<Json>
          received_at: string
          schedule_id: string | null
          signature_valid: boolean | null
        }
        ComputedFields: never
        Insert: {
          client_project_id?: string | null
          copost_post_id?: string | null
          event: string
          id?: number
          payload?: NonNullable<Json>
          received_at?: string
          schedule_id?: string | null
          signature_valid?: boolean | null
        }
        Update: {
          client_project_id?: string | null
          copost_post_id?: string | null
          event?: string
          id?: number
          payload?: NonNullable<Json>
          received_at?: string
          schedule_id?: string | null
          signature_valid?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "social_post_events_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_events_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "social_schedule"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          batch_id: string
          caption: string | null
          client_project_id: string
          copost_post_id: string | null
          copy_provider: string | null
          created_at: string
          design_template_id: string | null
          error: string | null
          format: string
          hashtags: string[]
          id: string
          order_index: number
          published_at: string | null
          slides: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          caption?: string | null
          client_project_id: string
          copost_post_id?: string | null
          copy_provider?: string | null
          created_at?: string
          design_template_id?: string | null
          error?: string | null
          format?: string
          hashtags?: string[]
          id?: string
          order_index?: number
          published_at?: string | null
          slides?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          caption?: string | null
          client_project_id?: string
          copost_post_id?: string | null
          copy_provider?: string | null
          created_at?: string
          design_template_id?: string | null
          error?: string | null
          format?: string
          hashtags?: string[]
          id?: string
          order_index?: number
          published_at?: string | null
          slides?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "social_post_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_design_template_id_fkey"
            columns: ["design_template_id"]
            isOneToOne: false
            referencedRelation: "social_design_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      social_schedule: {
        Row: {
          agent_action_id: string | null
          attempts: number
          claimed_at: string | null
          client_project_id: string
          copost_post_id: string | null
          created_at: string
          created_by_agent: string | null
          id: string
          last_error: string | null
          max_attempts: number
          scheduled_at: string
          sent_at: string | null
          social_image_id: string | null
          social_post_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_action_id?: string | null
          attempts?: number
          claimed_at?: string | null
          client_project_id: string
          copost_post_id?: string | null
          created_at?: string
          created_by_agent?: string | null
          id?: string
          last_error?: string | null
          max_attempts?: number
          scheduled_at: string
          sent_at?: string | null
          social_image_id?: string | null
          social_post_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          agent_action_id?: string | null
          attempts?: number
          claimed_at?: string | null
          client_project_id?: string
          copost_post_id?: string | null
          created_at?: string
          created_by_agent?: string | null
          id?: string
          last_error?: string | null
          max_attempts?: number
          scheduled_at?: string
          sent_at?: string | null
          social_image_id?: string | null
          social_post_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_schedule_agent_action_id_fkey"
            columns: ["agent_action_id"]
            isOneToOne: false
            referencedRelation: "agent_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_schedule_agent_action_id_fkey"
            columns: ["agent_action_id"]
            isOneToOne: false
            referencedRelation: "agent_pending_actions_v"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_schedule_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_schedule_created_by_agent_fkey"
            columns: ["created_by_agent"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_schedule_social_image_id_fkey"
            columns: ["social_image_id"]
            isOneToOne: false
            referencedRelation: "social_images"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_schedule_social_post_id_fkey"
            columns: ["social_post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_signups: {
        Row: {
          answers: NonNullable<Json>
          business_name: string | null
          client_id: string | null
          client_project_id: string | null
          completed_at: string | null
          consented_at: string | null
          contact_name: string | null
          created_at: string
          email: string
          id: string
          phone: string | null
          status: string
          stripe_session_id: string | null
          timezone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          business_name?: string | null
          client_id?: string | null
          client_project_id?: string | null
          completed_at?: string | null
          consented_at?: string | null
          contact_name?: string | null
          created_at?: string
          email: string
          id?: string
          phone?: string | null
          status?: string
          stripe_session_id?: string | null
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          business_name?: string | null
          client_id?: string | null
          client_project_id?: string | null
          completed_at?: string | null
          consented_at?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string
          id?: string
          phone?: string | null
          status?: string
          stripe_session_id?: string | null
          timezone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_signups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_signups_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      surecontact_events: {
        Row: {
          campaign_id: string | null
          campaign_name: string | null
          client_id: string | null
          created_at: string
          event_type: string
          id: string
          ip_address: string | null
          message_id: string | null
          occurred_at: string | null
          payload: NonNullable<Json>
          proposal_id: string | null
          recipient_email: string | null
          url: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          campaign_name?: string | null
          client_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          ip_address?: string | null
          message_id?: string | null
          occurred_at?: string | null
          payload?: NonNullable<Json>
          proposal_id?: string | null
          recipient_email?: string | null
          url?: string | null
          user_agent?: string | null
        }
        Update: {
          campaign_id?: string | null
          campaign_name?: string | null
          client_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          ip_address?: string | null
          message_id?: string | null
          occurred_at?: string | null
          payload?: NonNullable<Json>
          proposal_id?: string | null
          recipient_email?: string | null
          url?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "surecontact_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "surecontact_events_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "client_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      task_field_defs: {
        Row: {
          archived: boolean
          client_project_id: string | null
          created_at: string
          help: string | null
          id: string
          key: string
          kind: string
          label: string
          options: NonNullable<Json>
          order_index: number
          scope: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          client_project_id?: string | null
          created_at?: string
          help?: string | null
          id?: string
          key: string
          kind?: string
          label: string
          options?: NonNullable<Json>
          order_index?: number
          scope?: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          client_project_id?: string | null
          created_at?: string
          help?: string | null
          id?: string
          key?: string
          kind?: string
          label?: string
          options?: NonNullable<Json>
          order_index?: number
          scope?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_field_defs_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      task_field_values: {
        Row: {
          field_id: string
          task_id: string
          updated_at: string
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          field_id: string
          task_id: string
          updated_at?: string
          value?: Json | null
        }
        Update: {
          field_id?: string
          task_id?: string
          updated_at?: string
          value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "task_field_values_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "task_field_defs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_field_values_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      venture_launches: {
        Row: {
          cart_close_at: string | null
          cart_open_at: string | null
          created_at: string
          ends_at: string | null
          goal_revenue_cents: number | null
          goal_signups: number | null
          id: string
          name: string
          notes: string | null
          slug: string
          starts_at: string | null
          status: string
          ticket_price_cents: number | null
          updated_at: string
          venture_id: string
        }
        ComputedFields: never
        Insert: {
          cart_close_at?: string | null
          cart_open_at?: string | null
          created_at?: string
          ends_at?: string | null
          goal_revenue_cents?: number | null
          goal_signups?: number | null
          id?: string
          name: string
          notes?: string | null
          slug: string
          starts_at?: string | null
          status?: string
          ticket_price_cents?: number | null
          updated_at?: string
          venture_id: string
        }
        Update: {
          cart_close_at?: string | null
          cart_open_at?: string | null
          created_at?: string
          ends_at?: string | null
          goal_revenue_cents?: number | null
          goal_signups?: number | null
          id?: string
          name?: string
          notes?: string | null
          slug?: string
          starts_at?: string | null
          status?: string
          ticket_price_cents?: number | null
          updated_at?: string
          venture_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venture_launches_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      ventures: {
        Row: {
          brand_color: string | null
          created_at: string
          currency: string
          description: string | null
          funnel_stages: NonNullable<Json>
          goal_members: number | null
          goal_mrr_cents: number | null
          id: string
          kind: string
          name: string
          platform: string | null
          platform_account_ref: string | null
          public_ingest_key: string | null
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_color?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          funnel_stages?: NonNullable<Json>
          goal_members?: number | null
          goal_mrr_cents?: number | null
          id?: string
          kind?: string
          name: string
          platform?: string | null
          platform_account_ref?: string | null
          public_ingest_key?: string | null
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          brand_color?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          funnel_stages?: NonNullable<Json>
          goal_members?: number | null
          goal_mrr_cents?: number | null
          id?: string
          kind?: string
          name?: string
          platform?: string | null
          platform_account_ref?: string | null
          public_ingest_key?: string | null
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      web_dev_discovery: {
        Row: {
          client_id: string
          client_project_id: string | null
          completed: boolean
          conversation: NonNullable<Json>
          created_at: string
          extracted_intake: Json | null
          id: string
          submitted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_project_id?: string | null
          completed?: boolean
          conversation?: NonNullable<Json>
          created_at?: string
          extracted_intake?: Json | null
          id?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          client_project_id?: string | null
          completed?: boolean
          conversation?: NonNullable<Json>
          created_at?: string
          extracted_intake?: Json | null
          id?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      web_dev_scheduled_emails: {
        Row: {
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          send_after: string
          sent_at: string | null
          task_id: string
          template_key: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          send_after: string
          sent_at?: string | null
          task_id: string
          template_key: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          send_after?: string
          sent_at?: string | null
          task_id?: string
          template_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "web_dev_scheduled_emails_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "project_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      agent_pending_actions_v: {
        Row: {
          agent_id: string | null
          agent_key: string | null
          agent_name: string | null
          created_at: string | null
          description: string | null
          id: string | null
          kind: string | null
          outward: boolean | null
          payload: Json | null
          run_id: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "agent_actions_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_actions_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "agent_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      client_logins_list: {
        Row: {
          client_id: string | null
          client_project_id: string | null
          created_at: string | null
          has_password: boolean | null
          id: string | null
          label: string | null
          note: string | null
          sort_order: number | null
          updated_at: string | null
          url: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          client_project_id?: string | null
          created_at?: string | null
          has_password?: never
          id?: string | null
          label?: string | null
          note?: string | null
          sort_order?: number | null
          updated_at?: string | null
          url?: string | null
          username?: string | null
        }
        Update: {
          client_id?: string | null
          client_project_id?: string | null
          created_at?: string | null
          has_password?: never
          id?: string | null
          label?: string | null
          note?: string | null
          sort_order?: number | null
          updated_at?: string | null
          url?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_logins_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_logins_client_project_id_fkey"
            columns: ["client_project_id"]
            isOneToOne: false
            referencedRelation: "client_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      latest_metric_snapshots_v: {
        Row: {
          captured_on: string | null
          metric_key: string | null
          source: string | null
          value: number | null
          venture_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "metric_snapshots_venture_id_fkey"
            columns: ["venture_id"]
            isOneToOne: false
            referencedRelation: "ventures"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_ledger_v: {
        Row: {
          amount_cents: number | null
          client_id: string | null
          currency: string | null
          kind: string | null
          launch_id: string | null
          occurred_at: string | null
          stream: string | null
          venture_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      advance_automation_01_in_progress: {
        Args: { _client_project_id: string }
        Returns: undefined
      }
      ara_webhook_token_is_set: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      ara_webhook_url_is_set: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      automation_01_criteria_for: { Args: { _key: string }; Returns: Json }
      brain_setup_criteria_for: { Args: { _key: string }; Returns: Json }
      claim_due_social_sends: {
        Args: { _limit?: number }
        Returns: {
          agent_action_id: string | null
          attempts: number
          claimed_at: string | null
          client_project_id: string
          copost_post_id: string | null
          created_at: string
          created_by_agent: string | null
          id: string
          last_error: string | null
          max_attempts: number
          scheduled_at: string
          sent_at: string | null
          social_image_id: string | null
          social_post_id: string | null
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "social_schedule"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_task: {
        Args: { _stale_after?: string; _task_id: string; _worker: string }
        Returns: {
          claimed: boolean
          held_by: string
          id: string
        }[]
      }
      client_exists_active: { Args: { _client_id: string }; Returns: boolean }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      ensure_automation_01_tasks_for_project: {
        Args: { _client_project_id: string }
        Returns: undefined
      }
      ensure_brain_setup_tasks_for_project: {
        Args: { _client_project_id: string }
        Returns: undefined
      }
      ensure_brand_kit_tasks_for_project: {
        Args: { _client_project_id: string }
        Returns: undefined
      }
      ensure_brand_voice_tasks_for_project: {
        Args: { _client_project_id: string }
        Returns: undefined
      }
      ensure_intake_tasks_for_project: {
        Args: { _client_project_id: string }
        Returns: undefined
      }
      fire_agent_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fire_ara_webhook: {
        Args: {
          p_client_project_id: string
          p_name: string
          p_status: string
          p_task_id: string
        }
        Returns: undefined
      }
      fire_automation_01_build: {
        Args: { _client_project_id: string }
        Returns: undefined
      }
      fire_brain_artifacts_generation: {
        Args: { _client_project_id: string }
        Returns: undefined
      }
      fire_email_status_poll: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fire_kickoff_webhook: { Args: { _client_id: string }; Returns: undefined }
      fire_portal_health_sweep: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fire_queue_routine: {
        Args: {
          p_client_project_id: string
          p_reason?: string
          p_task_id?: string
        }
        Returns: undefined
      }
      fire_social_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fire_surecontact_sync: {
        Args: { _client_id: string }
        Returns: undefined
      }
      fire_sync_rebuild_status: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fire_web_dev_scheduled_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fire_weekly_progress_reports: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_client_login: {
        Args: { _enc_key: string; _id: string }
        Returns: string
      }
      get_portal_client: { Args: { _client_id: string }; Returns: Json }
      get_project_secret: {
        Args: { _client_project_id: string; _enc_key: string; _key: string }
        Returns: string
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_portal_member: {
        Args: { _client_id: string; _user_id: string }
        Returns: boolean
      }
      is_portal_member_or_admin: {
        Args: { _client_id: string }
        Returns: boolean
      }
      log_email_event_for_clients_tasks: {
        Args: {
          _client_id: string
          _item_key: string
          _kind: string
          _message: string
          _occurred_at: string
        }
        Returns: undefined
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      next_preview_pin: { Args: { _project_id: string }; Returns: number }
      portal_project_audits: {
        Args: { _client_project_id: string }
        Returns: {
          client_name: string
          cover_note: string
          created_at: string
          id: string
          kind: string
          report_url: string
          reviewed_at: string
          shared_at: string
          slug: string
          version_count: number
        }[]
      }
      portal_project_phases: {
        Args: { _client_project_id: string }
        Returns: {
          completed_at: string
          id: string
          key: string
          label: string
          order_index: number
          started_at: string
          status: string
        }[]
      }
      portal_whoami: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_name: string
          client_id: string
          contact_name: string
          status: string
        }[]
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      reap_abandoned_agent_messages: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      reap_stranded_social_sends: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      release_task: {
        Args: { _task_id: string; _worker: string }
        Returns: undefined
      }
      reveal_client_login: {
        Args: { _client_id: string; _enc_key: string; _id: string }
        Returns: string
      }
      set_ara_webhook_token: { Args: { p_value: string }; Returns: boolean }
      set_client_login:
        | {
            Args: {
              _client_id: string
              _created_by?: string
              _enc_key?: string
              _id: string
              _label: string
              _note?: string
              _password: string
              _url: string
              _username: string
            }
            Returns: string
          }
        | {
            Args: {
              _client_id: string
              _client_project_id?: string
              _created_by?: string
              _enc_key?: string
              _id: string
              _label: string
              _note?: string
              _password: string
              _url: string
              _username: string
            }
            Returns: string
          }
      set_project_secret: {
        Args: {
          _client_project_id: string
          _created_by?: string
          _enc_key?: string
          _hint?: string
          _key: string
          _value: string
        }
        Returns: string
      }
      sync_email_tracking_to_task_activity: {
        Args: { _client_id: string }
        Returns: undefined
      }
    }
    Enums: {
      project_task_assignee_kind:
        | "unassigned"
        | "admin"
        | "claude"
        | "auto"
        | "client"
        | "agency"
        | "ara"
      project_task_priority: "low" | "normal" | "high" | "urgent"
      project_task_status:
        | "backlog"
        | "ready_for_claude"
        | "in_progress"
        | "needs_review"
        | "blocked"
        | "complete"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      project_task_assignee_kind: [
        "unassigned",
        "admin",
        "claude",
        "auto",
        "client",
        "agency",
        "ara",
      ],
      project_task_priority: ["low", "normal", "high", "urgent"],
      project_task_status: [
        "backlog",
        "ready_for_claude",
        "in_progress",
        "needs_review",
        "blocked",
        "complete",
      ],
    },
  },
} as const
