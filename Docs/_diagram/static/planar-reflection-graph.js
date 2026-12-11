explainer.fig('planar-reflection-graph', /* html */ `
<svg viewBox="0 0 840 360" aria-label="第四、五步的 graph：全域貼圖 PlanarReflectionTexture 接 Sample Texture 2D，UV 接 Refraction 的 Screen Position (Default)；取到的倒影乘上 SSG_Fresnel 的 Fresnel，再和原本的 Multiply「Emission × (1 − F_r)」相加。第五步加一個 Boolean Keyword 的 Keyword node：On 接相加的結果，Off 接原本的 Multiply，Out 接 Emission">
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M188,53 C204,53 190,53 206,53" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M188,129 C204,129 190,69 206,69" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M346,53 C362,53 348,153 364,153" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M188,221 C267,221 285,169 364,169" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M474,153 C490,153 476,213 492,213" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M188,313 C325,313 355,229 492,229" />
</g>
<g v-if="!on(2)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<path class="ln" d="M602,213 C670,213 686,293 754,293" />
</g>
<g v-if="on(2)" class="ex-in" :class="{ 'is-new': fresh(2) }">
<path class="ln" d="M602,213 C618,213 604,293 620,293" />
</g>
<g v-if="on(2)" class="ex-in" :class="{ 'is-new': fresh(2) }">
<path class="ln" d="M188,313 C382,313 426,309 620,309" />
</g>
<g v-if="on(2)" class="ex-in" :class="{ 'is-new': fresh(2) }">
<path class="ln" d="M740,293 C756,293 738,293 754,293" />
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box c3" x="8" y="10" width="180" height="56" rx="4" />
<text class="t-b" x="15" y="25">PlanarReflectionTexture</text>
<text class="t-s" x="15" y="40">Texture2D Property，Global</text>
<text class="t-m" x="181" y="57" text-anchor="end">Out</text>
</g>
<rect class="box" x="8" y="86" width="180" height="56" rx="4" />
<text class="t-b" x="15" y="101">Screen Position</text>
<text class="t-s" x="15" y="116">Default (已有)</text>
<text class="t-m" x="181" y="133" text-anchor="end">Out</text>
<rect class="box c1" x="8" y="162" width="180" height="72" rx="4" />
<text class="t-b" x="15" y="177">SSG_Fresnel</text>
<text class="t-s" x="15" y="192">已有</text>
<text class="t-m" x="181" y="209" text-anchor="end">OneMinusFresnel</text>
<text class="t-m" x="181" y="225" text-anchor="end">Fresnel</text>
<rect class="box" x="8" y="270" width="180" height="56" rx="4" />
<text class="t-b" x="15" y="285">Multiply</text>
<text class="t-s" x="15" y="300">Emission × (1 − F<tspan font-size="70%" dy="3">r</tspan><tspan dy="-3">) (已有)</tspan></text>
<text class="t-m" x="181" y="317" text-anchor="end">Out</text>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="206" y="10" width="140" height="88" rx="4" />
<text class="t-b" x="213" y="25">Sample Texture 2D</text>
<text class="t-s" x="213" y="40">C<tspan font-size="70%" dy="3">planar</tspan></text>
<text class="t-m" x="213" y="57">Texture</text>
<text class="t-m" x="213" y="73">UV</text>
<text class="t-m" x="213" y="89">Sampler</text>
<text class="t-m" x="339" y="57" text-anchor="end">RGBA</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="364" y="110" width="110" height="72" rx="4" />
<text class="t-b" x="371" y="125">Multiply</text>
<text class="t-s" x="371" y="140">F<tspan font-size="70%" dy="3">r</tspan><tspan dy="-3"> × 倒影</tspan></text>
<text class="t-m" x="371" y="157">A</text>
<text class="t-m" x="371" y="173">B</text>
<text class="t-m" x="467" y="157" text-anchor="end">Out</text>
</g>
<g v-if="on(1)" class="ex-in" :class="{ 'is-new': fresh(1) }">
<rect class="box" x="492" y="170" width="110" height="72" rx="4" />
<text class="t-b" x="499" y="185">Add</text>
<text class="t-s" x="499" y="200">Emission + 倒影</text>
<text class="t-m" x="499" y="217">A</text>
<text class="t-m" x="499" y="233">B</text>
<text class="t-m" x="595" y="217" text-anchor="end">Out</text>
</g>
<g v-if="on(2)" class="ex-in" :class="{ 'is-new': fresh(2) }">
<rect class="box" x="620" y="250" width="120" height="72" rx="4" />
<text class="t-b" x="627" y="265">Keyword</text>
<text class="t-s" x="627" y="280">PlanarReflection</text>
<text class="t-m" x="627" y="297">On</text>
<text class="t-m" x="627" y="313">Off</text>
<text class="t-m" x="733" y="297" text-anchor="end">Out</text>
</g>
<rect class="box c2" x="754" y="250" width="78" height="56" rx="4" />
<text class="t-b" x="761" y="265">Fragment</text>
<text class="t-m" x="761" y="297">Emission</text>
<text class="t-s" x="8" y="352">Sampler 不接：用 Render Texture 自己的設定 (Clamp)</text>
</svg>`)
