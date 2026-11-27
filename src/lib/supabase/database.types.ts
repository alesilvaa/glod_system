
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
                    "created_at": string,"currency": string,"id": string,"name": string,"slug": string,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency"?: string,"id"?: string,"name": string,"slug": string,"timezone"?: string
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"id"?: string,"name"?: string,"slug"?: string,"timezone"?: string
                  }
                  Relationships: [
                    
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
                    "created_at": string,"current_period_end": string | null,"org_id": string,"plan_code": string | null,"status": Database["public"]['Enums']["subscription_status"],"trial_ends_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"current_period_end"?: string | null,"org_id": string,"plan_code"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"current_period_end"?: string | null,"org_id"?: string,"plan_code"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"trial_ends_at"?: string | null,"updated_at"?: string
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
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "adjust_stock":
{ Args: { "_branch": string,"_kind": string,"_note"?: string,"_product": string,"_qty": number }; Returns: Json
                           },
"can_access_branch":
{ Args: { "_branch": string }; Returns: boolean
                           },
"create_organization":
{ Args: { "_branch_name"?: string,"_name": string,"_slug": string }; Returns: Json
                           },
"get_entitlements":
{ Args: { "_org": string }; Returns: Json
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
"member_role":
{ Args: { "_org": string }; Returns: Database["public"]['Enums']["member_role"]
                           },
"org_can_write":
{ Args: { "_org": string }; Returns: boolean
                           },
"org_limit":
{ Args: { "_key": string,"_org": string }; Returns: number
                           },
"storage_org":
{ Args: { "_name": string }; Returns: string
                           },
"subscription_status":
{ Args: { "_org": string }; Returns: Database["public"]['Enums']["subscription_status"]
                           }
          }
          Enums: {
            "commission_mode": "none"|"percentage","member_role": "owner"|"manager"|"reception"|"barber","module_source": "plan"|"addon"|"manual"|"trial","staff_status": "available"|"busy"|"break"|"off","stock_reason": "purchase"|"adjust"|"sale"|"void","subscription_status": "trialing"|"expired"|"active"|"canceled"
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
            "commission_mode": ["none", "percentage"],"member_role": ["owner", "manager", "reception", "barber"],"module_source": ["plan", "addon", "manual", "trial"],"staff_status": ["available", "busy", "break", "off"],"stock_reason": ["purchase", "adjust", "sale", "void"],"subscription_status": ["trialing", "expired", "active", "canceled"]
          }
        }
} as const
