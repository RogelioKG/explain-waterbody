explainer.fig('planar-reflection-uv-graph', /* html */ `
<svg viewBox="0 0 840 250" aria-label="第六步的 graph：Refraction 的 Transform (world space 的 normal) 經 Swizzle xz 乘上 PlanarDistortion，加到 Screen Position (Default) 上，接 Sample Texture 2D 的 UV">
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M178,53 C194,53 194,53 210,53" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M310,53 C326,53 326,93 342,93" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M178,129 C252,129 268,109 342,109" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M178,205 C323,205 355,163 500,163" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M462,93 C479,93 483,179 500,179" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M620,163 C639,163 643,169 662,169" />
</g>
<rect class="box" x="8" y="10" width="170" height="56" rx="4" />
<text class="t-b" x="15" y="25">Transform</text>
<text class="t-s" x="15" y="40">Refraction 的 (已有)</text>
<text class="t-m" x="171" y="57" text-anchor="end">Out</text>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box c3" x="8" y="86" width="170" height="56" rx="4" />
<text class="t-b" x="15" y="101">PlanarDistortion</text>
<text class="t-s" x="15" y="116">Property</text>
<text class="t-m" x="171" y="133" text-anchor="end">Out</text>
</g>
<rect class="box" x="8" y="162" width="170" height="56" rx="4" />
<text class="t-b" x="15" y="177">Screen Position</text>
<text class="t-s" x="15" y="192">Default (已有)</text>
<text class="t-m" x="171" y="209" text-anchor="end">Out</text>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="210" y="10" width="100" height="56" rx="4" />
<text class="t-b" x="217" y="25">Swizzle</text>
<text class="t-s" x="217" y="40">Mask：xz</text>
<text class="t-m" x="217" y="57">In</text>
<text class="t-m" x="303" y="57" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="342" y="50" width="120" height="72" rx="4" />
<text class="t-b" x="349" y="65">Multiply</text>
<text class="t-s" x="349" y="80">偏移</text>
<text class="t-m" x="349" y="97">A</text>
<text class="t-m" x="349" y="113">B</text>
<text class="t-m" x="455" y="97" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="500" y="120" width="120" height="72" rx="4" />
<text class="t-b" x="507" y="135">Add</text>
<text class="t-s" x="507" y="150">倒影的 UV</text>
<text class="t-m" x="507" y="167">A</text>
<text class="t-m" x="507" y="183">B</text>
<text class="t-m" x="613" y="167" text-anchor="end">Out</text>
</g>
<rect class="box" x="662" y="110" width="160" height="72" rx="4" />
<text class="t-b" x="669" y="125">Sample Texture 2D</text>
<text class="t-s" x="669" y="140">第四步的 (已有)</text>
<text class="t-m" x="669" y="157">Texture</text>
<text class="t-m" x="669" y="173">UV</text>
<text class="t-m" x="815" y="157" text-anchor="end">RGBA</text>
<text class="t-s" x="662" y="202">UV 原本接 Screen Position，改接 Add</text>
</svg>`)
