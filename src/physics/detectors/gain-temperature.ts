/**
 * Gain-temperature page summary: gain of an APD at fixed bias (Miller's law, or the law fixed by a measured slope of the
 * gain with bias; V_br(T) = V_br,ref + γ·ΔT in both) or of a PMT (M = M_ref·exp(β·ΔT)) over a temperature span. Volts,
 * kelvin-sized temperature steps, temperatures in °C. The APD physics is in `apd.ts` (Miller 1955; McIntyre 1966;
 * Crowell & Sze 1966); this module only dispatches and combines it.
 */

import { T0_CELSIUS } from "../constants";
import { driftExponent, gainAtTemperature, gainTemperatureCoefficient, slopeLawGainAtTemperature, slopeLawRate } from "./apd";

export type GainTemperatureDetector = "apd" | "pmt";
export type ApdGainCurve = "miller" | "slope";

export interface GainTemperatureInput {
  detector: GainTemperatureDetector;
  /** Gain at the reference temperature, > 1. */
  gainRef: number;
  /** Reference temperature, °C. */
  tempRef: number;
  /** APD breakdown voltage at the reference temperature, V. */
  breakdown: number;
  /** APD bias below breakdown at the reference temperature, V_br − V, V. */
  margin: number;
  /** APD breakdown-voltage coefficient γ, V/K. */
  vbrCoeff: number;
  /** PMT relative gain coefficient β, %/K. */
  pmtCoeff: number;
  /** APD gain law: Miller's (default), or the one fixed by the measured slope of the gain. */
  gainCurve?: ApdGainCurve;
  /** Measured slope of the APD gain with bias at the reference point, %/V; used by the "slope" law. */
  gainSlope?: number;
}

export interface GainTemperatureModel {
  /** Gain at temperature T (°C); Infinity once an APD's V_br(T) falls to its bias. */
  gainAt(T: number): number;
  /** Relative gain coefficient (1/M)·dM/dT at the reference temperature, %/K. */
  coeffPercent: number;
  /** Fitted Miller exponent (APD with Miller's law); NaN otherwise. */
  exponent: number;
  /** Fixed APD bias V_br,ref − margin, V; NaN for a PMT. */
  bias: number;
  /** Temperature (°C) at which V_br(T) falls to the bias (APD with γ > 0); NaN otherwise or below absolute zero. */
  breakdownTemp: number;
}

export function gainTemperatureModel(p: GainTemperatureInput): GainTemperatureModel {
  const apd = { gainRef: p.gainRef, breakdownRef: p.breakdown, marginRef: p.margin, breakdownCoeff: p.vbrCoeff };
  const isApd = p.detector === "apd";
  const bySlope = isApd && p.gainCurve === "slope";
  const gainSlope = (p.gainSlope ?? NaN) / 100;
  const apdGain = (dT: number) => (bySlope ? slopeLawGainAtTemperature({ ...apd, gainSlope }, dT) : gainAtTemperature(apd, dT));
  // In the slope law only V_br − V enters, so (1/M)·dM/dT = −slope·γ.
  const apdCoeff = () => (bySlope ? (Number.isNaN(slopeLawRate(gainSlope, p.margin)) ? NaN : -gainSlope * p.vbrCoeff) : gainTemperatureCoefficient(apd));
  // V_br(T) reaches the bias V_br,ref − margin at ΔT = −margin/γ.
  const breakdownTemp = isApd && p.vbrCoeff > 0 ? p.tempRef - p.margin / p.vbrCoeff : NaN;
  return {
    // PMT: constant relative coefficient β (1/K), M = M_ref·exp(β·ΔT).
    gainAt: (T) => (isApd ? apdGain(T - p.tempRef) : p.gainRef * Math.exp((p.pmtCoeff / 100) * (T - p.tempRef))),
    coeffPercent: isApd ? 100 * apdCoeff() : p.pmtCoeff,
    exponent: isApd && !bySlope ? driftExponent(apd) : NaN,
    bias: isApd ? p.breakdown - p.margin : NaN,
    breakdownTemp: breakdownTemp >= -T0_CELSIUS ? breakdownTemp : NaN,
  };
}

export interface GainTemperatureSummary extends GainTemperatureModel {
  gainAtMin: number;
  gainAtMax: number;
  /** gain(T_min)/gain(T_max). */
  ratio: number;
}

export function gainTemperatureSummary(p: GainTemperatureInput, tempMin: number, tempMax: number): GainTemperatureSummary {
  const model = gainTemperatureModel(p);
  const gainAtMin = model.gainAt(tempMin);
  const gainAtMax = model.gainAt(tempMax);
  return { ...model, gainAtMin, gainAtMax, ratio: gainAtMin / gainAtMax };
}
