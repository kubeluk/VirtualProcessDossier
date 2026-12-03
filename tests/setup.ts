import { registerExtension } from '../src/extension'
import { stampForming } from '../src/stamp-forming'

// As in src/main.ts. Tests of the core alone register an empty extension.
registerExtension(stampForming)
