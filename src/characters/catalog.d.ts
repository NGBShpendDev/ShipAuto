type Wearable = 'top' | 'bottom' | 'shoes' | 'hat' | 'glasses' | 'neck' | 'pack' | 'wrist' | 'ears'
  | 'topColor' | 'bottomColor' | 'shoeColor' | 'hatColor' | 'lensColor' | 'neckColor' | 'packColor' | 'wristColor' | 'earColor'
type Feature = 'chin' | 'chinHeight' | 'eyeTilt' | 'browHeight' | 'browAngle' | 'noseTip' | 'nostrils' | 'lipCurve' | 'beardDensity'
  | 'frame' | 'origin' | 'age' | 'height' | 'shoulders' | 'waist' | 'hips' | 'build' | 'tattoo' | 'skin' | 'jaw' | 'cheeks'
  | 'eyeSize' | 'spacing' | 'iris' | 'brows' | 'nose' | 'bridge' | 'lips' | 'makeup' | 'detail'
  | 'cut' | 'hairColor' | 'beard' | 'beardColor'
export type Look = Record<Wearable, number> & ({model:'ape'} | ({model:'human'} & Record<Feature, number>))
export function initial(model?: Look['model']): Look
export function validLook(value: unknown): value is Look
