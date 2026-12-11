explainer.fig('fresnel-sub-graph', /* html */ `
<svg viewBox="0 0 1068 250" aria-label="收成 Sub Graph 之後的主 graph：View Direction (World) 接 SSG_Fresnel 的 ViewDirWS，FresnelPower 接 Power，接 Normal block 的 Normal Strength 經 Transform (Tangent → World) 接 NormalWS，同一個 Transform 也接著 SSG_RefractionUV 的 NormalWS，Normal Strength 也接著 Normal block；SSG_Fresnel 唯一的輸出 Fresnel 接主 graph 的 One Minus，One Minus 接兩個 × (1 − F_r) 的 Multiply 的 B">
<g class="is-new">
<path class="ln" d="M320,53 C335,53 335,63 350,63" />
</g>
<g class="is-new">
<path class="ln" d="M148,63 C164,63 164,79 180,79 H350" />
</g>
<path class="ln" d="M148,163 C164,163 164,133 180,133" />
<g class="is-new">
<path class="ln" d="M320,133 C335,133 335,95 350,95" />
</g>
<path class="ln" d="M320,133 C335,133 335,173 350,173" />
<path class="ln" d="M148,163 C164,163 160,230 180,230 H920 C935,230 935,121 950,121" />
<g class="is-new">
<path class="ln" d="M520,63 H545" />
</g>
<path class="ln" d="M635,63 C647,63 647,69 660,69" />
<path class="ln" d="M635,63 C647,63 647,159 660,159" />
<path class="ln" d="M790,53 H810" />
<path class="ln" d="M920,53 C935,53 935,89 950,89" />
<path class="ln" d="M790,143 C870,143 870,105 950,105" />
<rect class="box c3" x="8" y="20" width="140" height="56" rx="4" />
<text class="t-b" x="15" y="35">FresnelPower</text>
<text class="t-s" x="15" y="50">Property</text>
<text class="t-m" x="141" y="67" text-anchor="end">Out</text>
<rect class="box" x="8" y="120" width="140" height="56" rx="4" />
<text class="t-b" x="15" y="135">Normal Strength</text>
<text class="t-s" x="15" y="150">細波紋 (已有)</text>
<text class="t-m" x="141" y="167" text-anchor="end">Out</text>
<g class="is-new">
<rect class="box" x="180" y="10" width="140" height="56" rx="4" />
<text class="t-b" x="187" y="25">View Direction</text>
<text class="t-s" x="187" y="40">Space: World</text>
<text class="t-m" x="313" y="57" text-anchor="end">Out</text>
</g>
<rect class="box" x="180" y="90" width="140" height="56" rx="4" />
<text class="t-b" x="187" y="105">Transform</text>
<text class="t-s" x="187" y="120">Tangent → World</text>
<text class="t-m" x="187" y="137">In</text>
<text class="t-m" x="313" y="137" text-anchor="end">Out</text>
<g class="is-new">
<rect class="box c1" x="350" y="20" width="170" height="90" rx="4" />
<text class="t-b" x="357" y="35">SSG_Fresnel</text>
<text class="t-s" x="357" y="50">Sub Graph</text>
<text class="t-m" x="357" y="67">ViewDirWS</text>
<text class="t-m" x="357" y="83">Power</text>
<text class="t-m" x="357" y="99">NormalWS</text>
<text class="t-m" x="513" y="67" text-anchor="end">Fresnel</text>
</g>
<rect class="box c1" x="350" y="130" width="170" height="56" rx="4" />
<text class="t-b" x="357" y="145">SSG_RefractionUV</text>
<text class="t-s" x="357" y="160">已有，只畫一個接口</text>
<text class="t-m" x="357" y="177">NormalWS</text>
<rect class="box" x="545" y="20" width="90" height="56" rx="4" />
<text class="t-b" x="552" y="35">One Minus</text>
<text class="t-s" x="552" y="50">1 − F<tspan font-size="70%" dy="3">r</tspan><tspan dy="-3"> (已有)</tspan></text>
<text class="t-m" x="552" y="67">In</text>
<text class="t-m" x="628" y="67" text-anchor="end">Out</text>
<rect class="box" x="660" y="10" width="130" height="74" rx="4" />
<text class="t-b" x="667" y="25">Multiply</text>
<text class="t-s" x="667" y="40">水自身 × (1 − F<tspan font-size="70%" dy="3">r</tspan><tspan dy="-3">)</tspan></text>
<text class="t-m" x="667" y="57">A ← 已有</text>
<text class="t-m" x="667" y="73">B</text>
<text class="t-m" x="783" y="57" text-anchor="end">Out</text>
<rect class="box" x="660" y="100" width="130" height="74" rx="4" />
<text class="t-b" x="667" y="115">Multiply</text>
<text class="t-s" x="667" y="130">Emission × (1 − F<tspan font-size="70%" dy="3">r</tspan><tspan dy="-3">)</tspan></text>
<text class="t-m" x="667" y="147">A ← 已有</text>
<text class="t-m" x="667" y="163">B</text>
<text class="t-m" x="783" y="147" text-anchor="end">Out</text>
<rect class="box" x="810" y="10" width="110" height="88" rx="4" />
<text class="t-b" x="817" y="25">Lerp「泡沫色」</text>
<text class="t-s" x="817" y="40">B、T 不變</text>
<text class="t-m" x="817" y="57">A</text>
<text class="t-m" x="817" y="73">B</text>
<text class="t-m" x="817" y="89">T</text>
<text class="t-m" x="913" y="57" text-anchor="end">Out</text>
<rect class="box c2" x="950" y="60" width="110" height="74" rx="4" />
<text class="t-b" x="957" y="75">Fragment</text>
<text class="t-m" x="957" y="93">Base Color</text>
<text class="t-m" x="957" y="109">Emission</text>
<text class="t-m" x="957" y="125">Normal</text>
</svg>`)
