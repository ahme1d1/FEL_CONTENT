#!/usr/bin/env node
/** publish.yml's tick, for the news: keep one watcher running from noon to midnight. NEWS_POSTS is the switch: `on`, `dry` or off. */

import { gh } from '../live/now.mjs'
import { planTick } from '../live/tick-plan.mjs'
import { isOpen } from './pick.mjs'

const WORKFLOW = 'news.yml'
const mode = process.env.NEWS_POSTS ?? ''
const runs = JSON.parse(gh('run', 'list', '--workflow', WORKFLOW, '--limit', '10', '--json', 'databaseId,status,displayTitle'))
const { cancel, start } = planTick({ mode, matches: isOpen(Date.now()) ? ['open'] : [], runs, job: 'News' })
for (const id of cancel) gh('run', 'cancel', String(id))
if (start) gh('workflow', 'run', WORKFLOW, '--ref', 'main', '-f', `dry_run=${start === 'dry'}`)
console.log(`NEWS_POSTS=${mode || 'unset'}; stopped ${cancel.length}; ${start ? `started (${start})` : 'nothing to start'}`)
