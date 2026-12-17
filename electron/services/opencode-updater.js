const fs = require('node:fs')
const fsp = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawnSync } = require('node:child_process')

const RUNTIME_NAME = '@opencode/cli'
const REGISTRIES = [
  process.env.OPENCODE_NPM_REGISTRY,
  'https://registry.npmmirror.com',
  'https://registry.npmjs.org'
].filter(Boolean)

function parseVersion(value) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(String(value || '').trim())
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

function compareVersions(a, b) {
  const left = parseVersion(a)
  const right = parseVersion(b)
  if (!left || !right) return 0
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] > right[index] ? 1 : -1
  }
  return 0
}

function platformPackage() {
  const arch = process.arch === 'x64' ? 'x64' : process.arch
  return `@opencode/cli-${process.platform}-${arch}`
}

function bundledDir() {
  const packaged = process.resourcesPath ? path.join(process.resourcesPath, 'opencode-runtime') : ''
  const dev = path.join(__dirname, '..', '..', 'vendor', 'opencode-runtime')
  if (packaged && fs.existsSync(path.join(packaged, 'opencode'))) return packaged
  return dev
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null }
}

class OpenCodeUpdater {
  constructor(options = {}) {
    this.root = options.root || path.join(os.homedir(), '.bongmaster', 'opencode-runtime')
    this.bundled = options.bundled || bundledDir()
    this.fetchImpl = options.fetch || globalThis.fetch
    this.latestCache = null
    this.latestAt = 0
  }

  statePath() {
    return path.join(this.root, 'state.json')
  }

  readState() {
    const state = readJson(this.statePath())
    return state && typeof state === 'object' ? state : {}
  }

  writeState(state) {
    fs.mkdirSync(this.root, { recursive: true })
    const target = this.statePath()
    const temp = `${target}.tmp`
    fs.writeFileSync(temp, JSON.stringify(state, null, 2))
    fs.renameSync(temp, target)
  }

  bundledVersion() {
    const meta = readJson(path.join(this.bundled, 'version.json'))
    return String(meta?.version || '')
  }

  bundledBinary() {
    return path.join(this.bundled, 'opencode')
  }

  installedBinary(version) {
    if (!version) return ''
    return path.join(this.root, 'versions', String(version), 'opencode')
  }

  activeVersion() {
    const state = this.readState()
    const active = String(state.activeVersion || '')
    if (active && fs.existsSync(this.installedBinary(active))) return active
    return this.bundledVersion()
  }

  binaryPath() {
    const version = this.activeVersion()
    const installed = this.installedBinary(version)
    if (version !== this.bundledVersion() && fs.existsSync(installed)) return installed
    return this.bundledBinary()
  }

  info() {
    const state = this.readState()
    const active = this.activeVersion()
    return {
      current: active,
      bundled: this.bundledVersion(),
      previous: String(state.previousVersion || ''),
      activePath: this.binaryPath(),
      installed: fs.existsSync(path.join(this.root, 'versions')) ? fs.readdirSync(path.join(this.root, 'versions')).filter(name => fs.existsSync(this.installedBinary(name))) : [],
      latest: this.latestCache?.version || '',
      updateAvailable: Boolean(this.latestCache?.version && compareVersions(this.latestCache.version, active) > 0),
      platform: `${process.platform}-${process.arch}`
    }
  }

  async fetchJson(url) {
    const response = await this.fetchImpl(url, { headers: { accept: 'application/json' } })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
  }

  async checkLatest(options = {}) {
    if (!options.force && this.latestCache && Date.now() - this.latestAt < 5 * 60 * 1000) return this.latestCache
    const pkg = platformPackage()
    let lastError = null
    for (const registry of REGISTRIES) {
      const base = registry.replace(/\/+$/, '')
      for (const name of [`${pkg}/latest`, `${RUNTIME_NAME}/latest`]) {
        try {
          const data = await this.fetchJson(`${base}/${name}`)
          const version = String(data?.version || '')
          if (!parseVersion(version)) continue
          const tarball = pkg === RUNTIME_NAME ? data?.dist?.tarball : String(data?.dist?.tarball || '')
          const integrity = pkg === RUNTIME_NAME ? '' : String(data?.dist?.integrity || '')
          if (pkg !== RUNTIME_NAME && !tarball) continue
          this.latestCache = { version, tarball, integrity, package: pkg, registry: base }
          this.latestAt = Date.now()
          return this.latestCache
        } catch (error) {
          lastError = error
        }
      }
    }
    throw new Error(`检查 OpenCode 更新失败：${lastError?.message || '无法连接更新源'}`)
  }

  verifyDigest(buffer, integrity) {
    if (!integrity) return true
    const [algorithm, expected] = String(integrity).split('-', 2)
    if (algorithm !== 'sha512' || !expected) return true
    const actual = crypto.createHash('sha512').update(buffer).digest('base64')
    return actual === expected
  }

  async download(url, target) {
    const response = await this.fetchImpl(url)
    if (!response.ok) throw new Error(`下载失败：HTTP ${response.status}`)
    const buffer = Buffer.from(await response.arrayBuffer())
    await fsp.writeFile(target, buffer)
    return buffer
  }

  async update(version) {
    const latest = version ? { version, tarball: '' } : await this.checkLatest({ force: true })
    const wanted = String(version || latest.version || '')
    if (!parseVersion(wanted)) throw new Error('无效的 OpenCode 版本号')
    if (compareVersions(wanted, this.activeVersion()) <= 0 && !version) return this.info()
    let meta = latest
    if (!meta.tarball) {
      const registry = REGISTRIES[0].replace(/\/+$/, '')
      const data = await this.fetchJson(`${registry}/${platformPackage()}/${wanted}`)
      meta = { version: wanted, tarball: data?.dist?.tarball || '', integrity: data?.dist?.integrity || '' }
    }
    if (!meta.tarball) throw new Error('更新源没有提供可下载的运行时包')
    const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'bong-opencode-update-'))
    try {
      const archive = path.join(tempDir, 'runtime.tgz')
      const buffer = await this.download(meta.tarball, archive)
      if (!this.verifyDigest(buffer, meta.integrity)) throw new Error('下载包校验失败')
      const tar = spawnSync('tar', ['-xzf', archive, '-C', tempDir], { encoding: 'utf8' })
      if (tar.status !== 0) throw new Error(`解压运行时失败：${String(tar.stderr || '').trim() || tar.status}`)
      const source = path.join(tempDir, 'package', 'bin', 'opencode')
      if (!fs.existsSync(source)) throw new Error('运行包内没有 opencode 二进制')
      const targetDir = path.join(this.root, 'versions', wanted)
      await fsp.mkdir(targetDir, { recursive: true })
      const target = path.join(targetDir, 'opencode')
      await fsp.copyFile(source, target)
      await fsp.chmod(target, 0o755)
      const check = spawnSync(target, ['--version'], { encoding: 'utf8', timeout: 15000 })
      if (check.status !== 0 || !String(check.stdout || '').includes(wanted)) {
        await fsp.rm(targetDir, { recursive: true, force: true })
        throw new Error('新版本运行时冒烟检查失败')
      }
      const state = this.readState()
      const previous = this.activeVersion()
      this.writeState({
        ...state,
        activeVersion: wanted,
        previousVersion: previous !== wanted ? previous : String(state.previousVersion || '')
      })
      this.latestCache = { ...meta, version: wanted }
      return this.info()
    } finally {
      await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {})
    }
  }

  rollback() {
    const state = this.readState()
    const active = this.activeVersion()
    const previous = String(state.previousVersion || '')
    const fallback = previous && previous !== active && fs.existsSync(this.installedBinary(previous)) ? previous : this.bundledVersion()
    this.writeState({ ...state, activeVersion: fallback, previousVersion: active })
    return this.info()
  }
}

module.exports = { OpenCodeUpdater, compareVersions, platformPackage }
