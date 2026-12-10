import { z } from "zod";
import { MAX_HOLD_UNITS, MAX_AI_INPUT_LENGTH } from "@/lib/config/constants";

const safeId = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_:-]+$/, "Invalid identifier format");

export const CreateHoldSchema = z
  .object({
    buyerNode: safeId.optional(),
    vendorNode: safeId,
    batchId: safeId,
    units: z.number().int().positive().max(MAX_HOLD_UNITS),
    reasonRef: z.string().trim().min(2).max(120),
    isSubstitute: z.boolean().optional().default(false),
    doctorConfirmed: z.boolean().optional().default(false),
  })
  .strict();

export const PatchHoldSchema = z
  .object({
    holdId: safeId,
    action: z.enum(["confirm", "release"]),
    actorNode: safeId.optional(),
  })
  .strict();

export const PatchTransferSchema = z
  .object({
    proposalId: safeId,
    action: z.enum(["approve", "reject"]),
    units: z.number().int().positive().max(500).optional(),
    actorNode: safeId.optional(),
  })
  .strict();

export const ExpiryDraftSchema = z
  .object({
    batchId: safeId,
    action: z.enum(["sell_first", "transfer", "discount", "return", "escalate"]).optional(),
    actorNode: safeId.optional(),
  })
  .strict();

export const ProcurementOrderSchema = z
  .object({
    nodeId: safeId,
    itemId: safeId,
    actorNode: safeId.optional(),
  })
  .strict();

export const WhatIfSimSchema = z
  .object({
    stock: z.number().finite().min(0).max(100_000),
    dailyMean: z.number().finite().min(0).max(10_000),
    residuals: z.array(z.number().finite().min(-10_000).max(10_000)).max(260),
    leadSamples: z.array(z.number().finite().min(0).max(180)).max(120),
    demandDeltaPct: z.number().finite().min(-80).max(300).default(0),
    leadDeltaDays: z.number().finite().min(-10).max(30).default(0),
  })
  .strict();

export const QueryRequestSchema = z
  .object({
    query: z.string().trim().min(3).max(MAX_AI_INPUT_LENGTH),
    viewerId: safeId.optional(),
  })
  .strict();

export const ScenarioRequestSchema = z
  .object({
    sentence: z.string().trim().max(MAX_AI_INPUT_LENGTH).optional(),
    demandMultiplier: z.number().finite().min(0.25).max(5).optional(),
    leadTimeDeltaDays: z.number().finite().min(-7).max(30).optional(),
    affectedAreas: z.array(z.string().trim().max(60)).max(20).optional(),
    horizonDays: z.number().int().finite().min(1).max(30).optional(),
  })
  .strict();

export const SessionSwitchSchema = z
  .object({
    viewerId: safeId,
    accessCode: z.string().max(128).optional(),
  })
  .strict();
