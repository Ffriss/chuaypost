export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      ai_generations: {
        Row: {
          caption_th: string;
          created_at: string;
          description_th: string;
          detected_attributes: Json | null;
          hashtags: string[];
          id: string;
          include_hashtags: boolean;
          input_snapshot: Json;
          input_tokens: number | null;
          model: string;
          output_tokens: number | null;
          post_type: Database["public"]["Enums"]["post_type"];
          product_id: string;
          prompt_version: string;
        };
        Insert: {
          caption_th: string;
          created_at?: string;
          description_th: string;
          detected_attributes?: Json | null;
          hashtags?: string[];
          id?: string;
          include_hashtags?: boolean;
          input_snapshot: Json;
          input_tokens?: number | null;
          model: string;
          output_tokens?: number | null;
          post_type: Database["public"]["Enums"]["post_type"];
          product_id: string;
          prompt_version: string;
        };
        Update: {
          caption_th?: string;
          created_at?: string;
          description_th?: string;
          detected_attributes?: Json | null;
          hashtags?: string[];
          id?: string;
          include_hashtags?: boolean;
          input_snapshot?: Json;
          input_tokens?: number | null;
          model?: string;
          output_tokens?: number | null;
          post_type?: Database["public"]["Enums"]["post_type"];
          product_id?: string;
          prompt_version?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_generations_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      facebook_pages: {
        Row: {
          access_token_encrypted: string;
          created_at: string;
          fb_page_id: string;
          id: string;
          is_active: boolean;
          page_name: string;
          token_expires_at: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          access_token_encrypted: string;
          created_at?: string;
          fb_page_id: string;
          id?: string;
          is_active?: boolean;
          page_name: string;
          token_expires_at?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          access_token_encrypted?: string;
          created_at?: string;
          fb_page_id?: string;
          id?: string;
          is_active?: boolean;
          page_name?: string;
          token_expires_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      post_images: {
        Row: {
          post_id: string;
          product_image_id: string;
          sort_order: number;
        };
        Insert: {
          post_id: string;
          product_image_id: string;
          sort_order: number;
        };
        Update: {
          post_id?: string;
          product_image_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "post_images_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "post_images_product_image_id_fkey";
            columns: ["product_image_id"];
            isOneToOne: false;
            referencedRelation: "product_images";
            referencedColumns: ["id"];
          },
        ];
      };
      posts: {
        Row: {
          ai_generation_id: string | null;
          auction_ends_at: string | null;
          bid_increment: number | null;
          body: string;
          caption: string;
          created_at: string;
          facebook_page_id: string | null;
          fb_post_id: string | null;
          hashtags: string[];
          id: string;
          include_hashtags: boolean;
          last_error: string | null;
          post_type: Database["public"]["Enums"]["post_type"];
          product_id: string;
          published_at: string | null;
          sale_price: number | null;
          scheduled_at: string | null;
          starting_bid: number | null;
          status: Database["public"]["Enums"]["post_status"];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          ai_generation_id?: string | null;
          auction_ends_at?: string | null;
          bid_increment?: number | null;
          body?: string;
          caption: string;
          created_at?: string;
          facebook_page_id?: string | null;
          fb_post_id?: string | null;
          hashtags?: string[];
          id?: string;
          include_hashtags?: boolean;
          last_error?: string | null;
          post_type: Database["public"]["Enums"]["post_type"];
          product_id: string;
          published_at?: string | null;
          sale_price?: number | null;
          scheduled_at?: string | null;
          starting_bid?: number | null;
          status?: Database["public"]["Enums"]["post_status"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          ai_generation_id?: string | null;
          auction_ends_at?: string | null;
          bid_increment?: number | null;
          body?: string;
          caption?: string;
          created_at?: string;
          facebook_page_id?: string | null;
          fb_post_id?: string | null;
          hashtags?: string[];
          id?: string;
          include_hashtags?: boolean;
          last_error?: string | null;
          post_type?: Database["public"]["Enums"]["post_type"];
          product_id?: string;
          published_at?: string | null;
          sale_price?: number | null;
          scheduled_at?: string | null;
          starting_bid?: number | null;
          status?: Database["public"]["Enums"]["post_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "posts_ai_generation_id_fkey";
            columns: ["ai_generation_id"];
            isOneToOne: false;
            referencedRelation: "ai_generations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "posts_facebook_page_id_fkey";
            columns: ["facebook_page_id"];
            isOneToOne: false;
            referencedRelation: "facebook_pages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "posts_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      product_images: {
        Row: {
          created_at: string;
          edit_params: Json;
          height: number;
          id: string;
          is_main: boolean;
          mime_type: string;
          original_path: string;
          product_id: string;
          size_bytes: number;
          sort_order: number;
          storage_path: string;
          width: number;
        };
        Insert: {
          created_at?: string;
          edit_params?: Json;
          height: number;
          id?: string;
          is_main?: boolean;
          mime_type: string;
          original_path: string;
          product_id: string;
          size_bytes: number;
          sort_order?: number;
          storage_path: string;
          width: number;
        };
        Update: {
          created_at?: string;
          edit_params?: Json;
          height?: number;
          id?: string;
          is_main?: boolean;
          mime_type?: string;
          original_path?: string;
          product_id?: string;
          size_bytes?: number;
          sort_order?: number;
          storage_path?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          chest: number | null;
          created_at: string;
          id: string;
          length: number | null;
          name: string;
          notes: string | null;
          price: number | null;
          status: Database["public"]["Enums"]["product_status"];
          updated_at: string;
          user_id: string;
        };
        Insert: {
          chest?: number | null;
          created_at?: string;
          id?: string;
          length?: number | null;
          name: string;
          notes?: string | null;
          price?: number | null;
          status?: Database["public"]["Enums"]["product_status"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          chest?: number | null;
          created_at?: string;
          id?: string;
          length?: number | null;
          name?: string;
          notes?: string | null;
          price?: number | null;
          status?: Database["public"]["Enums"]["product_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          shop_name: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          shop_name?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          shop_name?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      publish_attempts: {
        Row: {
          action: string;
          created_at: string;
          error_code: string | null;
          error_message: string | null;
          fb_response: Json | null;
          id: string;
          post_id: string;
          success: boolean;
        };
        Insert: {
          action: string;
          created_at?: string;
          error_code?: string | null;
          error_message?: string | null;
          fb_response?: Json | null;
          id?: string;
          post_id: string;
          success: boolean;
        };
        Update: {
          action?: string;
          created_at?: string;
          error_code?: string | null;
          error_message?: string | null;
          fb_response?: Json | null;
          id?: string;
          post_id?: string;
          success?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "publish_attempts_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      owns_facebook_page: {
        Args: { p_page_id: string };
        Returns: boolean;
      };
      owns_post: {
        Args: { p_post_id: string };
        Returns: boolean;
      };
      owns_product: {
        Args: { p_product_id: string };
        Returns: boolean;
      };
      owns_product_image: {
        Args: { p_image_id: string };
        Returns: boolean;
      };
      set_post_images: {
        Args: { p_image_ids: string[]; p_post_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      post_status:
        | "draft"
        | "scheduled"
        | "publishing"
        | "published"
        | "failed";
      post_type: "sale" | "auction";
      product_status: "available" | "reserved" | "sold" | "archived";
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      post_status: ["draft", "scheduled", "publishing", "published", "failed"],
      post_type: ["sale", "auction"],
      product_status: ["available", "reserved", "sold", "archived"],
    },
  },
} as const;
