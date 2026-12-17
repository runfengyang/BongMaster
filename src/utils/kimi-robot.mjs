export const KIMI_ROBOT_AVATARS = ['classic', 'teal', 'coral', 'ink', 'gold']
export const KIMI_ROBOT_MOTIONS = ['glance', 'bob', 'scan', 'wink', 'tilt']

export function kimiRobotHash(value) {
  let hash = 2166136261
  for (const character of String(value || '')) {
    hash ^= character.codePointAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function kimiRobotAvatar(seed) {
  return KIMI_ROBOT_AVATARS[kimiRobotHash(seed) % KIMI_ROBOT_AVATARS.length]
}

export function pickKimiRobotMotion(random = Math.random) {
  const value = Math.max(0, Math.min(0.999999, Number(random()) || 0))
  return KIMI_ROBOT_MOTIONS[Math.floor(value * KIMI_ROBOT_MOTIONS.length)]
}
