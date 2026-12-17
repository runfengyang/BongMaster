export const KIMI_LOADERS = [
  'idle',
  'working',
  'working-gyro',
  'reasoning',
  'reasoning-twins',
  'searching',
  'searching-lighthouse',
  'background',
  'background-spiral',
  'retrying',
  'retrying-surge',
  'compacting',
  'compacting-squeeze',
  'compacting-fuse',
  'waiting',
  'using',
  'using-tap',
  'using-scroll',
  'using-type',
  'using-zoom',
  'using-snap',
  'using-record',
  'css-01',
  'css-02',
  'css-03',
  'css-04'
]

const assigned = new Map()

export function kimiLoaderForSeed(seed) {
  const key = String(seed || 'kimi')
  if (!assigned.has(key)) {
    assigned.set(key, KIMI_LOADERS[Math.floor(Math.random() * KIMI_LOADERS.length)])
  }
  return assigned.get(key)
}

export const KIMI_TEXT_EFFECTS = ['wave', 'shimmer', 'flip', 'focus', 'marker', 'rewrite', 'twinkle', 'jelly']

const textAssigned = new Map()

export function kimiTextEffectForSeed(seed) {
  const key = String(seed || 'kimi')
  if (!textAssigned.has(key)) {
    textAssigned.set(key, KIMI_TEXT_EFFECTS[Math.floor(Math.random() * KIMI_TEXT_EFFECTS.length)])
  }
  return textAssigned.get(key)
}
