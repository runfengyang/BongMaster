const assert = require('node:assert/strict')
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const crypto = require('node:crypto')
const { spawnSync } = require('node:child_process')

function fakeBinary(dir, version) {
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, 'opencode')
  fs.writeFileSync(file, `#!/bin/sh\necho "opencode v${version}"\n`)
  fs.chmodSync(file, 0o755)
  return file
}

function buildPackage(tmp, version) {
  const pkgRoot = path.join(tmp, 'pkg', version)
  fakeBinary(path.join(pkgRoot, 'package', 'bin'), version)
  const archive = path.join(tmp, `runtime-${version}.tgz`)
  const packed = spawnSync('tar', ['-czf', archive, '-C', path.join(pkgRoot), 'package'], { encoding: 'utf8' })
  assert.equal(packed.status, 0, packed.stderr)
  return fs.readFileSync(archive)
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bong-opencode-updater-'))
  const bundled = path.join(tmp, 'bundled')
  fakeBinary(bundled, '2.5.1')
  fs.writeFileSync(path.join(bundled, 'version.json'), JSON.stringify({ version: '2.5.1', platform: process.platform, arch: process.arch }))

  const archives = {
    '2.6.0': buildPackage(tmp, '2.6.0'),
    '2.7.0': buildPackage(tmp, '2.7.0')
  }
  const checksums = Object.fromEntries(Object.entries(archives).map(([version, buffer]) => [version, `sha512-${crypto.createHash('sha512').update(buffer).digest('base64')}`]))
  const pkgName = `@opencode/cli-${process.platform}-${process.arch}`
  let latest = '2.6.0'
  let corrupt = false
  const server = http.createServer((req, res) => {
    if (req.url === `/${pkgName}/latest`) {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ version: latest, dist: { tarball: `http://127.0.0.1:${server.address().port}/runtime-${latest}.tgz`, integrity: checksums[latest] } }))
      return
    }
    if (req.url.startsWith(`/${pkgName}/`)) {
      const version = req.url.split('/').pop()
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ version, dist: { tarball: `http://127.0.0.1:${server.address().port}/runtime-${version}.tgz`, integrity: corrupt ? 'sha512-broken' : checksums[version] } }))
      return
    }
    const match = /^\/runtime-(.+)\.tgz$/.exec(req.url)
    if (match && archives[match[1]]) {
      res.writeHead(200, { 'content-type': 'application/gzip' })
      res.end(archives[match[1]])
      return
    }
    res.writeHead(404)
    res.end('not found')
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  process.env.OPENCODE_NPM_REGISTRY = `http://127.0.0.1:${server.address().port}`
  const { OpenCodeUpdater, compareVersions } = require('../electron/services/opencode-updater')

  try {
    assert.equal(compareVersions('2.6.0', '2.5.1'), 1)
    assert.equal(compareVersions('2.5.1', '2.5.1'), 0)
    assert.equal(compareVersions('2.5.0', '2.5.1'), -1)

    const updater = new OpenCodeUpdater({ root: path.join(tmp, 'runtime'), bundled })
    assert.equal(updater.info().current, '2.5.1')
    assert.equal(updater.binaryPath(), path.join(bundled, 'opencode'))

    const latestInfo = await updater.checkLatest({ force: true })
    assert.equal(latestInfo.version, '2.6.0')
    assert.equal(updater.info().updateAvailable, true)

    const updated = await updater.update()
    assert.equal(updated.current, '2.6.0')
    assert.equal(updated.previous, '2.5.1')
    assert.ok(fs.existsSync(updater.binaryPath()))
    assert.notEqual(updater.binaryPath(), path.join(bundled, 'opencode'))

    const rolled = updater.rollback()
    assert.equal(rolled.current, '2.5.1')
    assert.equal(updater.binaryPath(), path.join(bundled, 'opencode'))

    corrupt = true
    const before = updater.info().current
    await assert.rejects(() => updater.update('2.7.0'), /校验失败/)
    assert.equal(updater.info().current, before)
    assert.equal(fs.existsSync(updater.installedBinary('2.7.0')), false)

    console.log('opencode updater check passed')
  } finally {
    server.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
