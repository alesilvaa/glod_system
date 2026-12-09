
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"diff": Json | null,"entity": string,"entity_id": string | null,"id": number,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"diff"?: Json | null,"entity": string,"entity_id"?: string | null,"id"?: never,"org_id": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"diff"?: Json | null,"entity"?: string,"entity_id"?: string | null,"id"?: never,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "active": boolean,"address": string | null,"created_at": string,"display_token": string,"id": string,"name": string,"org_id": string,"qr_checkin_enabled": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"address"?: string | null,"created_at"?: string,"display_token"?: string,"id"?: string,"name": string,"org_id": string,"qr_checkin_enabled"?: boolean
                  }
                  Update: {
                    "active"?: boolean,"address"?: string | null,"created_at"?: string,"display_token"?: string,"id"?: string,"name"?: string,"org_id"?: string,"qr_checkin_enabled"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "branches_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_handovers": {
                  Row: {
                    "amount_gs": number,"cash_session_id": string,"created_at": string,"id": string,"org_id": string,"received_by": string | null,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_gs": number,"cash_session_id": string,"created_at"?: string,"id"?: string,"org_id": string,"received_by"?: string | null,"staff_id": string
                  }
                  Update: {
                    "amount_gs"?: number,"cash_session_id"?: string,"created_at"?: string,"id"?: string,"org_id"?: string,"received_by"?: string | null,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_handovers_cash_session_id_org_id_fkey"
      columns: ["cash_session_id","org_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "cash_handovers_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cash_handovers_staff_id_org_id_fkey"
      columns: ["staff_id","org_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"cash_movements": {
                  Row: {
                    "amount_gs": number,"cash_session_id": string,"created_at": string,"created_by": string | null,"id": string,"kind": Database["public"]['Enums']["cash_movement_kind"],"note": string,"org_id": string,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_gs": number,"cash_session_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["cash_movement_kind"],"note": string,"org_id": string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount_gs"?: number,"cash_session_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["cash_movement_kind"],"note"?: string,"org_id"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_movements_cash_session_id_org_id_fkey"
      columns: ["cash_session_id","org_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "cash_movements_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"cash_sessions": {
                  Row: {
                    "branch_id": string,"closed_at": string | null,"closed_by": string | null,"counted_gs": number | null,"difference_gs": number | null,"expected_gs": number | null,"id": string,"label": string | null,"note": string | null,"opened_at": string,"opened_by": string | null,"opening_gs": number,"org_id": string,"status": Database["public"]['Enums']["cash_session_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"closed_at"?: string | null,"closed_by"?: string | null,"counted_gs"?: number | null,"difference_gs"?: number | null,"expected_gs"?: number | null,"id"?: string,"label"?: string | null,"note"?: string | null,"opened_at"?: string,"opened_by"?: string | null,"opening_gs": number,"org_id": string,"status"?: Database["public"]['Enums']["cash_session_status"]
                  }
                  Update: {
                    "branch_id"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"counted_gs"?: number | null,"difference_gs"?: number | null,"expected_gs"?: number | null,"id"?: string,"label"?: string | null,"note"?: string | null,"opened_at"?: string,"opened_by"?: string | null,"opening_gs"?: number,"org_id"?: string,"status"?: Database["public"]['Enums']["cash_session_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "cash_sessions_branch_id_org_id_fkey"
      columns: ["branch_id","org_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "cash_sessions_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "created_at": string,"created_by": string | null,"forgotten_at": string | null,"id": string,"name": string,"notes": string | null,"org_id": string,"phone": string | null,"source": Database["public"]['Enums']["customer_source"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"forgotten_at"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"org_id": string,"phone"?: string | null,"source"?: Database["public"]['Enums']["customer_source"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"forgotten_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"org_id"?: string,"phone"?: string | null,"source"?: Database["public"]['Enums']["customer_source"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"domain_events": {
                  Row: {
                    "attempts": number,"created_at": string,"id": number,"name": string,"org_id": string,"payload": NonNullable<Json>,"processed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"id"?: never,"name": string,"org_id": string,"payload"?: NonNullable<Json>,"processed_at"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"id"?: never,"name"?: string,"org_id"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "domain_events_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"goals": {
                  Row: {
                    "branch_id": string | null,"created_at": string,"id": string,"metric": Database["public"]['Enums']["goal_metric"],"org_id": string,"period": Database["public"]['Enums']["goal_period"],"staff_id": string | null,"target": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string | null,"created_at"?: string,"id"?: string,"metric": Database["public"]['Enums']["goal_metric"],"org_id": string,"period": Database["public"]['Enums']["goal_period"],"staff_id"?: string | null,"target": number,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string | null,"created_at"?: string,"id"?: string,"metric"?: Database["public"]['Enums']["goal_metric"],"org_id"?: string,"period"?: Database["public"]['Enums']["goal_period"],"staff_id"?: string | null,"target"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goals_branch_id_org_id_fkey"
      columns: ["branch_id","org_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "goals_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goals_staff_id_org_id_fkey"
      columns: ["staff_id","org_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"branch_ids": (string)[] | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"org_id": string,"revoked_at": string | null,"role": Database["public"]['Enums']["member_role"],"staff_id": string | null,"token": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"branch_ids"?: (string)[] | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["member_role"],"staff_id"?: string | null,"token"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"branch_ids"?: (string)[] | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"org_id"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"staff_id"?: string | null,"token"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_staff_id_org_id_fkey"
      columns: ["staff_id","org_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "branch_ids": (string)[] | null,"created_at": string,"id": string,"org_id": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_ids"?: (string)[] | null,"created_at"?: string,"id"?: string,"org_id": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  Update: {
                    "branch_ids"?: (string)[] | null,"created_at"?: string,"id"?: string,"org_id"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"modules": {
                  Row: {
                    "code": string,"is_core": boolean,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_core"?: boolean,"name": string
                  }
                  Update: {
                    "code"?: string,"is_core"?: boolean,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"org_limit_overrides": {
                  Row: {
                    "key": string,"org_id": string,"value": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"org_id": string,"value"?: number | null
                  }
                  Update: {
                    "key"?: string,"org_id"?: string,"value"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_limit_overrides_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"org_modules": {
                  Row: {
                    "created_at": string,"enabled": boolean,"module_code": string,"org_id": string,"source": Database["public"]['Enums']["module_source"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"enabled"?: boolean,"module_code": string,"org_id": string,"source": Database["public"]['Enums']["module_source"]
                  }
                  Update: {
                    "created_at"?: string,"enabled"?: boolean,"module_code"?: string,"org_id"?: string,"source"?: Database["public"]['Enums']["module_source"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_modules_module_code_fkey"
      columns: ["module_code"]
isOneToOne: false
      referencedRelation: "modules"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "org_modules_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"org_settings": {
                  Row: {
                    "barber_can_charge": boolean,"commission_mode": Database["public"]['Enums']["commission_mode"],"max_active_tickets_per_phone": number,"org_id": string,"ticket_footer": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "barber_can_charge"?: boolean,"commission_mode"?: Database["public"]['Enums']["commission_mode"],"max_active_tickets_per_phone"?: number,"org_id": string,"ticket_footer"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "barber_can_charge"?: boolean,"commission_mode"?: Database["public"]['Enums']["commission_mode"],"max_active_tickets_per_phone"?: number,"org_id"?: string,"ticket_footer"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_settings_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "contact_phone": string | null,"created_at": string,"currency": string,"id": string,"name": string,"slug": string,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_phone"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"name": string,"slug": string,"timezone"?: string
                  }
                  Update: {
                    "contact_phone"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"name"?: string,"slug"?: string,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "amount_gs": number,"created_at": string,"id": string,"method": Database["public"]['Enums']["payment_method"],"org_id": string,"sale_id": string,"tendered_gs": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_gs": number,"created_at"?: string,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"org_id": string,"sale_id": string,"tendered_gs"?: number | null
                  }
                  Update: {
                    "amount_gs"?: number,"created_at"?: string,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"org_id"?: string,"sale_id"?: string,"tendered_gs"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_sale_id_org_id_fkey"
      columns: ["sale_id","org_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"plan_limits": {
                  Row: {
                    "key": string,"plan_code": string,"value": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"plan_code": string,"value"?: number | null
                  }
                  Update: {
                    "key"?: string,"plan_code"?: string,"value"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_limits_plan_code_fkey"
      columns: ["plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    }
                  ]
                },"plan_modules": {
                  Row: {
                    "module_code": string,"plan_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "module_code": string,"plan_code": string
                  }
                  Update: {
                    "module_code"?: string,"plan_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plan_modules_module_code_fkey"
      columns: ["module_code"]
isOneToOne: false
      referencedRelation: "modules"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "plan_modules_plan_code_fkey"
      columns: ["plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    }
                  ]
                },"plans": {
                  Row: {
                    "active": boolean,"code": string,"name": string,"price_gs": number,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"name": string,"price_gs": number,"sort"?: number
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"name"?: string,"price_gs"?: number,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"platform_accounts": {
                  Row: {
                    "last_contacted_at": string | null,"next_contact_note": string | null,"next_contact_on": string | null,"org_id": string,"suspend_reason": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_contacted_at"?: string | null,"next_contact_note"?: string | null,"next_contact_on"?: string | null,"org_id": string,"suspend_reason"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "last_contacted_at"?: string | null,"next_contact_note"?: string | null,"next_contact_on"?: string | null,"org_id"?: string,"suspend_reason"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "platform_accounts_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_notes": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string | null,"hidden_at": string | null,"id": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"created_by"?: string | null,"hidden_at"?: string | null,"id"?: string,"org_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string | null,"hidden_at"?: string | null,"id"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "platform_notes_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_payments": {
                  Row: {
                    "amount_gs": number,"before": Json | null,"id": string,"method": Database["public"]['Enums']["platform_payment_method"],"months": number,"note": string | null,"org_id": string,"paid_at": string,"period_end": string,"period_start": string,"plan_code": string,"recorded_by": string | null,"reference": string | null,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_gs": number,"before"?: Json | null,"id"?: string,"method"?: Database["public"]['Enums']["platform_payment_method"],"months": number,"note"?: string | null,"org_id": string,"paid_at"?: string,"period_end": string,"period_start": string,"plan_code": string,"recorded_by"?: string | null,"reference"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount_gs"?: number,"before"?: Json | null,"id"?: string,"method"?: Database["public"]['Enums']["platform_payment_method"],"months"?: number,"note"?: string | null,"org_id"?: string,"paid_at"?: string,"period_end"?: string,"period_start"?: string,"plan_code"?: string,"recorded_by"?: string | null,"reference"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "platform_payments_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "platform_payments_plan_code_fkey"
      columns: ["plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"commission_pct": number | null,"cost_gs": number,"created_at": string,"id": string,"min_stock": number,"name": string,"org_id": string,"price_gs": number,"sort": number,"track_stock": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"commission_pct"?: number | null,"cost_gs"?: number,"created_at"?: string,"id"?: string,"min_stock"?: number,"name": string,"org_id": string,"price_gs": number,"sort"?: number,"track_stock"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"commission_pct"?: number | null,"cost_gs"?: number,"created_at"?: string,"id"?: string,"min_stock"?: number,"name"?: string,"org_id"?: string,"price_gs"?: number,"sort"?: number,"track_stock"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"queue_counters": {
                  Row: {
                    "branch_id": string,"last_no": number,"org_id": string,"service_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"last_no": number,"org_id": string,"service_date": string
                  }
                  Update: {
                    "branch_id"?: string,"last_no"?: number,"org_id"?: string,"service_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "queue_counters_branch_id_org_id_fkey"
      columns: ["branch_id","org_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "queue_counters_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"sale_items": {
                  Row: {
                    "commission_gs": number,"commission_pct": number,"id": string,"item_type": Database["public"]['Enums']["sale_item_type"],"name_snapshot": string,"org_id": string,"product_id": string | null,"qty": number,"sale_id": string,"service_id": string | null,"staff_id": string | null,"total_gs": number,"unit_cost_gs": number,"unit_price_gs": number
                  }
                  ComputedFields: never
                  Insert: {
                    "commission_gs"?: number,"commission_pct"?: number,"id"?: string,"item_type": Database["public"]['Enums']["sale_item_type"],"name_snapshot": string,"org_id": string,"product_id"?: string | null,"qty": number,"sale_id": string,"service_id"?: string | null,"staff_id"?: string | null,"total_gs": number,"unit_cost_gs"?: number,"unit_price_gs": number
                  }
                  Update: {
                    "commission_gs"?: number,"commission_pct"?: number,"id"?: string,"item_type"?: Database["public"]['Enums']["sale_item_type"],"name_snapshot"?: string,"org_id"?: string,"product_id"?: string | null,"qty"?: number,"sale_id"?: string,"service_id"?: string | null,"staff_id"?: string | null,"total_gs"?: number,"unit_cost_gs"?: number,"unit_price_gs"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "sale_items_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sale_items_product_id_org_id_fkey"
      columns: ["product_id","org_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "sale_items_sale_id_org_id_fkey"
      columns: ["sale_id","org_id"]
isOneToOne: false
      referencedRelation: "sales"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "sale_items_service_id_org_id_fkey"
      columns: ["service_id","org_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "sale_items_staff_id_org_id_fkey"
      columns: ["staff_id","org_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"sales": {
                  Row: {
                    "branch_id": string,"cash_session_id": string,"client_request_id": string,"created_at": string,"created_by": string | null,"id": string,"org_id": string,"status": Database["public"]['Enums']["sale_status"],"total_gs": number,"visit_id": string | null,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"cash_session_id": string,"client_request_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"org_id": string,"status"?: Database["public"]['Enums']["sale_status"],"total_gs": number,"visit_id"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "branch_id"?: string,"cash_session_id"?: string,"client_request_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"org_id"?: string,"status"?: Database["public"]['Enums']["sale_status"],"total_gs"?: number,"visit_id"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_branch_id_org_id_fkey"
      columns: ["branch_id","org_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "sales_cash_session_id_org_id_fkey"
      columns: ["cash_session_id","org_id"]
isOneToOne: false
      referencedRelation: "cash_sessions"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "sales_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sales_visit_id_org_id_fkey"
      columns: ["visit_id","org_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"services": {
                  Row: {
                    "active": boolean,"commission_pct": number | null,"created_at": string,"duration_min": number,"id": string,"name": string,"org_id": string,"price_gs": number,"sort": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"commission_pct"?: number | null,"created_at"?: string,"duration_min"?: number,"id"?: string,"name": string,"org_id": string,"price_gs": number,"sort"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"commission_pct"?: number | null,"created_at"?: string,"duration_min"?: number,"id"?: string,"name"?: string,"org_id"?: string,"price_gs"?: number,"sort"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "services_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "active": boolean,"branch_id": string,"chair_label": string | null,"created_at": string,"default_commission_pct": number,"display_name": string,"id": string,"org_id": string,"photo_url": string | null,"status": Database["public"]['Enums']["staff_status"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"branch_id": string,"chair_label"?: string | null,"created_at"?: string,"default_commission_pct"?: number,"display_name": string,"id"?: string,"org_id": string,"photo_url"?: string | null,"status"?: Database["public"]['Enums']["staff_status"],"user_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"branch_id"?: string,"chair_label"?: string | null,"created_at"?: string,"default_commission_pct"?: number,"display_name"?: string,"id"?: string,"org_id"?: string,"photo_url"?: string | null,"status"?: Database["public"]['Enums']["staff_status"],"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_branch_same_org"
      columns: ["branch_id","org_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "staff_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_levels": {
                  Row: {
                    "branch_id": string,"org_id": string,"product_id": string,"qty": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"org_id": string,"product_id": string,"qty"?: number,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"org_id"?: string,"product_id"?: string,"qty"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_levels_branch_id_org_id_fkey"
      columns: ["branch_id","org_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "stock_levels_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_levels_product_id_org_id_fkey"
      columns: ["product_id","org_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "branch_id": string,"created_at": string,"created_by": string | null,"id": number,"note": string | null,"org_id": string,"product_id": string,"qty_delta": number,"reason": Database["public"]['Enums']["stock_reason"],"ref_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: never,"note"?: string | null,"org_id": string,"product_id": string,"qty_delta": number,"reason": Database["public"]['Enums']["stock_reason"],"ref_id"?: string | null
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: never,"note"?: string | null,"org_id"?: string,"product_id"?: string,"qty_delta"?: number,"reason"?: Database["public"]['Enums']["stock_reason"],"ref_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_branch_id_org_id_fkey"
      columns: ["branch_id","org_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "stock_movements_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stock_movements_product_id_org_id_fkey"
      columns: ["product_id","org_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "created_at": string,"current_period_end": string | null,"expired_at": string | null,"org_id": string,"plan_code": string | null,"requested_at": string | null,"requested_plan_code": string | null,"status": Database["public"]['Enums']["subscription_status"],"suspended_at": string | null,"trial_ending_notified_at": string | null,"trial_ends_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"current_period_end"?: string | null,"expired_at"?: string | null,"org_id": string,"plan_code"?: string | null,"requested_at"?: string | null,"requested_plan_code"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"suspended_at"?: string | null,"trial_ending_notified_at"?: string | null,"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"current_period_end"?: string | null,"expired_at"?: string | null,"org_id"?: string,"plan_code"?: string | null,"requested_at"?: string | null,"requested_plan_code"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"suspended_at"?: string | null,"trial_ending_notified_at"?: string | null,"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_org_id_fkey"
      columns: ["org_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_plan_code_fkey"
      columns: ["plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "subscriptions_requested_plan_code_fkey"
      columns: ["requested_plan_code"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["code"]
    }
                  ]
                },"visit_items": {
                  Row: {
                    "created_at": string,"id": string,"org_id": string,"product_id": string | null,"qty": number,"service_id": string | null,"staff_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"org_id": string,"product_id"?: string | null,"qty"?: number,"service_id"?: string | null,"staff_id": string,"visit_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"org_id"?: string,"product_id"?: string | null,"qty"?: number,"service_id"?: string | null,"staff_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_items_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_items_product_id_org_id_fkey"
      columns: ["product_id","org_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "visit_items_service_id_org_id_fkey"
      columns: ["service_id","org_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "visit_items_staff_id_org_id_fkey"
      columns: ["staff_id","org_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "visit_items_visit_id_org_id_fkey"
      columns: ["visit_id","org_id"]
isOneToOne: false
      referencedRelation: "visits"
      referencedColumns: ["id","org_id"]
    }
                  ]
                },"visits": {
                  Row: {
                    "branch_id": string,"called_at": string | null,"cancelled_at": string | null,"created_at": string,"created_by": string | null,"customer_id": string | null,"customer_name": string,"customer_phone": string | null,"estimated_service_id": string | null,"finished_at": string | null,"id": string,"org_id": string,"public_token": string,"requested_staff_id": string | null,"served_by_staff_id": string | null,"service_date": string,"source": Database["public"]['Enums']["visit_source"],"started_at": string | null,"status": Database["public"]['Enums']["visit_status"],"ticket_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"called_at"?: string | null,"cancelled_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"customer_name": string,"customer_phone"?: string | null,"estimated_service_id"?: string | null,"finished_at"?: string | null,"id"?: string,"org_id": string,"public_token"?: string,"requested_staff_id"?: string | null,"served_by_staff_id"?: string | null,"service_date": string,"source"?: Database["public"]['Enums']["visit_source"],"started_at"?: string | null,"status"?: Database["public"]['Enums']["visit_status"],"ticket_no": number
                  }
                  Update: {
                    "branch_id"?: string,"called_at"?: string | null,"cancelled_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"customer_name"?: string,"customer_phone"?: string | null,"estimated_service_id"?: string | null,"finished_at"?: string | null,"id"?: string,"org_id"?: string,"public_token"?: string,"requested_staff_id"?: string | null,"served_by_staff_id"?: string | null,"service_date"?: string,"source"?: Database["public"]['Enums']["visit_source"],"started_at"?: string | null,"status"?: Database["public"]['Enums']["visit_status"],"ticket_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "visits_branch_id_org_id_fkey"
      columns: ["branch_id","org_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "visits_customer_fk"
      columns: ["customer_id","org_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "visits_estimated_service_id_org_id_fkey"
      columns: ["estimated_service_id","org_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "visits_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visits_requested_staff_id_org_id_fkey"
      columns: ["requested_staff_id","org_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","org_id"]
    },{
      foreignKeyName: "visits_served_by_staff_id_org_id_fkey"
      columns: ["served_by_staff_id","org_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id","org_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "_token": string }; Returns: Json
                           },
"add_cash_movement":
{ Args: { "_amount_gs": number,"_kind": Database["public"]['Enums']["cash_movement_kind"],"_note": string,"_session": string }; Returns: Json
                           },
"adjust_stock":
{ Args: { "_branch": string,"_kind": string,"_note"?: string,"_product": string,"_qty": number }; Returns: Json
                           },
"bo_activate_plan":
{ Args: { "_months"?: number,"_org": string,"_plan": string }; Returns: undefined
                           },
"bo_add_note":
{ Args: { "_body": string,"_org": string }; Returns: string
                           },
"bo_adjust_days":
{ Args: { "_days": number,"_expected_end"?: string,"_org": string,"_reason": string }; Returns: Json
                           },
"bo_change_plan":
{ Args: { "_expected_end"?: string,"_org": string,"_plan": string,"_reason": string }; Returns: Json
                           },
"bo_dismiss_request":
{ Args: { "_org": string }; Returns: undefined
                           },
"bo_extend_trial":
{ Args: { "_days": number,"_org": string }; Returns: undefined
                           },
"bo_hide_note":
{ Args: { "_note": string }; Returns: undefined
                           },
"bo_is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"bo_list_leads":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"bo_list_orgs":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"bo_mark_contacted":
{ Args: { "_clear"?: boolean,"_org": string }; Returns: undefined
                           },
"bo_metrics":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"bo_org_detail":
{ Args: { "_org": string }; Returns: Json
                           },
"bo_preview_period":
{ Args: { "_days"?: number,"_months"?: number,"_org": string,"_plan"?: string }; Returns: Json
                           },
"bo_reactivate":
{ Args: { "_org": string }; Returns: Json
                           },
"bo_register_payment":
{ Args: { "_amount_gs": number,"_expected_end"?: string,"_method"?: Database["public"]['Enums']["platform_payment_method"],"_months": number,"_note"?: string,"_org": string,"_plan": string,"_reference"?: string }; Returns: Json
                           },
"bo_request_recovery":
{ Args: { "_membership": string }; Returns: string
                           },
"bo_set_extra_branches":
{ Args: { "_extra": number,"_org": string }; Returns: undefined
                           },
"bo_set_limit":
{ Args: { "_key": string,"_org": string,"_value": number }; Returns: undefined
                           },
"bo_set_module":
{ Args: { "_enabled": boolean,"_module": string,"_org": string }; Returns: undefined
                           },
"bo_set_next_contact":
{ Args: { "_note": string,"_on": string,"_org": string }; Returns: undefined
                           },
"bo_suspend":
{ Args: { "_org": string,"_reason": string }; Returns: undefined
                           },
"bo_update_org":
{ Args: { "_contact_phone": string,"_name": string,"_org": string }; Returns: undefined
                           },
"bo_void_payment":
{ Args: { "_expect_restore": boolean,"_payment": string,"_reason": string }; Returns: Json
                           },
"branch_service_date":
{ Args: { "_branch": string }; Returns: string
                           },
"call_next":
{ Args: { "_staff": string,"_start"?: boolean }; Returns: Json
                           },
"can_access_branch":
{ Args: { "_branch": string }; Returns: boolean
                           },
"cancel_visit":
{ Args: { "_visit": string }; Returns: Json
                           },
"cancel_visit_by_token":
{ Args: { "_token": string }; Returns: Json
                           },
"cash_expected":
{ Args: { "_session": string }; Returns: number
                           },
"cash_summary":
{ Args: { "_session": string }; Returns: Json
                           },
"change_member_role":
{ Args: { "_branch_ids"?: (string)[],"_membership": string,"_role": Database["public"]['Enums']["member_role"] }; Returns: undefined
                           },
"close_cash":
{ Args: { "_counted_gs": number,"_note"?: string,"_session": string }; Returns: Json
                           },
"complete_sale":
{ Args: { "_branch": string,"_client_request_id": string,"_items": Json,"_payments": Json,"_visit"?: string }; Returns: Json
                           },
"create_invitation":
{ Args: { "_branch_ids"?: (string)[],"_email": string,"_org": string,"_role": Database["public"]['Enums']["member_role"],"_staff"?: string }; Returns: Json
                           },
"create_organization":
{ Args: { "_branch_name"?: string,"_contact_phone"?: string,"_name": string,"_slug": string }; Returns: Json
                           },
"create_visit":
{ Args: { "_branch": string,"_customer"?: string,"_customer_name": string,"_customer_phone"?: string,"_requested_staff"?: string,"_service"?: string }; Returns: Json
                           },
"export_sales":
{ Args: { "_branch": string,"_org": string,"_period": Database["public"]['Enums']["goal_period"],"_ref"?: string }; Returns: {
              "barberos": string,"efectivo": number,"estado": string,"fecha": string,"hora": string,"items": string,"qr": number,"sucursal": string,"tarjeta": number,"total": number,"transferencia": number,"turno": number
            }[]
                           },
"finish_and_charge":
{ Args: { "_client_request_id": string,"_items": Json,"_payments": Json,"_visit": string }; Returns: Json
                           },
"finish_visit":
{ Args: { "_items": Json,"_visit": string }; Returns: Json
                           },
"forget_customer":
{ Args: { "_customer": string,"_reason": string }; Returns: undefined
                           },
"get_app_context":
{ Args: { "_branch": string,"_org": string }; Returns: Json
                           },
"get_customer":
{ Args: { "_customer": string }; Returns: Json
                           },
"get_display_state":
{ Args: { "_display_token": string }; Returns: Json
                           },
"get_entitlements":
{ Args: { "_org": string }; Returns: Json
                           },
"get_invitation":
{ Args: { "_token": string }; Returns: Json
                           },
"get_nav_counts":
{ Args: { "_branch": string }; Returns: Json
                           },
"get_public_branch":
{ Args: { "_slug": string }; Returns: Json
                           },
"get_queue":
{ Args: { "_branch": string }; Returns: Json
                           },
"get_queue_day":
{ Args: { "_branch": string,"_date": string }; Returns: Json
                           },
"get_setup_progress":
{ Args: { "_org": string }; Returns: Json
                           },
"get_visit_contact":
{ Args: { "_visit": string }; Returns: Json
                           },
"get_visit_status":
{ Args: { "_token": string }; Returns: Json
                           },
"has_module":
{ Args: { "_code": string,"_org": string }; Returns: boolean
                           },
"has_role":
{ Args: { "_org": string,"_roles": (Database["public"]['Enums']["member_role"])[] }; Returns: boolean
                           },
"is_member":
{ Args: { "_org": string }; Returns: boolean
                           },
"leave_org":
{ Args: { "_org": string }; Returns: undefined
                           },
"link_member_staff":
{ Args: { "_membership": string,"_staff": string }; Returns: undefined
                           },
"list_cash_closings":
{ Args: { "_before"?: string,"_branch": string,"_limit"?: number }; Returns: Json
                           },
"list_customers":
{ Args: { "_org": string }; Returns: Json
                           },
"list_members":
{ Args: { "_org": string }; Returns: Json
                           },
"list_sales":
{ Args: { "_branch": string,"_date"?: string,"_session"?: string }; Returns: Json
                           },
"list_stock_movements":
{ Args: { "_branch": string,"_limit"?: number,"_product": string }; Returns: Json
                           },
"mark_no_show":
{ Args: { "_visit": string }; Returns: Json
                           },
"member_role":
{ Args: { "_org": string }; Returns: Database["public"]['Enums']["member_role"]
                           },
"my_day":
{ Args: { "_staff": string }; Returns: Json
                           },
"open_cash":
{ Args: { "_branch": string,"_label"?: string,"_opening_gs": number }; Returns: Json
                           },
"org_can_write":
{ Args: { "_org": string }; Returns: boolean
                           },
"org_limit":
{ Args: { "_key": string,"_org": string }; Returns: number
                           },
"period_bounds":
{ Args: { "_org": string,"_period": Database["public"]['Enums']["goal_period"],"_ref"?: string }; Returns: Json
                           },
"public_create_visit":
{ Args: { "_branch": string,"_customer_name": string,"_customer_phone": string,"_device_key": string,"_ip_key": string,"_requested_staff": string,"_slug": string }; Returns: Json
                           },
"receive_barber_cash":
{ Args: { "_amount_gs": number,"_session": string,"_staff": string }; Returns: Json
                           },
"regenerate_display_token":
{ Args: { "_branch": string }; Returns: string
                           },
"register_service":
{ Args: { "_branch": string,"_client_request_id": string,"_customer"?: string,"_customer_name"?: string,"_customer_phone"?: string,"_items": Json,"_payments": Json,"_staff": string }; Returns: Json
                           },
"register_stock_purchase":
{ Args: { "_amount_gs": number,"_items": Json,"_note": string,"_session": string }; Returns: Json
                           },
"remove_member":
{ Args: { "_membership": string }; Returns: undefined
                           },
"report_summary":
{ Args: { "_branch": string,"_org": string,"_period": Database["public"]['Enums']["goal_period"],"_ref"?: string }; Returns: Json
                           },
"request_plan":
{ Args: { "_org": string,"_plan": string }; Returns: undefined
                           },
"requeue_visit":
{ Args: { "_visit": string }; Returns: Json
                           },
"revoke_invitation":
{ Args: { "_invitation": string }; Returns: undefined
                           },
"save_customer":
{ Args: { "_customer"?: string,"_name"?: string,"_notes"?: string,"_org": string,"_phone"?: string }; Returns: string
                           },
"search_customers":
{ Args: { "_limit"?: number,"_org": string,"_q": string }; Returns: Json
                           },
"set_staff_status":
{ Args: { "_staff": string,"_status": Database["public"]['Enums']["staff_status"] }; Returns: undefined
                           },
"setup_starter_team":
{ Args: { "_barbers": (string)[],"_branch": string,"_services": Json }; Returns: Json
                           },
"slug_available":
{ Args: { "_slug": string }; Returns: boolean
                           },
"start_visit":
{ Args: { "_visit": string }; Returns: Json
                           },
"start_walk_in":
{ Args: { "_customer"?: string,"_customer_name"?: string,"_customer_phone"?: string,"_service"?: string,"_staff": string }; Returns: Json
                           },
"storage_org":
{ Args: { "_name": string }; Returns: string
                           },
"subscription_ends_at":
{ Args: { "_org": string }; Returns: string
                           },
"subscription_phase":
{ Args: { "_org": string }; Returns: string
                           },
"subscription_status":
{ Args: { "_org": string }; Returns: Database["public"]['Enums']["subscription_status"]
                           },
"undo_cancel_visit":
{ Args: { "_visit": string }; Returns: Json
                           },
"update_visit":
{ Args: { "_customer_name": string,"_customer_phone": string,"_requested_staff": string,"_service": string,"_visit": string }; Returns: Json
                           },
"void_cash_movement":
{ Args: { "_movement": string,"_reason": string }; Returns: Json
                           },
"void_sale":
{ Args: { "_reason": string,"_sale": string }; Returns: Json
                           }
          }
          Enums: {
            "cash_movement_kind": "expense"|"withdrawal"|"deposit","cash_session_status": "open"|"closed","commission_mode": "none"|"percentage","customer_source": "counter"|"qr"|"manual","goal_metric": "revenue"|"services","goal_period": "day"|"week"|"month","member_role": "owner"|"manager"|"reception"|"barber","module_source": "plan"|"addon"|"manual"|"trial","payment_method": "cash"|"transfer"|"qr"|"card","platform_payment_method": "transfer"|"cash"|"card"|"other","sale_item_type": "service"|"product","sale_status": "completed"|"voided","staff_status": "available"|"busy"|"break"|"off","stock_reason": "purchase"|"adjust"|"sale"|"void","subscription_status": "trialing"|"expired"|"active"|"canceled","visit_source": "counter"|"qr"|"appointment"|"walk_in","visit_status": "waiting"|"called"|"in_service"|"pending_payment"|"done"|"cancelled"|"no_show"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "cash_movement_kind": ["expense", "withdrawal", "deposit"],"cash_session_status": ["open", "closed"],"commission_mode": ["none", "percentage"],"customer_source": ["counter", "qr", "manual"],"goal_metric": ["revenue", "services"],"goal_period": ["day", "week", "month"],"member_role": ["owner", "manager", "reception", "barber"],"module_source": ["plan", "addon", "manual", "trial"],"payment_method": ["cash", "transfer", "qr", "card"],"platform_payment_method": ["transfer", "cash", "card", "other"],"sale_item_type": ["service", "product"],"sale_status": ["completed", "voided"],"staff_status": ["available", "busy", "break", "off"],"stock_reason": ["purchase", "adjust", "sale", "void"],"subscription_status": ["trialing", "expired", "active", "canceled"],"visit_source": ["counter", "qr", "appointment", "walk_in"],"visit_status": ["waiting", "called", "in_service", "pending_payment", "done", "cancelled", "no_show"]
          }
        }
} as const
