/**
 * Microchannel plate page summary: stages, gain per stage and gain of one plate and of a stack, the one-channel space-charge
 * limit, the optimum L/d and the geometry. SI units (m, V, eV); lengths are metres, the open-area ratio a fraction. The
 * physics is in `electron-multiplier.ts` (Eberhardt 1979, Wiza 1979); this module only combines it.
 */

import {
  CHANNEL_YIELD_EXPONENT, channelGain, channelInputGain, channelStageGain, channelStages, hexagonalPitch, optimumChannelStages, saturatedChannelGain,
  stackedGain,
} from "./electron-multiplier";

/** Fewer stages than this, or a gain per stage below 1 or above `MCP_MAX_STAGE_GAIN`, is outside the gain model. */
export const MCP_MIN_STAGES = 2;
export const MCP_MAX_STAGE_GAIN = 4;

export interface MicrochannelPlateInput {
  plates: number;
  /** Channel diameter, m. */
  diameter: number;
  /** Channel length, m. */
  length: number;
  openAreaRatio: number;
  /** Voltage per plate, V. */
  voltage: number;
  /** Stage length β in channel diameters. */
  stageSpacing: number;
  /** First crossover potential V_c, V: the impact energy at which one electron frees one. */
  crossover: number;
  /** Energy of the electrons that arrive at a plate, eV. */
  inputEnergy: number;
  /** Photocathode QE. */
  qe: number;
}

export interface MicrochannelPlateSummary {
  ld: number;
  stages: number;
  stageGain: number;
  inputGain: number;
  /** Exponent of the gain curve, d ln G/d ln V = k(n − 1). */
  slope: number;
  /** Mean gain over all electrons that arrive, those on the web between channels included. */
  plateGain: number;
  stackGain: number;
  /** One-channel space-charge limit, gain. */
  limit: number;
  saturated: boolean;
  outOfRange: boolean;
  optimumLd: number;
  peakPlateGain: number;
  /** Hexagonal channel pitch, m. */
  pitch: number;
  detection: number;
}

export function microchannelPlateSummary(p: MicrochannelPlateInput): MicrochannelPlateSummary {
  const ld = p.length / p.diameter;
  const stages = channelStages(ld, p.stageSpacing);
  const stageGain = channelStageGain(p.voltage, stages, p.crossover);
  const inputGain = channelInputGain(p.inputEnergy, p.crossover, p.openAreaRatio);
  const plateGain = channelGain(p.voltage, stages, p.crossover, inputGain);
  const stackGain = stackedGain(plateGain, Math.round(p.plates));
  const limit = saturatedChannelGain(p.diameter);
  const bestStages = optimumChannelStages(p.voltage, p.crossover);
  return {
    ld, stages, stageGain, inputGain, slope: CHANNEL_YIELD_EXPONENT * (stages - 1), plateGain, stackGain, limit,
    saturated: !(stackGain <= limit), // an overflowing stack (NaN) is saturated too
    outOfRange: stages < MCP_MIN_STAGES || stageGain > MCP_MAX_STAGE_GAIN || stageGain < 1,
    optimumLd: p.stageSpacing * bestStages,
    peakPlateGain: channelGain(p.voltage, bestStages, p.crossover, inputGain),
    pitch: hexagonalPitch(p.diameter, p.openAreaRatio),
    detection: p.qe * p.openAreaRatio,
  };
}
