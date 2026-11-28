import { Store, df } from './rdf'

export interface ValidationResult {
  conforms: boolean
  messages: string[]
}
interface ReportEntry {
  focusNode?: { term?: { value: string } }
  path?: { predicates?: { value: string }[] }[]
  message?: { value: string }[]
  sourceConstraintComponent?: { value: string }
}
/**
 * Validates a graph against SHACL shapes (Core and SHACL-SPARQL). Used by the seed and meant for
 * every future writer: build the graph, validate, and only then send it to /update.
 */
export async function validateGraph(data: Store, shapes: Store): Promise<ValidationResult> {
  const { default: Validator } = await import('shacl-engine/Validator.js')
  const { validations, targetResolvers } = await import('shacl-engine/sparql.js')
  const validator = new Validator(shapes, {
    factory: { ...df, dataset: () => new Store() },
    validations,
    targetResolvers,
  })
  const report = await validator.validate({ dataset: data })
  const messages = (report.results as ReportEntry[]).slice(0, 50).map((entry) => {
    const focus = entry.focusNode?.term?.value ?? 'unknown node'
    const path = entry.path?.[0]?.predicates?.map((p) => p.value).join('/') ?? ''
    const component = entry.sourceConstraintComponent?.value.split('#').pop() ?? 'constraint'
    const message = entry.message?.map((m) => m.value).join(' ') ?? ''
    return [focus, path, component, message].filter(Boolean).join(' · ')
  })
  return { conforms: report.conforms, messages }
}
