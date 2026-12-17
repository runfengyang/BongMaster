const modules = import.meta.glob('../assets/provider-icons/*.svg', { eager: true, query: '?url', import: 'default' })

const icons = Object.fromEntries(Object.entries(modules).map(([file, url]) => [file.split('/').pop().replace(/\.svg$/, ''), url]))

const providerNames = {
  factory: 'droid',
  mimo: 'xiaomi',
  zaiteam: 'zai',
  thirdparty: 'thirdparty'
}

export function providerIcon(providerId) {
  const id = String(providerId || '').split(':')[0]
  return icons[providerNames[id] || id] || icons.thirdparty || ''
}

export function thirdPartyIcon(adapter) {
  const name = { sub2api: 'sub2api', 'newapi-account': 'newapi', 'newapi-token': 'newapi' }[String(adapter || '').toLowerCase()]
  return icons[name] || icons.thirdparty || ''
}
