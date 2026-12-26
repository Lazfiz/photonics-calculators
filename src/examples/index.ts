// The worked examples by page (docs/worked-examples.md): the first ten, then the rollout in batches.
import nohd from "./laser-safety/nohd";
import laserOpticalDensity from "./laser-safety/optical-density";
import gaussianBeam from "./wave-optics/gaussian-beam";
import couplingEfficiency from "./fiber-optics/coupling-efficiency";
import linkBudget from "./fiber-optics/link-budget";
import singleAr from "./thin-film/single-ar";
import etalonFsr from "./spectroscopy/etalon-fsr";
import airyDisk from "./imaging/airy-disk";
import lambertBeerLaw from "./spectroscopy/lambert-beer-law";
import blackbody from "./spectroscopy/blackbody";
import mpe from "./laser-safety/mpe";
import classification from "./laser-safety/classification";
import multipleWavelength from "./laser-safety/multiple-wavelength";
import dmdDiffraction from "./spatial-light-modulators/dmd-diffraction";
import ccdVsCmos from "./detectors/ccd-vs-cmos";
import boxcarIntegrator from "./detectors/boxcar-integrator";
import fiberBraggGrating from "./fiber-optics/fiber-bragg-grating";
import vNumber from "./fiber-optics/v-number";
import damageThreshold from "./materials/damage-threshold";
import fovCalculator from "./imaging/fov-calculator";
import cavityModeSpacing from "./wave-optics/cavity-mode-spacing";
import geometricLoss from "./free-space-comms/geometric-loss";
import polarizerExtinction from "./polarization/polarizer-extinction";
import twoPhotonMicroscopy from "./imaging/two-photon-microscopy";
import dmdTiming from "./spatial-light-modulators/dmd-timing";
import lcosBeamSteering from "./spatial-light-modulators/lcos-beam-steering";
import modeFieldDiameter from "./fiber-optics/mode-field-diameter";
import beamDiameterConversion from "./laser-safety/beam-diameter-conversion";
import stokes from "./polarization/stokes";
import shotNoise from "./detectors/shot-noise";
import quantumEfficiency from "./detectors/quantum-efficiency";
import m2Factor from "./wave-optics/m2-factor";
import quarterWave from "./thin-film/quarter-wave";
import opticalParametricOscillator from "./wave-optics/optical-parametric-oscillator";
import dichroic from "./thin-film/dichroic";
import photonTransfer from "./detectors/photon-transfer";
import strehlRatio from "./imaging/strehl-ratio";
import connectorInsertionLoss from "./fiber-optics/connector-insertion-loss";
import opticalPower from "./imaging/optical-power";
import fiberLoopMirror from "./fiber-optics/fiber-loop-mirror";
import dmdHolography from "./spatial-light-modulators/dmd-holography";
import electroOptic from "./materials/electro-optic";
import acoustoOptic from "./materials/acousto-optic";
import nonlinearIndex from "./materials/nonlinear-index";
import chromaticDispersion from "./materials/chromatic-dispersion";
import birefringentCrystals from "./materials/birefringent-crystals";
import depthOfField from "./imaging/dof";
import naFNumber from "./imaging/na-fnumber";
import confocalPinHole from "./imaging/confocal-pin-hole";
import tirf from "./imaging/tirf";
import fsoLinkBudget from "./free-space-comms/link-budget";
import fogAttenuation from "./free-space-comms/fog-attenuation";
import pointingLoss from "./free-space-comms/pointing-loss";
import ftirResolution from "./spectroscopy/ftir-resolution";
import odRequirements from "./laser-safety/od-requirements";
import fiberChromaticDispersion from "./fiber-optics/chromatic-dispersion";
import braggReflector from "./thin-film/bragg-reflector";
import resolution from "./imaging/resolution";
import opticalCoherence from "./imaging/optical-coherence";
import ramanShift from "./spectroscopy/raman-shift";
import nep from "./detectors/nep";
import responsivity from "./detectors/responsivity";
import spadDeadTime from "./detectors/spad-dead-time";
import transparencyRange from "./materials/transparency-range";
import abcdMatrix from "./wave-optics/abcd-matrix";
import jonesCalculus from "./polarization/jones-calculus";
import poincareSphere from "./polarization/poincare-sphere";
import waveplateThickness from "./polarization/waveplate-thickness";
import scintillation from "./free-space-comms/scintillation";
import opticalGlassCatalog from "./materials/optical-glass-catalog";
import michelsonInterferometer from "./spectroscopy/michelson-interferometer";
import aelLimits from "./laser-safety/ael-limits";
import bendInsensitive from "./fiber-optics/bend-insensitive";
import amplitudeSplitting from "./thin-film/amplitude-splitting";
import reconstruction3d from "./imaging/3d-reconstruction";
import absorptionCrossSection from "./spectroscopy/absorption-cross-section";
import flickerNoise from "./detectors/flicker-noise";
import brillouinScattering from "./materials/brillouin-scattering";
import attosecondPulse from "./wave-optics/attosecond-pulse";
import birefringence from "./polarization/birefringence";
import fsoAdaptiveOptics from "./free-space-comms/adaptive-optics";
import atmosphericAttenuation from "./laser-safety/atmospheric-attenuation";
import birefringenceFiber from "./fiber-optics/birefringence-fiber";
import angleTuning from "./thin-film/angle-tuning";
import imagingAdaptiveOptics from "./imaging/adaptive-optics";
import absorptionDepth from "./spectroscopy/absorption-depth";
import afterpulsing from "./detectors/afterpulsing";
import crystalProperties from "./materials/crystal-properties";
import besselBeam from "./wave-optics/bessel-beam";
import birefringenceImaging from "./polarization/birefringence-imaging";
import apertureAveraging from "./free-space-comms/aperture-averaging";
import aversionResponse from "./laser-safety/aversion-response";
import connectorReturnLoss from "./fiber-optics/connector-return-loss";
import angleShift from "./thin-film/angle-shift";
import sensorCmos from "./imaging/sensor-cmos";
import apodizationComparison from "./spectroscopy/apodization-comparison";
import amplifierNoise from "./detectors/amplifier-noise";
import colorCenters from "./materials/color-centers";
import cavityDumped from "./wave-optics/cavity-dumped";
import circularDichroism from "./polarization/circular-dichroism";
import magnification from "./imaging/magnification";
import signalToNoise from "./imaging/signal-to-noise";
import mtf from "./imaging/mtf";
import psfCalculator from "./imaging/psf-calculator";
import imageDistance from "./imaging/image-distance";
import photodiodeTiaNoise from "./detectors/photodiode-tia-noise";
import darkCurrent from "./detectors/dark-current";
import lockinAmplifier from "./detectors/lockin-amplifier";
import pmt from "./detectors/pmt";
import thermalNoise from "./detectors/thermal-noise";
import attenuation from "./fiber-optics/attenuation";
import spliceLoss from "./fiber-optics/splice-loss";
import sbsThreshold from "./fiber-optics/sbs-threshold";
import macroBendingLoss from "./fiber-optics/macro-bending-loss";
import polarizationModeDispersion from "./fiber-optics/polarization-mode-dispersion";
import wavenumberConverter from "./spectroscopy/wavenumber-converter";
import dispersiveElement from "./spectroscopy/dispersive-element";
import cavityRingDown from "./spectroscopy/cavity-ring-down";
import filterOpticalDensity from "./spectroscopy/optical-density";
import fluorescenceLifetime from "./spectroscopy/fluorescence-lifetime";
import doubleLayerAr from "./thin-film/double-layer-ar";
import dielectricHighReflector from "./thin-film/dielectric-high-reflector";
import beamsplitter from "./thin-film/beamsplitter";
import narrowBandpass from "./thin-film/narrow-bandpass";
import coatingStress from "./thin-film/coating-stress";
import powerDensity from "./laser-safety/power-density";
import diffuseReflection from "./laser-safety/diffuse-reflection";
import pulsedMpe from "./laser-safety/pulsed-mpe";
import skinMpe from "./laser-safety/skin-mpe";
import ultrafastLaserSafety from "./laser-safety/ultrafast-laser-safety";
import ringCavity from "./wave-optics/ring-cavity";
import modeLockedLaser from "./wave-optics/mode-locked-laser";
import soliton from "./wave-optics/soliton";
import modeMatching from "./wave-optics/mode-matching";
import spatialFilter from "./wave-optics/spatial-filter";
import glansPrism from "./polarization/glans-prism";
import waveplateOrder from "./polarization/waveplate-order";
import polarizingBeamsplitter from "./polarization/polarizing-beamsplitter";
import wireGrid from "./polarization/wire-grid";
import degreePolarization from "./polarization/degree-polarization";
import fabryPerotFilter from "./thin-film/fabry-perot-filter";
import notchFilter from "./thin-film/notch-filter";
import edgeFilter from "./thin-film/edge-filter";
import enhancedAluminum from "./thin-film/enhanced-aluminum";
import dualBandAr from "./thin-film/dual-band-ar";
import atmosphericLoss from "./free-space-comms/atmospheric-loss";
import rainAttenuation from "./free-space-comms/rain-attenuation";
import ber from "./free-space-comms/ber";
import pointAhead from "./free-space-comms/point-ahead";
import lasercomLink from "./free-space-comms/lasercom-link";
import linearModeAvalanche from "./detectors/linear-mode-avalanche";
import photonCounting from "./detectors/photon-counting";
import resetNoise from "./detectors/reset-noise";
import capacitance from "./detectors/capacitance";
import emGain from "./detectors/em-gain";
import pixelFov from "./imaging/pixel-fov";
import lightSheet from "./imaging/light-sheet";
import telecentricity from "./imaging/telecentricity";
import confocalResolution from "./imaging/confocal-resolution";
import palmStorm from "./imaging/palm-storm";
import fiberDelayLine from "./fiber-optics/fiber-delay-line";
import fiberGyroscope from "./fiber-optics/fiber-gyroscope";
import polarizationMaintaining from "./fiber-optics/polarization-maintaining";
import otdrAnalysis from "./fiber-optics/otdr-analysis";
import srsThreshold from "./fiber-optics/srs-threshold";
import infraredSpectroscopy from "./spectroscopy/infrared-spectroscopy";
import spectralLineBroadening from "./spectroscopy/spectral-line-broadening";
import dualCombSpectroscopy from "./spectroscopy/dual-comb-spectroscopy";
import fluorescenceQuantumYield from "./spectroscopy/fluorescence-quantum-yield";
import spectralRange from "./spectroscopy/spectral-range";
import sumFrequency from "./wave-optics/sum-frequency";
import differenceFrequency from "./wave-optics/difference-frequency";
import slowLight from "./wave-optics/slow-light";
import qSwitchedLaser from "./wave-optics/q-switched-laser";
import opticalFrequencyComb from "./wave-optics/optical-frequency-comb";
import peakPower from "./laser-safety/peak-power";
import greenLaserPointer from "./laser-safety/green-laser-pointer";
import interlockDesign from "./laser-safety/interlock-design";
import enclosureClass from "./laser-safety/enclosure-class";
import extendedSource from "./laser-safety/extended-source";
import bandpassFilter from "./thin-film/bandpass-filter";
import dielectricStack from "./thin-film/dielectric-stack";
import stressMeasurement from "./thin-film/stress-measurement";
import partialReflector from "./thin-film/partial-reflector";
import thermalEvaporation from "./thin-film/thermal-evaporation";
import wellCapacity from "./detectors/well-capacity";
import detectivity from "./detectors/detectivity";
import ingaasParameters from "./detectors/ingaas-parameters";
import excessNoise from "./detectors/excess-noise";
import singlePhotonCountingModule from "./detectors/single-photon-counting-module";
import coherentRaman from "./imaging/coherent-raman";
import photoacoustic from "./imaging/photoacoustic";
import shackHartmann from "./imaging/shack-hartmann";
import spinningDisk from "./imaging/spinning-disk";
import stitching from "./imaging/stitching";
import speckleImaging from "./imaging/speckle-imaging";
import polarimetry from "./polarization/polarimetry";
import doubleRefraction from "./polarization/double-refraction";
import jonesChain from "./polarization/jones-chain";
import retarderTypes from "./polarization/retarder-types";
import microscopePolarizer from "./polarization/microscope-polarizer";
import twoPhotonAbsorption from "./materials/two-photon-absorption";
import magnetoOptic from "./materials/magneto-optic";
import thermalConductivityOptics from "./materials/thermal-conductivity-optics";
import rareEarthAbsorption from "./materials/rare-earth-absorption";
import photoelastic from "./materials/photoelastic";
import fiberAmplifier from "./fiber-optics/fiber-amplifier";
import fiberCharacterization from "./fiber-optics/fiber-characterization";
import polarizationController from "./fiber-optics/polarization-controller";
import fiberBundle from "./fiber-optics/fiber-bundle";
import pumpCombiner from "./fiber-optics/pump-combiner";
import backgroundNoise from "./free-space-comms/background-noise";
import opticalAntenna from "./free-space-comms/optical-antenna";
import quantumKeyDistribution from "./free-space-comms/quantum-key-distribution";
import beamWander from "./free-space-comms/beam-wander";
import timeResolved from "./spectroscopy/time-resolved";
import stokesShift from "./spectroscopy/stokes-shift";
import electronSpectroscopy from "./spectroscopy/electron-spectroscopy";
import microwaveSpectroscopy from "./spectroscopy/microwave-spectroscopy";
import concMirror from "./spectroscopy/conc-mirror";
import bandwidth from "./detectors/bandwidth";
import spad from "./detectors/spad";
import siliconPhotodiode from "./detectors/silicon-photodiode";
import electronMultiplying from "./detectors/electron-multiplying";
import avalancheGain from "./detectors/avalanche-gain";
import modulationTransfer from "./detectors/modulation-transfer";
import chirpedPulse from "./wave-optics/chirped-pulse";
import kerrLens from "./wave-optics/kerr-lens";
import opticalWaveguide from "./wave-optics/optical-waveguide";
import fourWaveMixing from "./wave-optics/four-wave-mixing";
import opticalParametricAmplifier from "./wave-optics/optical-parametric-amplifier";
import diodeLaserResonator from "./wave-optics/diode-laser-resonator";
import interferenceConditions from "./thin-film/interference-conditions";
import uvBlocking from "./thin-film/uv-blocking";
import wavelengthSeparation from "./thin-film/wavelength-separation";
import sputteringDeposition from "./thin-film/sputtering-deposition";
import solarProtection from "./thin-film/solar-protection";
import ellipsometryMeasurement from "./thin-film/ellipsometry-measurement";
import digitalHolography from "./imaging/digital-holography";
import dynamicRange from "./imaging/dynamic-range";
import superResolution from "./imaging/super-resolution";
import hyperspectralMicroscopy from "./imaging/hyperspectral-microscopy";
import illumination from "./imaging/illumination";
import frap from "./imaging/frap";
import beamExpander from "./laser-safety/beam-expander";
import diodeLaserSafety from "./laser-safety/diode-laser-safety";
import fiberLaserSafety from "./laser-safety/fiber-laser-safety";
import exposureDuration from "./laser-safety/exposure-duration";
import industrialLaserSafety from "./laser-safety/industrial-laser-safety";
import lidarSafety from "./laser-safety/lidar-safety";
import retarder from "./polarization/retarder";
import depolarization from "./polarization/depolarization";
import muellerMatrix from "./polarization/mueller-matrix";
import polymerPolarizer from "./polarization/polymer-polarizer";
import polarizationScrambling from "./polarization/polarization-scrambling";
import fiberBandwidth from "./fiber-optics/fiber-bandwidth";
import fiberCoupler from "./fiber-optics/fiber-coupler";
import fiberLaser from "./fiber-optics/fiber-laser";
import photonicCrystal from "./fiber-optics/photonic-crystal";
import wdmCoupler from "./fiber-optics/wdm-coupler";
import fourierTransform from "./spectroscopy/fourier-transform";
import opticalPathLength from "./spectroscopy/optical-path-length";
import jacquinot from "./spectroscopy/jacquinot";
import penetrationDepth from "./spectroscopy/penetration-depth";
import terahertzSpectroscopy from "./spectroscopy/terahertz-spectroscopy";
import structuredIllumination from "./imaging/structured-illumination";
import fcs from "./imaging/fcs";
import expansionMicroscopy from "./imaging/expansion-microscopy";
import computerGeneratedHolography from "./imaging/computer-generated-holography";
import lightField from "./imaging/light-field";
import nonlinearCrystals from "./materials/nonlinear-crystals";
import xRayOptics from "./materials/x-ray-optics";
import ramanScattering from "./materials/raman-scattering";
import heatCapacity from "./materials/heat-capacity";
import polymerOptics from "./materials/polymer-optics";
import microchannelPlate from "./detectors/microchannel-plate";
import streakCamera from "./detectors/streak-camera";
import cosmicRays from "./detectors/cosmic-rays";
import geigerModeAvalanche from "./detectors/geiger-mode-avalanche";
import gainBandwidth from "./detectors/gain-bandwidth";
import acquisitionTracking from "./free-space-comms/acquisition-tracking";
import bpskQpsk from "./free-space-comms/bpsk-qpsk";
import channelCapacity from "./free-space-comms/channel-capacity";
import diversityReception from "./free-space-comms/diversity-reception";
import fadeProbability from "./free-space-comms/fade-probability";
import snowAttenuation from "./free-space-comms/snow-attenuation";
import antiFog from "./thin-film/anti-fog";
import coldMirror from "./thin-film/cold-mirror";
import environmentalStability from "./thin-film/environmental-stability";
import gradientIndex from "./thin-film/gradient-index";
import wideBandpass from "./thin-film/wide-bandpass";
import hermiteGaussian from "./wave-optics/hermite-gaussian";
import solidStateLaserResonator from "./wave-optics/solid-state-laser-resonator";
import injectionLocking from "./wave-optics/injection-locking";
import supercontinuum from "./wave-optics/supercontinuum";
import thinDiskLaser from "./wave-optics/thin-disk-laser";
import giresTournois from "./wave-optics/gires-tournois";
import infraredHazard from "./laser-safety/infrared-hazard";
import eyeSafeWavelength from "./laser-safety/eye-safe-wavelength";
import thermalVsPhotochemical from "./laser-safety/thermal-vs-photochemical";
import thermalLensHazard from "./laser-safety/thermal-lens-hazard";
import dispersionMap from "./fiber-optics/dispersion-map";
import microBend from "./fiber-optics/micro-bend";
import modeCoupling from "./fiber-optics/mode-coupling";
import nonzeroDispersion from "./fiber-optics/nonzero-dispersion";
import rareEarthDoped from "./fiber-optics/rare-earth-doped";
import deconvolution from "./imaging/deconvolution";
import spectralUnmixing from "./imaging/spectral-unmixing";
import opticalSectioningThickness from "./imaging/optical-sectioning-thickness";
import registration from "./imaging/registration";
import type { WorkedExample } from "./types";
import antiblooming from "./detectors/antiblooming";
import backIllumination from "./detectors/back-illumination";
import channelPhotomultiplier from "./detectors/channel-photomultiplier";
import darkNoiseTemperature from "./detectors/dark-noise-temperature";
import gainTemperature from "./detectors/gain-temperature";
import intensifiedCcd from "./detectors/intensified-ccd";
import pixelCrosstalk from "./detectors/pixel-crosstalk";
import readoutNoise from "./detectors/readout-noise";
import saturation from "./detectors/saturation";
import siVsIngaas from "./detectors/si-vs-ingaas";
import sndr from "./detectors/sndr";
import spectralResponse from "./detectors/spectral-response";
import temporalNoise from "./detectors/temporal-noise";
import uniformity from "./detectors/uniformity";
import vacuumPhotodiode from "./detectors/vacuum-photodiode";
import sumFrequencyGen from "./spectroscopy/sum-frequency-gen";
import gratingEfficiency from "./spectroscopy/grating-efficiency";
import libsAnalysis from "./spectroscopy/libs-analysis";
import nearInfrared from "./spectroscopy/near-infrared";
import phaseCorrection from "./spectroscopy/phase-correction";
import pumpProbe from "./spectroscopy/pump-probe";
import spectralCalibration from "./spectroscopy/spectral-calibration";
import strayLight from "./spectroscopy/stray-light";
import surfaceEnhancedRaman from "./spectroscopy/surface-enhanced-raman";
import twoDimensional from "./spectroscopy/two-dimensional";
import conoscopic from "./polarization/conoscopic";
import dichroicPolarizer from "./polarization/dichroic-polarizer";
import muellerPolarimetry from "./polarization/mueller-polarimetry";
import irBlocking from "./thin-film/ir-blocking";
import hardCoating from "./thin-film/hard-coating";
import receiverFov from "./free-space-comms/receiver-fov";
import security from "./free-space-comms/security";
import wavelengthSelection from "./free-space-comms/wavelength-selection";
import diamondOptics from "./materials/diamond-optics";
import photorefractive from "./materials/photorefractive";
import radiationDamage from "./materials/radiation-damage";
import diffractionIntegral from "./wave-optics/diffraction-integral";
import dyeLaserResonator from "./wave-optics/dye-laser-resonator";
import filamentation from "./wave-optics/filamentation";
import freeElectronLaser from "./wave-optics/free-electron-laser";
import gasLaserResonator from "./wave-optics/gas-laser-resonator";
import slabLaser from "./wave-optics/slab-laser";
import cornealVsRetinal from "./laser-safety/corneal-vs-retinal";
import retinalHazard from "./laser-safety/retinal-hazard";
import retinalImageSize from "./laser-safety/retinal-image-size";
import ansiIecComparison from "./laser-safety/ansi-iec-comparison";
import medicalLaserSafety from "./laser-safety/medical-laser-safety";
import dShapedFiber from "./fiber-optics/d-shaped-fiber";
import fiberBraggGratingSensor from "./fiber-optics/fiber-bragg-grating-sensor";
import lowWaterPeak from "./fiber-optics/low-water-peak";
import specialtyFiber from "./fiber-optics/specialty-fiber";
import clearedTissue from "./imaging/cleared-tissue";
import computationalImaging from "./imaging/computational-imaging";
import denoisingAlgorithms from "./imaging/denoising-algorithms";
import fluorescenceSpectra from "./imaging/fluorescence-spectra";
import multiphotonDepth from "./imaging/multiphoton-depth";
import plenopticCamera from "./imaging/plenoptic-camera";
import simultaneousMulticolor from "./imaging/simultaneous-multicolor";
import sumFrequencyMicroscopy from "./imaging/sum-frequency-microscopy";
import thirdHarmonicMicroscopy from "./imaging/third-harmonic-microscopy";
import threePhotonMicroscopy from "./imaging/three-photon-microscopy";
import eyeSafetyFso from "./free-space-comms/eye-safety-fso";
import blueLightHazard from "./laser-safety/blue-light-hazard";
import researchLabSafety from "./laser-safety/research-lab-safety";
import dispersionComp from "./fiber-optics/dispersion-comp";
import dispersionShifted from "./fiber-optics/dispersion-shifted";
import multiCore from "./fiber-optics/multi-core";
import nonlinearEffects from "./fiber-optics/nonlinear-effects";
import sidePolished from "./fiber-optics/side-polished";
import contrastMethods from "./imaging/contrast-methods";
import secondHarmonicGeneration from "./imaging/second-harmonic-generation";
import stimulatedRamanMicroscopy from "./imaging/stimulated-raman-microscopy";
import thermalExpansion from "./materials/thermal-expansion";
import infraredGlass from "./materials/infrared-glass";
import semiconductorBandgap from "./materials/semiconductor-bandgap";
import birefringentPolarizer from "./polarization/birefringent-polarizer";
import brewsterPolarizer from "./polarization/brewster-polarizer";
import fresnelPolarization from "./polarization/fresnel-polarization";
import liquidCrystalPolarizer from "./polarization/liquid-crystal-polarizer";
import opticalActivity from "./polarization/optical-activity";
import orthoconoscopic from "./polarization/orthoconoscopic";
import polarizerTypes from "./polarization/polarizer-types";
import selfPhaseModulation from "./wave-optics/self-phase-modulation";
import uvExposure from "./laser-safety/uv-exposure";
import uvHazard from "./laser-safety/uv-hazard";
import scanningMpe from "./laser-safety/scanning-mpe";
import spectralDeconvolution from "./spectroscopy/spectral-deconvolution";
import spectralResolution from "./spectroscopy/spectral-resolution";
import adhesionTesting from "./thin-film/adhesion-testing";
import emissivityControl from "./thin-film/emissivity-control";
import heatMirror from "./thin-film/heat-mirror";
import ionAssistedDeposition from "./thin-film/ion-assisted-deposition";
import metalDielectric from "./thin-film/metal-dielectric";
import phaseShiftCoating from "./thin-film/phase-shift-coating";
import plasmaDeposition from "./thin-film/plasma-deposition";
import protectedSilver from "./thin-film/protected-silver";
import spectrophotometry from "./thin-film/spectrophotometry";
import wedgeFilm from "./thin-film/wedge-film";
import fiberOpticSensor from "./fiber-optics/fiber-optic-sensor";
import fiberTaper from "./fiber-optics/fiber-taper";
import coolingBenefit from "./detectors/cooling-benefit";
import photodiodeSpeed from "./detectors/photodiode-speed";
import afocal from "./imaging/afocal";
import pupilMatching from "./imaging/pupil-matching";

export const examples: readonly WorkedExample[] = [
  nohd, laserOpticalDensity, gaussianBeam, couplingEfficiency, linkBudget, singleAr, etalonFsr, airyDisk, lambertBeerLaw,
  blackbody,
  // Batch 1: the Search Console priority pages (docs/seo-2026-12.md), then a core page per remaining category.
  mpe, classification, multipleWavelength, dmdDiffraction, ccdVsCmos, boxcarIntegrator, fiberBraggGrating, vNumber,
  damageThreshold, fovCalculator, cavityModeSpacing, geometricLoss, polarizerExtinction,
  // Batch 3: the rest of the DMD & SLM section, then pages with impressions but few clicks (Google and Bing, docs/seo-2026-12.md).
  dmdTiming, lcosBeamSteering, twoPhotonMicroscopy, modeFieldDiameter, beamDiameterConversion, stokes, shotNoise,
  quantumEfficiency, m2Factor, quarterWave, opticalParametricOscillator, dichroic, photonTransfer, strehlRatio,
  connectorInsertionLoss,
  // Batch 4: the last retitled pages without one, then the Materials and Imaging category pages and free-space comms.
  opticalPower, fiberLoopMirror, dmdHolography, electroOptic, acoustoOptic, nonlinearIndex, chromaticDispersion,
  birefringentCrystals, depthOfField, naFNumber, confocalPinHole, tirf, fsoLinkBudget, fogAttenuation, pointingLoss,
  // Batch 5: the pages ranked above the default priority, then the calculators each category names on the home page.
  ftirResolution, odRequirements, fiberChromaticDispersion, braggReflector, resolution, opticalCoherence, ramanShift, nep,
  responsivity, spadDeadTime, transparencyRange, abcdMatrix, jonesCalculus, poincareSphere, waveplateThickness,
  scintillation, opticalGlassCatalog,
  // Batch 6: the Michelson interferometer (named on the home page), then each category's next page in index order.
  michelsonInterferometer, aelLimits, bendInsensitive, amplitudeSplitting, reconstruction3d, absorptionCrossSection,
  flickerNoise, brillouinScattering, attosecondPulse, birefringence, fsoAdaptiveOptics, atmosphericAttenuation,
  birefringenceFiber, angleTuning, imagingAdaptiveOptics,
  // Batch 7: each category's next page in index order, continuing from batch 6. Afocal, birefringent polarizer and
  // Brewster polarizer always show a warning, so the category's next page is used instead.
  absorptionDepth, afterpulsing, crystalProperties, besselBeam, birefringenceImaging, apertureAveraging,
  aversionResponse, connectorReturnLoss, angleShift, sensorCmos, apodizationComparison, amplifierNoise, colorCenters,
  cavityDumped, circularDichroism,
  // Batch 8: the six categories with the least cover for their size, the pages needed first in each.
  magnification, signalToNoise, mtf, psfCalculator, imageDistance,
  photodiodeTiaNoise, darkCurrent, lockinAmplifier, pmt, thermalNoise,
  attenuation, spliceLoss, sbsThreshold, macroBendingLoss, polarizationModeDispersion,
  wavenumberConverter, dispersiveElement, cavityRingDown, filterOpticalDensity, fluorescenceLifetime,
  doubleLayerAr, dielectricHighReflector, beamsplitter, narrowBandpass, coatingStress,
  powerDensity, diffuseReflection, pulsedMpe, skinMpe, ultrafastLaserSafety,
  // Batch 9: five more in each of the six categories that then had the least cover for their size.
  ringCavity, modeLockedLaser, soliton, modeMatching, spatialFilter,
  glansPrism, waveplateOrder, polarizingBeamsplitter, wireGrid, degreePolarization,
  fabryPerotFilter, notchFilter, edgeFilter, enhancedAluminum, dualBandAr,
  atmosphericLoss, rainAttenuation, ber, pointAhead, lasercomLink,
  linearModeAvalanche, photonCounting, resetNoise, capacitance, emGain,
  pixelFov, lightSheet, telecentricity, confocalResolution, palmStorm,
  // Batch 10: five more in each of the six categories that then had the least cover for their size.
  fiberDelayLine, fiberGyroscope, polarizationMaintaining, otdrAnalysis, srsThreshold,
  infraredSpectroscopy, spectralLineBroadening, dualCombSpectroscopy, fluorescenceQuantumYield, spectralRange,
  sumFrequency, differenceFrequency, slowLight, qSwitchedLaser, opticalFrequencyComb,
  peakPower, greenLaserPointer, interlockDesign, enclosureClass, extendedSource,
  bandpassFilter, dielectricStack, stressMeasurement, partialReflector, thermalEvaporation,
  wellCapacity, detectivity, ingaasParameters, excessNoise, singlePhotonCountingModule,
  // Batch 11: four to six more in each of the six categories that then had the least cover for their size.
  coherentRaman, photoacoustic, shackHartmann, spinningDisk, stitching, speckleImaging,
  polarimetry, doubleRefraction, jonesChain, retarderTypes, microscopePolarizer,
  twoPhotonAbsorption, magnetoOptic, thermalConductivityOptics, rareEarthAbsorption, photoelastic,
  fiberAmplifier, fiberCharacterization, polarizationController, fiberBundle, pumpCombiner,
  backgroundNoise, opticalAntenna, quantumKeyDistribution, beamWander,
  timeResolved, stokesShift, electronSpectroscopy, microwaveSpectroscopy, concMirror,
  // Batch 12: six more in each of the five categories that then had the least cover for their size.
  bandwidth, spad, siliconPhotodiode, electronMultiplying, avalancheGain, modulationTransfer,
  chirpedPulse, kerrLens, opticalWaveguide, fourWaveMixing, opticalParametricAmplifier, diodeLaserResonator,
  interferenceConditions, uvBlocking, wavelengthSeparation, sputteringDeposition, solarProtection, ellipsometryMeasurement,
  digitalHolography, dynamicRange, superResolution, hyperspectralMicroscopy, illumination, frap,
  beamExpander, diodeLaserSafety, fiberLaserSafety, exposureDuration, industrialLaserSafety, lidarSafety,
  // Batch 13: five more in each of the six categories that then had the least cover for their size.
  retarder, depolarization, muellerMatrix, polymerPolarizer, polarizationScrambling,
  fiberBandwidth, fiberCoupler, fiberLaser, photonicCrystal, wdmCoupler,
  fourierTransform, opticalPathLength, jacquinot, penetrationDepth, terahertzSpectroscopy,
  structuredIllumination, fcs, expansionMicroscopy, computerGeneratedHolography, lightField,
  nonlinearCrystals, xRayOptics, ramanScattering, heatCapacity, polymerOptics,
  microchannelPlate, streakCamera, cosmicRays, geigerModeAvalanche, gainBandwidth,
  // Batch 14: four to six more in each of the six categories that then had the least cover for their size.
  acquisitionTracking, bpskQpsk, channelCapacity, diversityReception, fadeProbability, snowAttenuation,
  antiFog, coldMirror, environmentalStability, gradientIndex, wideBandpass,
  hermiteGaussian, solidStateLaserResonator, injectionLocking, supercontinuum, thinDiskLaser, giresTournois,
  infraredHazard, eyeSafeWavelength, thermalVsPhotochemical, thermalLensHazard,
  dispersionMap, microBend, modeCoupling, nonzeroDispersion, rareEarthDoped,
  deconvolution, spectralUnmixing, opticalSectioningThickness, registration,
  // Batch 15: the pages of detectors, spectroscopy, polarization and coatings that can run without a warning.
  antiblooming, backIllumination, channelPhotomultiplier, darkNoiseTemperature, gainTemperature,
  intensifiedCcd, pixelCrosstalk, readoutNoise, saturation, siVsIngaas,
  sndr, spectralResponse, temporalNoise, uniformity, vacuumPhotodiode,
  sumFrequencyGen, gratingEfficiency, libsAnalysis, nearInfrared, phaseCorrection,
  pumpProbe, spectralCalibration, strayLight, surfaceEnhancedRaman, twoDimensional,
  conoscopic, dichroicPolarizer, muellerPolarimetry,
  irBlocking, hardCoating,
  // Batch 16: the remaining pages that give no warning at their own defaults.
  receiverFov, security, wavelengthSelection,
  diamondOptics, photorefractive, radiationDamage,
  diffractionIntegral, dyeLaserResonator, filamentation, freeElectronLaser, gasLaserResonator, slabLaser,
  cornealVsRetinal, retinalHazard, retinalImageSize, ansiIecComparison, medicalLaserSafety,
  dShapedFiber, fiberBraggGratingSensor, lowWaterPeak, specialtyFiber,
  clearedTissue, computationalImaging, denoisingAlgorithms, fluorescenceSpectra, multiphotonDepth, plenopticCamera,
  simultaneousMulticolor, sumFrequencyMicroscopy, thirdHarmonicMicroscopy, threePhotonMicroscopy,
  // Batch 17: pages that warn at their defaults but not for the case in the example.
  eyeSafetyFso,
  blueLightHazard, researchLabSafety,
  dispersionComp, dispersionShifted, multiCore, nonlinearEffects, sidePolished,
  contrastMethods, secondHarmonicGeneration, stimulatedRamanMicroscopy,
  thermalExpansion,
  // Batch 18: pages whose calculator always adds a fixed note (FIXED_NOTES in tests/worked-examples.test.ts).
  infraredGlass, semiconductorBandgap,
  birefringentPolarizer, brewsterPolarizer, fresnelPolarization, liquidCrystalPolarizer, opticalActivity, orthoconoscopic,
  polarizerTypes,
  selfPhaseModulation,
  uvExposure, uvHazard, scanningMpe,
  spectralDeconvolution, spectralResolution,
  adhesionTesting, emissivityControl, heatMirror, ionAssistedDeposition, metalDielectric, phaseShiftCoating,
  plasmaDeposition, protectedSilver, spectrophotometry, wedgeFilm,
  fiberOpticSensor, fiberTaper,
  coolingBenefit, photodiodeSpeed,
  afocal, pupilMatching,
];

const byHref = new Map(examples.map((e) => [e.href, e]));

export const findExample = (href: string): WorkedExample | undefined => byHref.get(href);
