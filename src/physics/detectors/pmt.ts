/**
 * Photomultiplier-tube page summary: gain and noise figure of a chain of equal dynodes, whose first stage may have its
 * own emission ratio (more voltage on it), the photocurrent and the analog SNR. SI units (A, Hz, 1/s). The physics is in `electron-multiplier.ts` (Hamamatsu 2017 §4.3.7); this module
 * only combines it.
 */

import { q } from "../constants";
import { analogSnr, dynodeExcessNoise, dynodeGain, uniformDynodes } from "./electron-multiplier";

export interface PmtInput {
  /** Number of dynodes; rounded to an integer. */
  numDynodes: number;
  /** Secondary emission ratio δ of every dynode, or of those after the first when `firstDelta` is given. */
  delta: number;
  /** Secondary emission ratio δ₁ of the first dynode; left out, it equals `delta`. */
  firstDelta?: number;
  quantumEff: number;
  /** Anode dark current, A. */
  darkCurrent: number;
  /** Photons/s. */
  photonRate: number;
  /** Bandwidth, Hz. */
  bandwidth: number;
}

export interface PmtSummary {
  gain: number;
  /** Excess noise factor F of the chain. */
  excessNoise: number;
  /** 1 + (1/δ₁)·δ/(δ − 1), the limit of F for infinitely many stages; δ/(δ − 1) when all are equal. */
  excessNoiseLimit: number;
  /** Photoelectrons/s at the cathode. */
  signalElectrons: number;
  /** Anode signal current, A. */
  signalCurrent: number;
  /** Anode dark current referred to the cathode, electrons/s. */
  darkElectrons: number;
  snr: number;
}

/** n dynodes of ratio δ, the first with its own ratio when it is given. */
export function pmtDynodes(delta: number, numDynodes: number, firstDelta: number = delta): number[] {
  return uniformDynodes(delta, Math.round(numDynodes)).map((d, i) => (i === 0 ? firstDelta : d));
}

export function pmtSummary(p: PmtInput): PmtSummary {
  const chain = pmtDynodes(p.delta, p.numDynodes, p.firstDelta);
  const gain = dynodeGain(chain);
  const excessNoise = dynodeExcessNoise(chain);
  const signalElectrons = p.photonRate * p.quantumEff;
  const signalCurrent = signalElectrons * q * gain;
  const darkElectrons = p.darkCurrent / (q * gain);
  return {
    gain, excessNoise, excessNoiseLimit: 1 + p.delta / (p.delta - 1) / (p.firstDelta ?? p.delta), signalElectrons, signalCurrent, darkElectrons,
    snr: analogSnr(signalElectrons, darkElectrons, p.bandwidth, excessNoise),
  };
}

/** SNR for another δ with the cathode dark emission held at `darkElectrons` and δ₁, if given, kept (only F changes). */
export function pmtSnrAtDelta(delta: number, numDynodes: number, signalElectrons: number, darkElectrons: number, bandwidth: number, firstDelta?: number): number {
  return analogSnr(signalElectrons, darkElectrons, bandwidth, dynodeExcessNoise(pmtDynodes(delta, numDynodes, firstDelta)));
}
