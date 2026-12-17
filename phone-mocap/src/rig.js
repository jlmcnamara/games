// Pip's bone rig. Local +Y runs along each bone. Pip faces +Z (toward the camera).
// Character-left is +X. Positions are the joint offset in the parent bone's local space, in meters.

export const BONE_ORDER = [
  'Hips', 'Spine', 'Chest', 'Neck', 'Head',
  'UpperArmL', 'LowerArmL', 'HandL',
  'UpperArmR', 'LowerArmR', 'HandR',
  'UpperLegL', 'LowerLegL', 'FootL',
  'UpperLegR', 'LowerLegR', 'FootR'
];

export const BONES = {
  Hips: { parent: null, position: [0, 0, 0] },
  Spine: { parent: 'Hips', position: [0, 0.08, 0] },
  Chest: { parent: 'Spine', position: [0, 0.20, 0] },
  Neck: { parent: 'Chest', position: [0, 0.18, 0] },
  Head: { parent: 'Neck', position: [0, 0.07, 0] },

  UpperArmL: { parent: 'Chest', position: [0.20, 0.10, 0] },
  LowerArmL: { parent: 'UpperArmL', position: [0, 0.24, 0] },
  HandL: { parent: 'LowerArmL', position: [0, 0.22, 0] },

  UpperArmR: { parent: 'Chest', position: [-0.20, 0.10, 0] },
  LowerArmR: { parent: 'UpperArmR', position: [0, 0.24, 0] },
  HandR: { parent: 'LowerArmR', position: [0, 0.22, 0] },

  UpperLegL: { parent: 'Hips', position: [0.10, -0.02, 0] },
  LowerLegL: { parent: 'UpperLegL', position: [0, 0.36, 0] },
  FootL: { parent: 'LowerLegL', position: [0, 0.34, 0] },

  UpperLegR: { parent: 'Hips', position: [-0.10, -0.02, 0] },
  LowerLegR: { parent: 'UpperLegR', position: [0, 0.36, 0] },
  FootR: { parent: 'LowerLegR', position: [0, 0.34, 0] }
};

// Points on the shoe, in the foot bone's local space. Local +Y points at the toes.
// Local +Z points up, so the sole is the negative Z side.
export const SOLE_LOCAL = {
  FootL: [[0, 0.08, -0.055], [0, 0.15, -0.045]],
  FootR: [[0, 0.08, -0.055], [0, 0.15, -0.045]]
};

export const LIMB_VISUAL = {
  UpperArmL: { length: 0.24, radius: 0.048 },
  LowerArmL: { length: 0.22, radius: 0.042 },
  UpperArmR: { length: 0.24, radius: 0.048 },
  LowerArmR: { length: 0.22, radius: 0.042 },
  UpperLegL: { length: 0.36, radius: 0.062 },
  LowerLegL: { length: 0.34, radius: 0.052 },
  UpperLegR: { length: 0.36, radius: 0.062 },
  LowerLegR: { length: 0.34, radius: 0.052 }
};
