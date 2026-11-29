import { z } from 'zod';

export const Confidence = z.enum(['VERIFIED', 'PROVISIONAL', 'UNVERIFIED']);
export type Confidence = z.infer<typeof Confidence>;

export const StationStatus = z.enum([
  'OPERATIONAL',
  'UNDER_CONSTRUCTION',
  'APPROVED',
  'PLANNED',
  'TEMPORARILY_CLOSED',
  'UNKNOWN',
]);
export type StationStatus = z.infer<typeof StationStatus>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const Source = z.object({
  source_url: z.string().url(),
  source_title: z.string().min(1),
  publisher: z.string().min(1),
  publication_date: isoDate,
  verified_on: isoDate,
  page: z.union([z.number(), z.string()]).optional(),
});
export type Source = z.infer<typeof Source>;

/** A sourced value. Non-null values must carry a source; null values must be UNVERIFIED. */
const sourcedField = <T extends z.ZodTypeAny>(value: T) =>
  z
    .object({
      value: value.nullable(),
      confidence: Confidence,
      source: Source.nullable(),
      note: z.string().optional(),
    })
    .superRefine((f: { value?: unknown; confidence: Confidence; source: Source | null }, ctx) => {
      if (f.value !== null && f.source === null) {
        ctx.addIssue({ code: 'custom', message: 'value present without source' });
      }
      if (f.value === null && f.confidence !== 'UNVERIFIED') {
        ctx.addIssue({ code: 'custom', message: 'null value must be UNVERIFIED' });
      }
      if (f.value !== null && f.confidence === 'UNVERIFIED') {
        ctx.addIssue({ code: 'custom', message: 'UNVERIFIED field must be null' });
      }
    });

export const LineId = z.enum(['orange', 'blue']);
export type LineId = z.infer<typeof LineId>;

export const Station = z.object({
  id: z.string().min(1),
  name_en: sourcedField(z.string()),
  name_hi: sourcedField(z.string()),
  lines: z
    .array(
      z.object({
        line: LineId,
        sequence: z.number().int().positive(),
        confidence: Confidence,
        source: Source,
      }),
    )
    .min(1),
  aliases: z.array(z.object({ name: z.string(), source: Source })),
  code: sourcedField(z.string()),
  structure: sourcedField(z.enum(['ELEVATED', 'UNDERGROUND'])),
  status_history: z
    .array(
      z.object({
        status: StationStatus,
        effective_date: isoDate,
        source: Source,
        confidence: Confidence,
        note: z.string().optional(),
      }),
    )
    .min(1),
  status: StationStatus,
  interchange: z
    .object({
      lines: z.array(LineId),
      planned: sourcedField(z.boolean()),
      transfer_operational: sourcedField(z.boolean()),
    })
    .nullable(),
});
export type Station = z.infer<typeof Station>;

export const Line = z.object({
  id: LineId,
  name_en: sourcedField(z.string()),
  name_hi: sourcedField(z.string()),
  termini: z.tuple([z.string(), z.string()]),
  length_km: sourcedField(z.number()),
  segments: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      distance_km: z.number().positive().nullable(),
      confidence: Confidence,
      source: Source.nullable(),
    }),
  ),
});
export type Line = z.infer<typeof Line>;

export const StationsFile = z.object({
  dataset_version: z.string(),
  verified_on: isoDate,
  stations: z.array(Station),
  lines: z.array(Line),
});

const hhmmss = z.string().regex(/^\d{1,2}:\d{2}:\d{2}$/);

export const TimetableFile = z.object({
  dataset_version: z.string(),
  verified_on: isoDate,
  status: z.enum(['PUBLISHED', 'NOT_PUBLISHED']),
  label: z.string(),
  confidence: Confidence,
  services: z.array(
    z.object({
      id: z.enum(['weekday', 'sunday_holiday']),
      days_en: z.string(),
      effective_from: isoDate.optional(),
      header_note: z.string().optional(),
      source: Source,
      directions: z.array(
        z.object({
          towards: z.string(),
          trips: z.array(
            z.object({
              train: z.string().nullable(),
              stops: z.array(z.object({ station: z.string(), code: z.string(), scheduled: hhmmss })).min(2),
            }),
          ),
        }),
      ),
    }),
  ),
});
export type TimetableFile = z.infer<typeof TimetableFile>;

export const FaresFile = z.object({
  dataset_version: z.string(),
  verified_on: isoDate,
  status: z.enum(['PUBLISHED', 'NOT_PUBLISHED']),
  confidence: Confidence,
  source: Source,
  applies_to: z.string(),
  currency: z.literal('INR'),
  matrix: z.array(z.object({ from: z.string(), to: z.string(), fare_inr: z.number().positive() })),
  known_issues: z.array(
    z.object({
      type: z.literal('ASYMMETRIC_FARE'),
      from: z.string(),
      to: z.string(),
      fare_ab: z.number(),
      fare_ba: z.number(),
      note: z.string(),
    }),
  ),
  discounts: z.object({
    source: Source,
    confidence: Confidence,
    return_journey_ticket_pct: z.number(),
    group_ticket_pct: z.number(),
    wallet_recharge_benefit: z.array(z.object({ min_inr: z.number(), max_inr: z.number(), benefit_pct: z.number() })),
    note: z.string(),
  }),
});
export type FaresFile = z.infer<typeof FaresFile>;

export const CoordinatesFile = z.object({
  type: z.literal('FeatureCollection'),
  metadata: z.object({ verified_on: isoDate, note: z.string() }),
  features: z.array(
    z
      .object({
        type: z.literal('Feature'),
        geometry: z.object({ type: z.literal('Point'), coordinates: z.tuple([z.number(), z.number()]) }).nullable(),
        properties: z.object({
          station_id: z.string(),
          confidence: Confidence,
          source: Source.nullable(),
          entrances: z.null(),
          attribution: z.string().optional(),
          note: z.string().optional(),
        }),
      })
      .refine((f) => (f.geometry === null) === (f.properties.confidence === 'UNVERIFIED'), {
        message: 'geometry must be null exactly when UNVERIFIED',
      })
      .refine((f) => f.geometry === null || f.properties.source !== null, { message: 'geometry without source' }),
  ),
});
export type CoordinatesFile = z.infer<typeof CoordinatesFile>;

export const NoticesFile = z.object({
  dataset_version: z.string(),
  verified_on: isoDate,
  status: z.enum(['PUBLISHED', 'NOT_PUBLISHED']),
  reason: z.string(),
  notices: z.array(
    z.object({
      id: z.string(),
      date: isoDate,
      title_en: z.string(),
      title_hi: z.string(),
      body_en: z.string(),
      body_hi: z.string(),
      source: Source,
      confidence: Confidence,
    }),
  ),
});
export type NoticesFile = z.infer<typeof NoticesFile>;
