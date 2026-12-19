import { Client } from '@gradio/client'
const space = process.argv[2]
const app = await Client.connect(space)
const api = await app.view_api()
for (const [name, ep] of Object.entries(api.named_endpoints ?? {})) {
  console.log('ENDPOINT', name)
  for (const p of ep.parameters ?? []) console.log('   in :', p.parameter_name ?? p.label, '|', p.python_type?.type, '|', p.component, p.parameter_has_default ? `(default ${JSON.stringify(p.parameter_default).slice(0, 60)})` : '')
  for (const r of ep.returns ?? []) console.log('   out:', r.label, '|', r.component)
}
process.exit(0)
