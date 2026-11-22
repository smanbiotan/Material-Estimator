import { getDefault, type ConcreteClass, type Defaults } from "../defaults.ts";
import { requireNonNegative } from "./common.ts";

export type ConcreteMember = "slab" | "beam" | "column" | "footing";

export interface SlabOrFootingDims {
  lengthM: number;
  widthM: number;
  thicknessM: number;
  count?: number;
}
export interface BeamDims {
  lengthM: number;
  widthM: number;
  depthM: number;
  count?: number;
}
export interface ColumnDims {
  widthM: number;
  depthM: number;
  heightM: number;
  count?: number;
}

/**
 * Slab / footing volume.
 *   V (m³) = length × width × thickness × count
 */
export function slabVolumeM3(d: SlabOrFootingDims): number {
  const count = requireNonNegative("count", d.count ?? 1);
  return (
    requireNonNegative("length", d.lengthM) *
    requireNonNegative("width", d.widthM) *
    requireNonNegative("thickness", d.thicknessM) *
    count
  );
}

/** Footing volume uses the same box formula as a slab. V = L × W × T × count */
export const footingVolumeM3 = slabVolumeM3;

/**
 * Beam volume.
 *   V (m³) = length × width × depth × count
 */
export function beamVolumeM3(d: BeamDims): number {
  const count = requireNonNegative("count", d.count ?? 1);
  return (
    requireNonNegative("length", d.lengthM) *
    requireNonNegative("width", d.widthM) *
    requireNonNegative("depth", d.depthM) *
    count
  );
}

/**
 * Column volume.
 *   V (m³) = width × depth × height × count
 */
export function columnVolumeM3(d: ColumnDims): number {
  const count = requireNonNegative("count", d.count ?? 1);
  return (
    requireNonNegative("width", d.widthM) *
    requireNonNegative("depth", d.depthM) *
    requireNonNegative("height", d.heightM) *
    count
  );
}

export interface WallDims {
  lengthM: number;
  heightM: number;
  thicknessM: number;
  count?: number;
}

/**
 * Concrete wall (shear / retaining wall).
 *   V (m³) = length × height × thickness × count
 */
export function wallVolumeM3(d: WallDims): number {
  const count = requireNonNegative("count", d.count ?? 1);
  return (
    requireNonNegative("length", d.lengthM) *
    requireNonNegative("height", d.heightM) *
    requireNonNegative("thickness", d.thicknessM) *
    count
  );
}

export interface StairDims {
  widthM: number;
  steps: number; // number of risers
  riserM: number;
  treadM: number;
  waistM: number; // waist slab thickness
}

/**
 * Straight concrete stair flight.
 *   steps volume = steps × (tread × riser ÷ 2) × width          (triangular step blocks)
 *   waist length = steps × √(tread² + riser²)                   (inclined length)
 *   waist volume = waist length × waist thickness × width
 *   V (m³)       = steps volume + waist volume
 */
export function stairVolumeM3(d: StairDims): number {
  const width = requireNonNegative("width", d.widthM);
  const steps = requireNonNegative("steps", d.steps);
  const riser = requireNonNegative("riser", d.riserM);
  const tread = requireNonNegative("tread", d.treadM);
  const waist = requireNonNegative("waist thickness", d.waistM);
  const stepsVolume = steps * ((tread * riser) / 2) * width;
  const waistVolume = steps * Math.sqrt(tread * tread + riser * riser) * waist * width;
  return stepsVolume + waistVolume;
}

export interface ConcreteMaterials {
  cementBags: number;
  sandM3: number;
  gravelM3: number;
}

/**
 * Concrete materials from volume, using the class mix factors (per m³ of concrete, 40 kg bags):
 *   cement (bags) = V × cementFactor[class]
 *   sand (m³)     = V × sandFactor[class]
 *   gravel (m³)   = V × gravelFactor[class]
 * Source assumption: proposed defaults (AA 12 / A 9 / B 7.5 / C 6 bags; 0.5 m³ sand; 1.0 m³ gravel),
 * stored as editable FormulaDefault rows.
 */
export function concreteMaterials(volumeM3: number, cls: ConcreteClass, d: Defaults): ConcreteMaterials {
  requireNonNegative("volume", volumeM3);
  return {
    cementBags: volumeM3 * getDefault(d, `concrete.${cls}.cementBags`),
    sandM3: volumeM3 * getDefault(d, `concrete.${cls}.sandM3`),
    gravelM3: volumeM3 * getDefault(d, `concrete.${cls}.gravelM3`),
  };
}
