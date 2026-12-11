explainer.fig('planar-edge-fade-graph', /* html */ `
<svg viewBox="0 0 840 330" aria-label="第七步的 graph：Screen Position (Default) 經 Swizzle xy、One Minus、Minimum、Split、Minimum 得到離畫面邊緣最近的距離，除以 PlanarEdgeFade 再 Saturate 得到 β；第六步的 Multiply「偏移」乘上 β 再接 Add 的 B">
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M168,53 C184,53 176,53 192,53" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M282,53 C298,53 284,113 300,113" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M282,53 C344,53 358,53 420,53" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M400,113 C416,113 404,69 420,69" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M520,53 C536,53 524,53 540,53" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M620,53 C636,53 624,53 640,53" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M620,69 C636,69 624,69 640,69" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M780,53 C804,53 804,138 780,138 H192 C168,138 168,193 192,193" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M168,213 C184,213 176,209 192,209" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M282,193 C298,193 284,193 300,193" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M168,289 C281,289 307,213 420,213" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M400,193 C416,193 404,229 420,229" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M530,213 C546,213 544,229 560,229" />
</g>
<rect class="box" x="8" y="10" width="160" height="56" rx="4" />
<text class="t-b" x="15" y="25">Screen Position</text>
<text class="t-s" x="15" y="40">Default (已有)</text>
<text class="t-m" x="161" y="57" text-anchor="end">Out</text>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="192" y="10" width="90" height="56" rx="4" />
<text class="t-b" x="199" y="25">Swizzle</text>
<text class="t-s" x="199" y="40">Mask：xy</text>
<text class="t-m" x="199" y="57">In</text>
<text class="t-m" x="275" y="57" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="300" y="70" width="100" height="56" rx="4" />
<text class="t-b" x="307" y="85">One Minus</text>
<text class="t-m" x="307" y="117">In</text>
<text class="t-m" x="393" y="117" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="420" y="10" width="100" height="72" rx="4" />
<text class="t-b" x="427" y="25">Minimum</text>
<text class="t-m" x="427" y="57">A</text>
<text class="t-m" x="427" y="73">B</text>
<text class="t-m" x="513" y="57" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="540" y="10" width="80" height="72" rx="4" />
<text class="t-b" x="547" y="25">Split</text>
<text class="t-m" x="547" y="57">In</text>
<text class="t-m" x="613" y="57" text-anchor="end">R</text>
<text class="t-m" x="613" y="73" text-anchor="end">G</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="640" y="10" width="140" height="72" rx="4" />
<text class="t-b" x="647" y="25">Minimum</text>
<text class="t-s" x="647" y="40">離邊緣的距離</text>
<text class="t-m" x="647" y="57">A</text>
<text class="t-m" x="647" y="73">B</text>
<text class="t-m" x="773" y="57" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box c3" x="8" y="170" width="160" height="56" rx="4" />
<text class="t-b" x="15" y="185">PlanarEdgeFade</text>
<text class="t-s" x="15" y="200">Property</text>
<text class="t-m" x="161" y="217" text-anchor="end">Out</text>
</g>
<rect class="box" x="8" y="246" width="160" height="56" rx="4" />
<text class="t-b" x="15" y="261">Multiply</text>
<text class="t-s" x="15" y="276">偏移 (第六步的)</text>
<text class="t-m" x="161" y="293" text-anchor="end">Out</text>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="192" y="150" width="90" height="72" rx="4" />
<text class="t-b" x="199" y="165">Divide</text>
<text class="t-m" x="199" y="197">A</text>
<text class="t-m" x="199" y="213">B</text>
<text class="t-m" x="275" y="197" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="300" y="150" width="100" height="56" rx="4" />
<text class="t-b" x="307" y="165">Saturate</text>
<text class="t-s" x="307" y="180">β</text>
<text class="t-m" x="307" y="197">In</text>
<text class="t-m" x="393" y="197" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="420" y="170" width="110" height="72" rx="4" />
<text class="t-b" x="427" y="185">Multiply</text>
<text class="t-s" x="427" y="200">偏移 × β</text>
<text class="t-m" x="427" y="217">A</text>
<text class="t-m" x="427" y="233">B</text>
<text class="t-m" x="523" y="217" text-anchor="end">Out</text>
</g>
<rect class="box" x="560" y="170" width="120" height="72" rx="4" />
<text class="t-b" x="567" y="185">Add</text>
<text class="t-s" x="567" y="200">倒影的 UV (已有)</text>
<text class="t-m" x="567" y="217">A</text>
<text class="t-m" x="567" y="233">B</text>
<text class="t-m" x="673" y="217" text-anchor="end">Out</text>
<text class="t-s" x="560" y="262">Add 的 A 照舊接 Screen Position；</text>
<text class="t-s" x="560" y="278">B 原本接 Multiply「偏移」，改接 × β</text>
</svg>`)
