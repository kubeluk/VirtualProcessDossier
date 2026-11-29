<script setup lang="ts">
import matureAi from '../assets/logos/mature-ai.png'
import dfg from '../assets/logos/dfg.jpg'
import kit from '../assets/logos/kit.png'
import fraunhofer from '../assets/logos/fraunhofer.svg'

interface Logo {
  key: string
  src: string
  alt: string
  href?: string
}

/** VPD is part of MATURE-AI, which the DFG funds and KIT and Fraunhofer carry out. */
const groups: { caption: string; logos: Logo[] }[] = [
  {
    caption: 'Part of',
    logos: [{ key: 'mature-ai', src: matureAi, alt: 'MATURE-AI (KI-FOR 5339)' }],
  },
  {
    caption: 'Funded by',
    logos: [
      {
        key: 'dfg',
        src: dfg,
        alt: 'Deutsche Forschungsgemeinschaft (DFG)',
        href: 'https://www.dfg.de',
      },
    ],
  },
  {
    caption: 'Research institutions',
    logos: [
      {
        key: 'kit',
        src: kit,
        alt: 'Karlsruhe Institute of Technology (KIT)',
        href: 'https://www.kit.edu',
      },
      { key: 'fraunhofer', src: fraunhofer, alt: 'Fraunhofer', href: 'https://www.fraunhofer.de' },
    ],
  },
]
</script>
<template>
  <footer class="footer">
    <span class="footer-title"
      >Virtual Process Dossier<small>Run context · Data in context</small></span
    >
    <div class="footer-logos">
      <section v-for="group in groups" :key="group.caption" class="logo-group">
        <p class="logo-caption">{{ group.caption }}</p>
        <div class="logo-row">
          <template v-for="logo in group.logos" :key="logo.key">
            <a
              v-if="logo.href"
              :href="logo.href"
              class="footer-logo"
              :class="logo.key"
              target="_blank"
              rel="noopener noreferrer"
              ><img :src="logo.src" :alt="logo.alt"
            /></a>
            <span v-else class="footer-logo" :class="logo.key"
              ><img :src="logo.src" :alt="logo.alt"
            /></span>
          </template>
        </div>
      </section>
    </div>
  </footer>
</template>
