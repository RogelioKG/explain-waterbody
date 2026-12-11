explainer.fig('fresnel-reflection-graph', /* html */ `
<svg viewBox="0 0 1012 250" aria-label="這一章的 graph：Refraction 已有的 Transform 輸出 (world space 的 normal) 接 Fresnel Effect，Power 接 FresnelPower；One Minus 得到 1 − F_r，分別乘上原本的 Emission 與 α C_deep，前者接 Emission，後者進泡沫色的 Lerp">
<path class="ln" d="M138,123 H162" />
<g class="is-new">
<path class="ln" d="M302,123 H326" />
</g>
<g class="is-new">
<path class="ln" d="M138,193 C232,193 232,155 326,155" />
</g>
<g class="is-new">
<path class="ln" d="M436,123 H460" />
</g>
<g class="is-new">
<path class="ln" d="M496,53 H600" />
</g>
<g class="is-new">
<path class="ln" d="M550,123 C575,123 575,69 600,69" />
</g>
<g class="is-new">
<path class="ln" d="M550,123 C575,123 575,177 600,177" />
</g>
<g class="is-new">
<path class="ln" d="M496,227 C548,227 548,161 600,161" />
</g>
<g class="is-new">
<path class="ln" d="M730,53 H754" />
</g>
<path class="ln" d="M874,53 C889,53 889,89 904,89" />
<g class="is-new">
<path class="ln" d="M730,161 H850 C877,161 877,105 904,105" />
</g>
<rect class="box" x="8" y="80" width="130" height="56" rx="4" />
<text class="t-b" x="15" y="95">Normal Strength</text>
<text class="t-s" x="15" y="110">細波紋 (已有)</text>
<text class="t-m" x="131" y="127" text-anchor="end">Out</text>
<g class="is-new">
<rect class="box c3" x="8" y="150" width="130" height="56" rx="4" />
<text class="t-b" x="15" y="165">FresnelPower</text>
<text class="t-s" x="15" y="180">Property</text>
<text class="t-m" x="131" y="197" text-anchor="end">Out</text>
</g>
<rect class="box" x="162" y="80" width="140" height="56" rx="4" />
<text class="t-b" x="169" y="95">Transform</text>
<text class="t-s" x="169" y="110">Refraction 的 (已有)</text>
<text class="t-m" x="169" y="127">In</text>
<text class="t-m" x="295" y="127" text-anchor="end">Out</text>
<rect class="box" x="326" y="10" width="170" height="56" rx="4" />
<text class="t-b" x="333" y="25">Multiply「水自身」</text>
<text class="t-s" x="333" y="40">α C_deep (已有)</text>
<text class="t-m" x="489" y="57" text-anchor="end">Out</text>
<g class="is-new">
<rect class="box" x="326" y="80" width="110" height="88" rx="4" />
<text class="t-b" x="333" y="95">Fresnel Effect</text>
<text class="t-s" x="333" y="110">F<tspan font-size="70%" dy="3">r</tspan></text>
<text class="t-m" x="333" y="127">Normal</text>
<text class="t-m" x="333" y="143">View Dir</text>
<text class="t-m" x="333" y="159">Power</text>
<text class="t-m" x="429" y="127" text-anchor="end">Out</text>
</g>
<rect class="box" x="326" y="184" width="170" height="56" rx="4" />
<text class="t-b" x="333" y="199">Multiply「Emission」</text>
<text class="t-s" x="333" y="214">已有</text>
<text class="t-m" x="489" y="231" text-anchor="end">Out</text>
<g class="is-new">
<rect class="box" x="460" y="80" width="90" height="56" rx="4" />
<text class="t-b" x="467" y="95">One Minus</text>
<text class="t-s" x="467" y="110">1 − F<tspan font-size="70%" dy="3">r</tspan></text>
<text class="t-m" x="467" y="127">In</text>
<text class="t-m" x="543" y="127" text-anchor="end">Out</text>
</g>
<g class="is-new">
<rect class="box" x="600" y="10" width="130" height="74" rx="4" />
<text class="t-b" x="607" y="25">Multiply</text>
<text class="t-s" x="607" y="40">水自身 × (1 − F<tspan font-size="70%" dy="3">r</tspan><tspan dy="-3">)</tspan></text>
<text class="t-m" x="607" y="57">A</text>
<text class="t-m" x="607" y="73">B</text>
<text class="t-m" x="723" y="57" text-anchor="end">Out</text>
</g>
<g class="is-new">
<rect class="box" x="600" y="114" width="130" height="74" rx="4" />
<text class="t-b" x="607" y="129">Multiply</text>
<text class="t-s" x="607" y="144">Emission × (1 − F<tspan font-size="70%" dy="3">r</tspan><tspan dy="-3">)</tspan></text>
<text class="t-m" x="607" y="161">A</text>
<text class="t-m" x="607" y="177">B</text>
<text class="t-m" x="723" y="161" text-anchor="end">Out</text>
</g>
<rect class="box" x="754" y="10" width="120" height="88" rx="4" />
<text class="t-b" x="761" y="25">Lerp「泡沫色」</text>
<text class="t-s" x="761" y="40">A 改接 (已有)</text>
<text class="t-m" x="761" y="57">A</text>
<text class="t-m" x="761" y="73">B</text>
<text class="t-m" x="761" y="89">T</text>
<text class="t-m" x="867" y="57" text-anchor="end">Out</text>
<rect class="box c2" x="904" y="60" width="100" height="58" rx="4" />
<text class="t-b" x="911" y="75">Fragment</text>
<text class="t-m" x="911" y="93">Base Color</text>
<text class="t-m" x="911" y="109">Emission</text>
<text class="t-s" x="754" y="232">Lerp「泡沫色」的 B、T 不變</text>
</svg>`)
