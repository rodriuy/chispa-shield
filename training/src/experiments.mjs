import { spawn } from 'node:child_process'

const child = spawn(process.execPath, [new URL('./model-scratch.mjs', import.meta.url).pathname], {
  stdio: 'inherit',
  env: { PATH: process.env.PATH, NODE_OPTIONS: '' }
})
child.on('error', () => {
  process.stderr.write('Scratch experiment could not start.\n')
  process.exitCode = 1
})
child.on('exit', (code) => {
  process.exitCode = code ?? 1
})
