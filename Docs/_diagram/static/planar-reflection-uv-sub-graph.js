explainer.fig('planar-reflection-uv-sub-graph', /* html */ `
<svg viewBox="0 0 840 330" aria-label="收成 Sub Graph 之後的主 graph：Screen Position (Default) 接 SSG_PlanarReflectionUV 的 ScreenPosition，Transform (Tangent → World) 接 NormalWS，PlanarDistortion 接 Distortion，PlanarEdgeFade 接 EdgeFade；UV 接 Sample Texture 2D 的 UV，PlanarReflectionTexture 接 Texture。同一個 Transform 也接著 SSG_RefractionUV 與 SSG_Fresnel 的 NormalWS">
<g class="is-new">
<path class="ln" d="M151,57 C190,57 190,57 230,57" />
</g>
<g class="is-new">
<path class="ln" d="M151,137 C190,137 190,73 230,73" />
</g>
<g class="is-new">
<path class="ln" d="M151,217 C190,217 190,89 230,89" />
</g>
<g class="is-new">
<path class="ln" d="M151,297 C190,297 190,105 230,105" />
</g>
<path class="ln" d="M151,137 C190,137 190,187 230,187" />
<path class="ln" d="M151,137 C190,137 190,263 230,263" />
<g class="is-new">
<path class="ln" d="M423,57 C440,57 440,123 457,123 H680" />
</g>
<path class="ln" d="M643,57 C660,57 660,107 680,107" />
<rect class="box" x="8" y="10" width="143" height="56" rx="4" />
<text class="t-b" x="15" y="25">Screen Position</text>
<text class="t-s" x="15" y="40">Default (已有)</text>
<text class="t-m" x="144" y="57" text-anchor="end">Out</text>
<rect class="box" x="8" y="90" width="143" height="56" rx="4" />
<text class="t-b" x="15" y="105">Transform</text>
<text class="t-s" x="15" y="120">Tangent → World</text>
<text class="t-m" x="15" y="137">In</text>
<text class="t-m" x="144" y="137" text-anchor="end">Out</text>
<rect class="box c3" x="8" y="170" width="143" height="56" rx="4" />
<text class="t-b" x="15" y="185">PlanarDistortion</text>
<text class="t-s" x="15" y="200">Property</text>
<text class="t-m" x="144" y="217" text-anchor="end">Out</text>
<rect class="box c3" x="8" y="250" width="143" height="56" rx="4" />
<text class="t-b" x="15" y="265">PlanarEdgeFade</text>
<text class="t-s" x="15" y="280">Property</text>
<text class="t-m" x="144" y="297" text-anchor="end">Out</text>
<g class="is-new">
<rect class="box c1" x="230" y="10" width="193" height="106" rx="4" />
<text class="t-b" x="237" y="25">SSG_PlanarReflectionUV</text>
<text class="t-s" x="237" y="40">Sub Graph</text>
<text class="t-m" x="237" y="57">ScreenPosition</text>
<text class="t-m" x="237" y="73">NormalWS</text>
<text class="t-m" x="237" y="89">Distortion</text>
<text class="t-m" x="237" y="105">EdgeFade</text>
<text class="t-m" x="416" y="57" text-anchor="end">UV</text>
</g>
<rect class="box c1" x="230" y="140" width="193" height="56" rx="4" />
<text class="t-b" x="237" y="155">SSG_RefractionUV</text>
<text class="t-s" x="237" y="170">已有，只畫一個接口</text>
<text class="t-m" x="237" y="187">NormalWS</text>
<rect class="box c1" x="230" y="216" width="193" height="56" rx="4" />
<text class="t-b" x="237" y="231">SSG_Fresnel</text>
<text class="t-s" x="237" y="246">已有，只畫一個接口</text>
<text class="t-m" x="237" y="263">NormalWS</text>
<rect class="box c3" x="470" y="10" width="173" height="56" rx="4" />
<text class="t-b" x="477" y="25">PlanarReflectionTexture</text>
<text class="t-s" x="477" y="40">Texture2D Property，Global</text>
<text class="t-m" x="636" y="57" text-anchor="end">Out</text>
<rect class="box" x="680" y="60" width="150" height="88" rx="4" />
<text class="t-b" x="687" y="75">Sample Texture 2D</text>
<text class="t-s" x="687" y="90">C<tspan font-size="70%" dy="3">planar</tspan></text>
<text class="t-m" x="687" y="107">Texture</text>
<text class="t-m" x="687" y="123">UV</text>
<text class="t-m" x="687" y="139">Sampler</text>
<text class="t-m" x="823" y="107" text-anchor="end">RGBA</text>
<text class="t-s" x="470" y="180">RGBA 之後的 F<tspan font-size="70%" dy="3">r</tspan><tspan dy="-3"> × 倒影、Emission + 倒影、</tspan></text>
<text class="t-s" x="470" y="196">Keyword 照舊，不畫</text>
</svg>`)
