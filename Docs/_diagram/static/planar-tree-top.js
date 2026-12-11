explainer.fig('planar-tree-top', /* html */ `
<svg viewBox="0 0 840 390" aria-label="側面看：攝影機 C 的視野看不到樹頂 T，但 C 看向水面 Q 的視線經水面反彈正好通到 T；把 C 沿水面鏡射到水面下的 C′，C′ 的視野包含 T，所以倒影裡的樹頂畫得出來">
<polygon class="band" points="120,130 820,91.1 820,200 250,200" />
<polygon class="band c2" points="250,200 602.9,10 820,10 820,200" />
<path class="ln" style="stroke-width:2" d="M20,200 H820" />
<text class="t-s" x="24" y="192">水面</text>
<path class="ln" d="M610,200 L640,188 H820" />
<path class="ln" style="stroke-dasharray:4 3" d="M610,200 L640,212 H820" />
<rect class="box" x="696" y="110" width="8" height="78" rx="1" />
<circle class="box c3" cx="700" cy="80" r="40" />
<g class="dim">
<rect class="box" x="696" y="212" width="8" height="78" rx="1" style="stroke-dasharray:4 3" />
<circle class="box c3" cx="700" cy="320" r="40" style="stroke-dasharray:4 3" />
</g>
<path class="ln" d="M120,130 L820,91.1" />
<path class="ln" d="M120,130 L250,200" />
<path class="ln" style="stroke-dasharray:5 3" d="M120,270 L602.9,10" />
<path class="ln" style="stroke-dasharray:5 3" d="M120,270 L820,308.9" />
<path class="ln arrow" style="stroke-width:1.6" d="M120,130 L296.5,200" />
<path class="ln" style="stroke-width:1.6;stroke-dasharray:5 3" d="M296.5,200 L700,360" />
<path class="ln arrow" style="stroke-width:1.6" d="M296.5,200 L700,40" />
<circle cx="120" cy="130" r="6" style="fill:var(--f1);stroke:none" />
<text class="t-b" x="40" y="118">攝影機 C</text>
<circle cx="120" cy="270" r="6" style="fill:none;stroke:var(--f1);stroke-width:2" />
<text class="t-b" x="40" y="294">鏡射攝影機 C′</text>
<circle cx="296.5" cy="200" r="4" style="fill:var(--ink);stroke:none" />
<text class="t-b" x="306" y="222">Q</text>
<circle cx="700" cy="40" r="4" style="fill:var(--ink);stroke:none" />
<text class="t-b" x="748" y="36">樹頂 T</text>
<text class="t-s" x="748" y="52">C 的視野外</text>
<circle cx="700" cy="360" r="4" style="fill:var(--ink);stroke:none" />
<text class="t-b" x="748" y="356">T 的倒影</text>
<text class="t-s" x="430" y="70" text-anchor="middle">C′ 的視野</text>
<text class="t-s" x="470" y="136" text-anchor="middle">C 的視野</text>
<g v-if="on(2)" class="ex-in" :class="{ 'is-new': fresh(2) }">
<ellipse cx="200" cy="240" rx="26" ry="14" style="fill:var(--cost);fill-opacity:0.35;stroke:var(--cost)" />
<text class="t-cost" x="200" y="272" text-anchor="middle">水面下的石頭</text>
<path class="ln" style="stroke-width:4;stroke:var(--accent)" d="M250,200 H600" />
<text class="t-s" x="430" y="222" text-anchor="middle">near plane 換成水面：從這裡往上才畫</text>
</g>
</svg>`)
