#!/usr/bin/env node
/**
 * Manifest in, publish-ready media out.
 *
 *   node build/render-manifest.mjs manifests/gw03.json
 *   node build/render-manifest.mjs manifests/gw03.json --out gw03 --dry-run
 *
 * Three things happen here that matter:
 *
 * 1. Cards are rendered by FEL_WEBSITE's own render-cards.mjs rather than a copy,
 *    so the card tool and this pipeline can never drift apart.
 * 2. A v2 card is drawn 1638 wide, the size Facebook keeps, and goes out at that size. A v1 card is a
 *    2x export and is downscaled to 1080 wide HERE: better our filter than the platform's.
 * 3. Output is JPEG. Instagram accepts no other image format and TikTok rejects PNG,
 *    so a PNG in the manifest is a post that cannot publish.
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateManifest } from './manifest-schema.mjs'
import { OUTPUT_WIDTH } from './cards-v2/render.mjs'
import { mediaName, planRenders, stampManifest } from './render-plan.mjs'

const WEBSITE = process.env.FEL_WEBSITE_DIR ?? resolve(process.cwd(), '../FEL_WEBSITE')
const RENDER_CARDS = join(WEBSITE, 'docs/marketing/build/render-cards.mjs')
const RENDER_V2 = fileURLToPath(new URL('./cards-v2/render.mjs', import.meta.url))

/** The v1 cards that are left are TikTok stories, 1080 wide by TikTok's own rule. */
const V1_WIDTH = 1080
/** A v2 card is drawn at the size Facebook keeps, so it is only encoded here, never resized. */
const widthOf = (job) => (job.engine === 'v2' ? OUTPUT_WIDTH : V1_WIDTH)
const MAX_IMAGE_BYTES = 8 * 1024 * 1024

function parseArgs(argv) {
  const args = { manifest: null, out: null, dryRun: false }
  for (let i = 0; i < argv.length; i += 1) {
    const [flag, inline] = argv[i].split('=')
    const value = () => inline ?? argv[++i]
    if (flag === '--dry-run') args.dryRun = true
    else if (flag === '--out') args.out = value()
    else if (!args.manifest) args.manifest = argv[i]
    else throw new Error(`Unexpected argument "${argv[i]}".`)
  }
  if (!args.manifest) throw new Error('usage: render-manifest.mjs <manifest.json> [--out dir] [--dry-run]')
  return args
}

const run = (cmd, cmdArgs) => execFileSync(cmd, cmdArgs, { stdio: ['ignore', 'pipe', 'pipe'] }).toString()

function encodeJpeg(pngPath, jpgPath, width) {
  run('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-i', pngPath,
    '-vf', `scale=${width}:-2:flags=lanczos`,
    // Facebook compresses it once more, so it gets every bit of colour we have: at 4:2:0 red bled into white.
    '-pix_fmt', 'yuvj444p',
    '-qmin', '1', '-q:v', '1',
    jpgPath,
  ])
}

function dimensionsOf(file) {
  const out = run('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height',
    '-of', 'csv=p=0:s=x', file,
  ]).trim()
  const [width, height] = out.split('x').map(Number)
  return { width, height }
}

const sha256File = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const manifest = JSON.parse(readFileSync(args.manifest, 'utf8'))
  const outDir = args.out ?? `gw${String(manifest.gameweek).padStart(2, '0')}`

  const plan = planRenders(manifest)
  console.log(`${plan.length} render job(s) for gameweek ${manifest.gameweek} -> ${outDir}/`)
  for (const g of plan) console.log(`  ${g.job.card}  ->  ${g.postIds.join(', ')}`)

  if (args.dryRun) return
  if (!plan.length) return

  if (!existsSync(RENDER_CARDS)) {
    throw new Error(`Cannot find ${RENDER_CARDS}. Set FEL_WEBSITE_DIR to the FEL_WEBSITE checkout.`)
  }

  const work = mkdtempSync(join(tmpdir(), 'fel-render-'))
  mkdirSync(outDir, { recursive: true })

  try {
    const jobsPath = join(work, 'jobs.json')

    // A photo hero reaches the card tool as `heroFile`, a path it reads and inlines — so a job that
    // names a `photoUrl` has to have those bytes on disk beside the jobs file before the tool runs.
    // A photo that will not download costs us the photo and nothing else: the job falls back to the
    // no-photo card, which carries the same texts, rather than failing the whole render.
    const jobs = []
    for (const group of plan) {
      const { photoUrl, ...job } = group.job
      if (photoUrl) {
        const file = `hero-${group.job.file}.jpg`
        try {
          const res = await fetch(photoUrl)
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          writeFileSync(join(work, file), Buffer.from(await res.arrayBuffer()))
          job.heroFile = file
        } catch (err) {
          console.warn(`  ! ${photoUrl} did not download (${err.message}); rendering without the photo`)
          job.card = 'G_NO_PHOTO_FALLBACK'
        }
      }
      jobs.push(job)
      group.job = job
    }

    // v2 jobs carry data for build/cards-v2; everything else is a v1 slot job for FEL_WEBSITE's
    // tool, exactly as before. Each engine gets its own jobs file and only runs if it has work.
    const v1 = jobs.filter((j) => j.engine !== 'v2')
    const v2 = jobs.filter((j) => j.engine === 'v2')
    if (v1.length) {
      writeFileSync(jobsPath, JSON.stringify(v1, null, 2))
      run('node', [RENDER_CARDS, jobsPath, work])
    }
    if (v2.length) {
      const v2Path = join(work, 'jobs-v2.json')
      writeFileSync(v2Path, JSON.stringify(v2, null, 2))
      run('node', [RENDER_V2, v2Path, work])
    }

    const results = plan.map((group) => {
      const png = join(work, group.job.file)
      const jpg = join(work, `${group.job.file}.jpg`)
      encodeJpeg(png, jpg, widthOf(group.job))

      const sha256 = sha256File(jpg)
      const bytes = statSync(jpg).size
      const { width, height } = dimensionsOf(jpg)

      if (bytes > MAX_IMAGE_BYTES) {
        throw new Error(`${group.job.card} encoded to ${bytes} bytes, over Instagram's 8 MB limit.`)
      }

      const file = mediaName(group, sha256)
      renameSync(jpg, join(outDir, file))
      console.log(`  wrote ${outDir}/${file}  ${width}x${height}  ${(bytes / 1024).toFixed(0)} KB`)

      return { postIds: group.postIds, file, sha256, bytes, width, height, mime: 'image/jpeg' }
    })

    const stamped = stampManifest(manifest, results)
    writeFileSync(args.manifest, `${JSON.stringify(stamped, null, 2)}\n`)
    console.log(`stamped ${results.length} result(s) into ${args.manifest}`)

    const findings = validateManifest(stamped)
    if (findings.length) {
      console.error('\nThe stamped manifest does not validate:')
      for (const f of findings) console.error(`  [${f.ruleId}] post ${f.post}: ${f.message}`)
      process.exit(1)
    }
    console.log('manifest validates')
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

// `main` is async since the photo hero has to be fetched, so a sync try/catch would let a render
// failure escape as an unhandled rejection and exit 0 — a green run that produced nothing.
main().catch((err) => {
  console.error(err.message)
  process.exit(2)
})
