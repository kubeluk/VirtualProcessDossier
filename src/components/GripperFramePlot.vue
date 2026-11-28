<script setup lang="ts">
import { computed } from 'vue'
import type { GripperPosition } from '../domain/model'
import type { Needle } from '../domain/laminate'
import { formatNumber } from '../utils/formatNumber'

const props = withDefaults(
  defineProps<{
    positions?: GripperPosition[]
    needles?: Needle[]
    length?: number
    width?: number
    title: string
  }>(),
  { positions: () => [], needles: () => [], length: NaN, width: NaN },
)
const half = computed(() => ({
  x: Number.isFinite(props.length) ? props.length / 2 : NaN,
  y: Number.isFinite(props.width) ? props.width / 2 : NaN,
}))
const needles = computed(() =>
  props.needles
    .map((n, index) => ({ ...n, index, nx: Number(n.x), ny: Number(n.y) }))
    .filter((n) => n.x !== '' && n.y !== '' && Number.isFinite(n.nx) && Number.isFinite(n.ny)),
)
const radius = computed(() => {
  const extent = [
    Number.isFinite(half.value.x) ? half.value.x : 0,
    Number.isFinite(half.value.y) ? half.value.y : 0,
    ...props.positions.map((p) => Math.abs(p.offset)),
    ...needles.value.flatMap((n) => [Math.abs(n.nx), Math.abs(n.ny)]),
    100,
  ]
  return Math.max(...extent) + 45
})
const view = computed(() => {
  const r = radius.value + 55
  return `${-r} ${-r} ${2 * r} ${2 * r}`
})
const grippers = computed(() =>
  props.positions
    .filter((p) => p.side && Number.isFinite(p.offset))
    .map((p) => {
      const r = radius.value
      const [x, y] =
        p.side === 'right'
          ? [r, p.offset]
          : p.side === 'left'
            ? [-r, p.offset]
            : p.side === 'top'
              ? [p.offset, r]
              : [p.offset, -r]
      const outward = 28
      const [lx, ly] =
        p.side === 'right'
          ? [x + outward, y]
          : p.side === 'left'
            ? [x - outward, y]
            : p.side === 'top'
              ? [x, y + outward]
              : [x, y - outward]
      return { ...p, x, y: -y, lx, ly: -ly }
    }),
)
</script>
<template>
  <figure class="plot">
    <svg :viewBox="view" role="img" :aria-label="title">
      <title>{{ title }}</title>
      <line :x1="-radius" y1="0" :x2="radius" y2="0" class="axis" />
      <line x1="0" :y1="-radius" x2="0" :y2="radius" class="axis" />
      <rect
        v-if="Number.isFinite(half.x) && Number.isFinite(half.y)"
        :x="-half.x"
        :y="-half.y"
        :width="2 * half.x"
        :height="2 * half.y"
        class="laminate-outline"
      />
      <rect
        v-if="positions.length"
        :x="-radius"
        :y="-radius"
        :width="2 * radius"
        :height="2 * radius"
        class="frame"
        rx="6"
      />
      <g v-for="g in grippers" :key="g.gripper">
        <rect :x="g.x - 9" :y="g.y - 9" width="18" height="18" rx="3" class="gripper">
          <title>
            Gripper {{ g.number }}: {{ formatNumber(String(g.offset)) }} {{ g.unit }} from the
            middle of the {{ g.side }} side
          </title>
        </rect>
        <text :x="g.lx" :y="g.ly + 5" text-anchor="middle">{{ g.number }}</text>
      </g>
      <g v-for="n in needles" :key="n.uri">
        <circle :cx="n.nx" :cy="-n.ny" r="6" class="needle">
          <title>
            {{ n.label || 'Needle point ' + (n.index + 1) }}: {{ formatNumber(n.x) }},
            {{ formatNumber(n.y) }} {{ n.unit }}
          </title>
        </circle>
      </g>
      <text :x="radius + 8" y="-8" text-anchor="start">x</text>
      <text x="8" :y="-radius - 10">y</text>
    </svg>
    <figcaption>
      {{ title }} · viewed from above, mm
      <template v-if="positions.length"> · ■ grippers on the frame sides</template>
      <template v-if="needles.length"> · ● needle points from the laminate centre</template>
    </figcaption>
  </figure>
</template>
