import { z } from "zod";

// What we ask the model to return. Used twice:
//  1) as a JSON Schema for OpenAI Structured Outputs (the model must follow it)
//  2) as a Zod schema to verify the response again on our side

const attributes = {
  type: "object",
  additionalProperties: false,
  required: [
    "colors",
    "pattern",
    "graphic_description",
    "style",
    "visible_text",
    "visible_condition_notes",
    "uncertain",
  ],
  properties: {
    colors: { type: "array", items: { type: "string" } },
    pattern: { type: "string" },
    graphic_description: { type: "string" },
    style: { type: "string" },
    visible_text: { type: "array", items: { type: "string" } },
    visible_condition_notes: { type: "array", items: { type: "string" } },
    uncertain: { type: "array", items: { type: "string" } },
  },
} as const;

/** Hashtags are only part of the schema when the user turned them on. */
export function buildResponseJsonSchema(includeHashtags: boolean) {
  const properties: Record<string, unknown> = {
    detected_attributes: attributes,
    description_th: { type: "string" },
    caption_th: { type: "string" },
  };
  const required = ["detected_attributes", "description_th", "caption_th"];
  if (includeHashtags) {
    properties.hashtags = { type: "array", items: { type: "string" } };
    required.push("hashtags");
  }
  return {
    type: "object",
    additionalProperties: false,
    required,
    properties,
  };
}

export const aiResponseSchema = z.object({
  detected_attributes: z.object({
    colors: z.array(z.string()),
    pattern: z.string(),
    graphic_description: z.string(),
    style: z.string(),
    visible_text: z.array(z.string()),
    visible_condition_notes: z.array(z.string()),
    uncertain: z.array(z.string()),
  }),
  description_th: z.string().min(1),
  caption_th: z.string().min(1),
  hashtags: z.array(z.string()).optional(),
});

export type AiResponse = z.infer<typeof aiResponseSchema>;
export type DetectedAttributes = AiResponse["detected_attributes"];
