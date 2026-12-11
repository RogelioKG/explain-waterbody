# Planar Reflection 查證 (Unity 6000.3 / URP 17.3)

查證日期：2026-12-11。原始碼以 GitHub `Unity-Technologies/Graphics` 的 `6000.3/staging` 分支 (commit `557f6ac`，2026-11-23) 為準。

縮寫：

- `GFX` = `Unity-Technologies/Graphics` 6000.3/staging 的 `Packages/com.unity.render-pipelines.universal/`
- `SGP` = 同分支的 `Packages/com.unity.shadergraph/`
- `CSR` = `Unity-Technologies/UnityCsReference` 的 `6000.3` 分支
- `DOC` = `https://docs.unity.com/en-us/engine/6000.3`

「未核實」表示沒有找到官方文件或原始碼的直接根據，後面寫推論依據；這些都列進章節的「請回報」。

## 結論

1. 鏡射攝影機：在 `RenderPipelineManager.beginCameraRendering` 裡用 `RenderPipeline.SubmitRenderRequest` + `UniversalRenderPipeline.SingleCameraRequest` 畫進 Render Texture；`RenderSingleCamera` 還在，但標了 `[Obsolete]` (編譯警告，不是錯誤)。Scene 視窗的攝影機也會觸發這個 callback，腳本加 `[ExecuteAlways]` 編輯時就看得到。可在 callback 內呼叫的根據只有 Unity 員工的論壇回覆 (6000.0.12f1 起)，官方文件沒寫；WebGL 沒找到專門的限制 (未核實)。
2. 鏡射矩陣：`reflCam.worldToCameraMatrix = mainCam.worldToCameraMatrix * R(水面)`；oblique near plane 用 `Camera.CalculateObliqueMatrix(相機空間的水面)`，6000.3 仍在。URP 原始碼完全不碰 invertCulling；`GL.invertCulling` 的 6000.3 文件仍以水面倒影為用途，但在 URP 下是否生效未核實。不靠它的替代：投影矩陣的 x 乘 −1，取樣時 u 改成 1 − u。
3. 關 Lit 的反射：blackboard 的 Boolean Keyword `_ENVIRONMENTREFLECTIONS_OFF` 有效 (`GlobalIllumination.hlsl` 讀它，graph 的 keyword 會編成這個 shader 的變體)。但關掉後 Lit 不是加 0，而是加一個均勻的顏色 `_GlossyEnvironmentColor` (ambient probe 的平均色 × Environment Reflections 的 Intensity Multiplier)，再乘 F_lit。
4. 取樣：Screen Position 用 **Default** (URP 已處理平台的上下翻轉，(0, 0) 在左下)，直接當 Render Texture 的 UV，上下左右都不用翻；細波紋偏移照 Refraction 第六步，加 n_ws 的 (x, z)。
5. 邊緣拉長：Sampler State 用 Clamp，再讓偏移量在畫面邊緣附近淡到 0；鏡射攝影機的視野加大再把 UV 往中間縮，可以完全避免，代價是改投影矩陣、倒影解析度變低。
6. cameraType：新建的 Camera 預設 `Game`；建議設成 `CameraType.Reflection`：URP 內建的 Full Screen Pass Renderer Feature 會略過它、renderScale 固定 1。自訂的 Renderer Feature 用 `renderingData.cameraData.cameraType == CameraType.Reflection` 略過；本專案 `PC_Renderer` 上的 SSAO 不會自動略過。
7. 效能旋鈕：Render Texture 用畫面的 1/2、Culling Mask 排除水面所在的 layer、`UniversalAdditionalCameraData` 的 `renderShadows`、`renderPostProcessing` 關閉、`requiresColorOption`、`requiresDepthOption` 設 Off、`SetRenderer(index)` 指一個沒有 Renderer Feature 的 Renderer；6000.3 都還在。
8. (使用者提問) 樹頂在畫面外，倒影會不會被切掉：planar reflection **不會**。鏡射攝影機從水面下把整個場景重畫一次，只要倒影本身落在畫面內就畫得出來；只能用畫面內資訊的是 screen space reflection。planar 唯一的切邊來自第 5 題：波紋偏移讓 UV 超出畫面。
9. 對其他章節的影響：焦散、漣漪的算法都不受影響；過時的是文字。要改的是 `caustics.html` 接回 Emission 的兩處與兩條 Emission 式子、`interactive-ripples.html` normal 的接收者清單與圖、六個檔案裡的章節編號。`underwater-fog.html` 不用改，前提是鏡射攝影機設成 `CameraType.Reflection`，它的霧 feature 已經略過這種攝影機。清單在「章節提案 > 對其他章節的影響」。

## 章節提案

### 已懂什麼

- [Reflection](../Docs/urp-water/reflection.html) 做完：F_r 由 `SSG_Fresnel` (Power 4) 算出；Emission 與深水色乘 1 − F_r；Lit 自己加 F_lit × C_env；湖上有一個 Baked 的 `LakeReflectionProbe`。
- [Refraction](../Docs/urp-water/refraction.html)：Screen Position Default、用 n_ws 的 (x, z) 偏移 UV 再除以深度 d_s。
- C# 的 MonoBehaviour (`WaterBody.cs` 那種程度)。
- [Vector Math](../Docs/urp-water/vector-math.html)：reflection vector、平面方程式。

### 範圍

講到：

- 鏡射攝影機：位置與反射矩陣、oblique near plane、culling 反轉
- 什麼時候畫：`beginCameraRendering` + `SubmitRenderRequest`，含 Scene 視窗
- 水面取樣：Screen Position、和 F_r 混合、關掉 Lit 自己的反射
- 波紋偏移與邊緣處理
- 效能旋鈕，與「關掉 planar 時退回 probe」的開關
- 使用者的樹頂問題：和 screen space reflection 比較，說清楚 planar 為什麼不會被切

刻意不講：

- 大浪起伏讓水面不是平面時的精確修正 (只用 n_ws 偏移近似)
- 多個水面高度、多個反射平面
- XR / VR 的雙眼渲染
- 倒影依 Smoothness 模糊 (mip / blur)
- screen space reflection 的實作、HDRP 的 Planar Reflection Probe

### 角度

重新發明，接 Reflection 第四步的不足：probe 的倒影位置不對、船和角色不在倒影裡。先想「鏡子裡的世界 = 把場景沿水面翻過去」，再換成「把攝影機翻到水面下看同一個場景」，然後讓問題一個個冒出來 (水面下的東西擋住、裡外翻、什麼時候畫、怎麼取、波紋、邊緣、成本)。樹頂問題放在第二步，攝影機剛翻到水面下時用圖比較。

### 步驟表

| 步驟 | 做什麼 | 接下來要處理的 |
| --- | --- | --- |
| 第一步 | 寫 `PlanarReflection.cs`：每台攝影機畫之前，用 `SingleCameraRequest` 把一台複製的攝影機畫進 Render Texture；先不鏡射，在 Inspector 看 RT | RT 裡是同一個畫面，不是倒影 |
| 第二步 | 用反射矩陣把攝影機翻到水面下；比較 planar 與 screen space reflection (樹頂問題) | 倒影裡的物體裡外顛倒；水面下的湖底、石頭擋在前面 |
| 第三步 | 反轉 culling；oblique near plane 切掉水面以下 | 水面還沒用到這張 RT |
| 第四步 | `SG_Lake` 取 RT：Screen Position Default + Sample Texture 2D，F_r × 倒影用新的 Add「Emission + 倒影」加進 Emission (取代 Multiply「Emission × (1 − F_r)」接 Emission 的線) | Lit 自己的反射還疊在上面，倒影亮了一倍 |
| 第五步 | Boolean Keyword `_ENVIRONMENTREFLECTIONS_OFF` 關掉 Lit 的反射；同一個 keyword 用 Keyword node 切換 planar 與 probe | 倒影平得像玻璃，不跟著波紋 |
| 第六步 | 用 n_ws 的 (x, z) 偏移倒影的 UV | 畫面上下左右邊緣被拉長 |
| 第七步 | Clamp + 邊緣附近淡出偏移量 | 每格多畫一次整個場景 |
| 第八步 | 效能旋鈕：解析度、Culling Mask、陰影與後處理、較輕的 Renderer、`cameraType` 設 Reflection | 參數散在腳本與 Material 上 |
| 第九步 | 參數搬進 `WaterSettings_Lake`；取樣的 node 收成 Sub Graph `SSG_PlanarReflection` | |

存到 `Docs/urp-water/planar-reflection.html`。

### 研究結果改變的做法

- 第五步：關掉 Lit 的反射後還剩 F_lit × `_GlossyEnvironmentColor` 這一層均勻色，大小未核實。章節先只開 keyword，「請回報」請你看低角度有沒有一層霧；有的話：
    - 首選：Lighting 視窗 Environment Reflections 的 Intensity Multiplier 改 0。副作用是整個場景用天空盒反射的物體都失去天空反射；這個場景的岸與石頭 Smoothness 低，F_lit 本來只有 0.02 左右，影響小。
    - 次選：水面 graph 的 Ambient Occlusion block 填 0。它同時去掉反射與環境光的 diffuse，深水色在背光處會變暗，要調亮 DeepColor 補。
- 第三步：`GL.invertCulling` 在 URP 下是否生效未核實。章節先用它 (舊範例與 6000.3 文件都這麼寫)，「請回報」請你確認倒影不是裡外翻；不行就改投影矩陣 x 乘 −1、shader 裡 u 改 1 − u，不需要任何 culling 設定。
- 第一步：`SubmitRenderRequest` 會為鏡射攝影機再觸發一次 `beginCameraRendering`，腳本一定要略過自己的攝影機，否則無限遞迴 (舊範例用的 `RenderSingleCamera` 不觸發，所以沒有這個問題)。
- 第四步之後，Reflection 第四步的 probe 對水面不再有作用 (keyword 開著時)，留著當「planar 關掉時的退路」：Mobile 或 WebGL 太慢時，關掉 keyword 和腳本就回到 probe。
- 若在你的 Unity 6000.3.20f1 上 `SubmitRenderRequest` 在 callback 裡仍報 "Recursive rendering is not supported in SRP"：退回 `RenderSingleCamera` 加 `#pragma warning disable CS0618`，或讓鏡射攝影機當一般的 enabled 攝影機 (depth 比主攝影機小、`targetTexture` 指向 RT，在它自己的 `beginCameraRendering` 裡更新矩陣)；後者 Scene 視窗只會看到 Game 攝影機的倒影。

### 對其他章節的影響

逐章對照 `_tree.js` 裡 Reflection 之後的章節 (`underwater-fog.html` 照你的意思不改，`official-sample.html` 照舊不動)，再加上章節編號會跟著變的較前面的頁面。行號是 `main` 目前的行號。

**章節編號 (插入第 10 章，原本第 10 章以後 +1)**

| 檔案:行 | 過時的地方 | 建議 |
| --- | --- | --- |
| `Docs/urp-water/urp-water.html:73–82` | 章節表從「第 10 章 Caustics」起的編號 | 插入「✅ 第 10 章 [Planar Reflection](planar-reflection.html)」，後面各 +1 |
| `Docs/urp-water/urp-water.html:39` | 「水面上」那列的連結只有 Reflection | 加上 Planar Reflection |
| `Docs/urp-water/caustics.html:807–808` | 「第 11 章」「第 12 章」 | 改 12、13 |
| `Docs/urp-water/fishing-bobber.html:64、82、209、998` | 「第 13 章」(Buoyancy) | 改 14 |
| `Docs/urp-water/fishing-bobber.html:1005` | 「第 16 章」兩處 (Underwater Fog) | 改 17 |
| `Docs/urp-water/gerstner-waves.html:1409` | 「第 11 章」(Official Water Sample) | 改 12 |
| `Docs/urp-water/urp-setup.html:665` | 「第 11 章」 | 改 12 |

`official-sample.html`、`underwater-fog.html` 裡沒有寫章節編號，不受影響。

**caustics.html：接 Emission 的線**

planar 那章做完，接 Emission 的會是 Add「Emission + 倒影」，不再是 Multiply「Emission × (1 − F_r)」。焦散本身插在 $C_{	ext{scene}}$ 的位置，算法不受影響。

| 檔案:行 | 過時的地方 | 建議 |
| --- | --- | --- |
| `caustics.html:112` | 「暫時取代 Multiply「Emission × (1 − F_r)」的線」 | 改成 Add「Emission + 倒影」 |
| `caustics.html:140` | 「Emission 接回 Multiply「Emission × (1 − F_r)」」，照做會把倒影弄丟 | 改成接回 Add「Emission + 倒影」 |
| `caustics.html:236–240` | 「現在接 Emission 的是 $E = (1 - F_r)\tau(1-f)C_{\text{tint}}C_{\text{scene}}$」，少了 $F_r\,C_{\text{planar}}$ | 改成「Emission 裡水下畫面的那一項是…」，並說倒影那一項不變 |
| `caustics.html:764–768` | 「合起來，接 Emission 的值變成」同上 | 同上 |
| `caustics.html:15`、`869` | 開頭「做完 Reflection」；assumes 的「Reflection (做完的湖)」 | 改成 Planar Reflection (開頭原本就在任務範圍) |
| `caustics.html:635–660`、`676–695` | `WaterSettings.cs`、`WaterBody.cs` 節錄用 `fresnelPower`、`SetFloat(FresnelPowerId, …)` 當前後文，planar 的欄位會插在它們後面 | 前後文改成 planar 新增的最後一個欄位與 `SetFloat`。只在 planar 章照第九步把參數放進設定資產時需要 |

**interactive-ripples.html：normal 接到哪裡**

| 檔案:行 | 過時的地方 | 建議 |
| --- | --- | --- |
| `interactive-ripples.html:515–518` | 「細波紋的 normal 現在接到兩個地方」；第 1 點說 Normal block 讓「天空的倒影」跟著環彎 | 第 1 點改成只管太陽的亮點；倒影改由第 2 點的 Transform 帶動。第 2 點的清單加 `SSG_PlanarReflection` (原本就在任務範圍) |
| `interactive-ripples.html:534` | 表格「Transform (接 `SSG_RefractionUV`、`SSG_Fresnel`、`SSG_SunPath` 的 NormalWS 的那個)」 | 加 `SSG_PlanarReflection` |
| `interactive-ripples.html:1136` | assumes 只列 Reflection 的接法 | 加 Planar Reflection (`SSG_PlanarReflection` 的接法) |
| `Docs/_diagram/static/impact-ripples-graph.js` | 圖上「Out → 兩個 NormalWS」，aria-label 只列 `SSG_RefractionUV` 與 `SSG_Fresnel` (原本就少了 `SSG_SunPath`) | 改成實際的接收者，含 `SSG_PlanarReflection`；要重畫圖 |
| `interactive-ripples.html:29、398、543、1028` | 「天空的倒影」 | 可改成「倒影」(現在也有湖岸與船)；選擇性 |

**較不重要 (選擇性)**

| 檔案:行 | 過時的地方 | 建議 |
| --- | --- | --- |
| `wave-height-query.html:15`、`677` | 「做完 Reflection，湖面看起來已經完整」；assumes「Reflection (做完的湖)」 | 改成 Planar Reflection，或不動 (這章和倒影無關) |
| `buoyancy.html:620` | assumes「Reflection (做完的湖)」 | 同上 |

`fishing-bobber.html` 除了章節編號，沒有和倒影相關的內容。

**underwater-fog.html (不改，只記下)**

- `UnderwaterFogFeature.AddRenderPasses` (第 288–292、636 行) 已經略過 `CameraType.Reflection`。鏡射攝影機在水面下，若 cameraType 留在 Game，Wave Height Query 會判定它在水下，倒影就被加上霧。所以 planar 章**一定要**把鏡射攝影機設成 `CameraType.Reflection`，這章才不用改。
- 第 288、310、636、829 行的說明寫「Reflection 是 Reflection Probe 烘焙用的攝影機」，planar 之後還多了鏡射攝影機；照你的意思不改。

**Unity 專案的腳本 (不在原任務清單)**

- 章節的「完整檔案」連到 `Docs/urp-water/unity/Assets/Water/Scripts/` 那份 (根目錄 `Assets/Water/Scripts/` 另有一份，兩份已經不同步)。planar 章若把參數放進設定資產，`WaterSettings.cs`、`WaterBody.cs` 要加欄位，`WaterSettingsPanel.cs` 已有 Fresnel Power 的 slider，也該加 planar 的；另外新增 `PlanarReflection.cs`。要不要在第二階段一起改，請你決定。
- `SG_Lake.shadergraph` 這裡沒辦法在 Unity 裡確認，第二階段不改。
- 順帶發現 (和 planar 無關)：「完整檔案」的連結是 `blob/main/urp-water/unity/...`，repo 根目錄沒有 `urp-water/`，實際在 `Docs/urp-water/unity/`，連結可能打不開。

### 第二階段會改的既有檔案

- 原任務範圍：`Docs/urp-water/_tree.js` 插入第 10 章；`reflection.html` 的「更準的反射」與「下一步」；`caustics.html` 開頭；`interactive-ripples.html` 約第 515–518 行補上倒影取樣的 NormalWS。
- 這次新增 (上一節的表)：`urp-water.html`、`caustics.html` (第 112、140、236–240、764–768、869 行與兩段程式節錄的前後文)、`interactive-ripples.html` (第 534、1136 行與 `impact-ripples-graph.js`)、`fishing-bobber.html`、`gerstner-waves.html`、`urp-setup.html` 的章節編號。
- 待你決定：「選擇性」的幾處、`Docs/urp-water/unity/` 的腳本。
- 不改：`underwater-fog.html`、`official-sample.html`、`SG_Lake.shadergraph`。

explainer skill 的 `SKILL.md`、`references/page/brief.md`、`scripts/check.py` 在 `RogelioKG/agent-config` 裡讀得到。

## 細節與來源

### 1. 鏡射攝影機畫進 Render Texture

**`RenderSingleCamera`**：存在，標 `[Obsolete("RenderSingleCamera is obsolete, please use RenderPipeline.SubmitRenderRequest with UniversalRenderer.SingleCameraRequest as RequestData type. #from(2023.1)")]`，沒有第二個參數 `true`，所以只是警告。註解寫它「doesn't call BeginCameraRendering and EndCameraRendering callbacks」。
來源：`GFX/Runtime/UniversalRenderPipeline.cs` 的 `RenderSingleCamera(ScriptableRenderContext, Camera)`。

**`SubmitRenderRequest` + `SingleCameraRequest`**：

- URP 支援 `StandardRequest` 與 `SingleCameraRequest` (`IsRenderRequestSupported`)；兩者都「only applicable to Base Cameras」。來源：`GFX/Runtime/UniversalRenderPipeline.cs` 的 `IsRenderRequestSupported`、`SingleCameraRequest` 類別；`DOC/script-reference/unityengine/camera/submitrenderrequest`。
- 處理流程 (`ProcessRenderRequests`)：暫時把 `camera.targetTexture` 換成 `destination`，包在 `ContextRenderingScope` 與 `CameraRenderingScope` 裡呼叫 `RenderSingleCameraInternal`，畫完還原 `targetTexture`。所以：
    - 鏡射攝影機會再觸發一次 `beginContextRendering` 與 `beginCameraRendering`，callback 一定要略過它。
    - `destination` 是 2D、mip 0 時直接畫進去，不經過 `Graphics.CopyTexture`；其他維度或 mip 才用暫存 RT 再複製 (受 `SystemInfo.copyTextureSupport` 限制)。
- 文件說請求「processed sequentially within your script」，是同步的：在主攝影機的 `beginCameraRendering` 裡呼叫，倒影在主攝影機畫水面之前就畫好。
- 官方 URP 手冊的範例是在 coroutine 的 `WaitForEndOfFrame` 後送出，沒有提到能否在 callback 內呼叫。來源：`DOC/manual/cameras/urp/multiple/user-render-requests`。
- 能否在 `beginCameraRendering` 內呼叫：官方文件沒寫。Unity 員工 AMoulin 在論壇說 6000.0.12f1 起「can now be triggered within render loop callbacks」，完整的遞迴仍被擋；StaggartCreations 回報 planar reflection 因此可用。6000.0.14f1 有人回報 D3D11 下 Scene 視窗只畫出一部分。6000.3 上的行為未核實。來源：https://discussions.unity.com/t/rendersinglecamera-is-obsolete-but-the-suggested-solution-has-error/898627?page=2
- 原生端的檢查 (`Camera.SubmitRenderRequestsInternal` → `CameraScripting::SubmitRenderRequests`) 不在 C# 原始碼裡，看不到。來源：`CSR/Runtime/Export/Camera/Camera.bindings.cs` 的 `SubmitRenderRequest`。

**Scene 視窗**：URP 的 `Render` 對非 Game 攝影機 (含 `SceneView`) 也包 `CameraRenderingScope`，所以 `beginCameraRendering` 會為 Scene 視窗攝影機觸發。腳本加 `[ExecuteAlways]` 並在 `OnEnable` 訂閱，編輯時就看得到倒影。Scene 視窗與 Game 視窗尺寸不同，Render Texture 要依攝影機各配一張 (或每次依尺寸重配)。來源：`GFX/Runtime/UniversalRenderPipeline.cs` 的 `Render(ScriptableRenderContext, List<Camera>)`。

**WebGL**：URP 原始碼裡 render request 沒有平台分支；6000.3 只支援 WebGL 2 (OpenGL ES 3.0 等級)，Render Texture 與 oblique 投影都屬基本功能。要注意的是 HDR 格式：`RGB111110Float` 在 WebGL 2 需要瀏覽器支援浮點 color buffer，要先用 `SystemInfo.IsFormatSupported` 檢查、不支援就退回 `ARGB32`。實際成本是整個場景多畫一次，WebGL 最可能是瓶頸。以上未核實 (沒有官方文件明說)。

**查證用最小片段**：

```csharp
[ExecuteAlways]
public class PlanarReflection : MonoBehaviour
{
    Camera reflCam;
    RenderTexture rt;

    void OnEnable()  => RenderPipelineManager.beginCameraRendering += OnBeginCamera;
    void OnDisable() => RenderPipelineManager.beginCameraRendering -= OnBeginCamera;

    void OnBeginCamera(ScriptableRenderContext ctx, Camera cam)
    {
        if (cam.cameraType == CameraType.Reflection || cam.cameraType == CameraType.Preview) return;
        if (cam == reflCam) return;                       // 自己會再觸發一次，不略過會無限遞迴

        UpdateReflectionCamera(cam);                       // 見第 2 題
        var req = new UniversalRenderPipeline.SingleCameraRequest { destination = rt };
        if (RenderPipeline.SupportsRenderRequest(reflCam, req))
            RenderPipeline.SubmitRenderRequest(reflCam, req);
        Shader.SetGlobalTexture("_PlanarReflectionTexture", rt);
    }
}
```

### 2. 鏡射矩陣、oblique near plane、culling 反轉

**反射矩陣**：水面是平面 $\mathbf{n}\cdot\mathbf{x} + d = 0$ ($\mathbf{n}$ 單位向量，$d = -\mathbf{n}\cdot\mathbf{p}$)，對它鏡射的矩陣

$$R = \begin{pmatrix} 1-2n_x^2 & -2n_xn_y & -2n_xn_z & -2dn_x \\ -2n_yn_x & 1-2n_y^2 & -2n_yn_z & -2dn_y \\ -2n_zn_x & -2n_zn_y & 1-2n_z^2 & -2dn_z \\ 0 & 0 & 0 & 1 \end{pmatrix}$$

鏡射攝影機 `worldToCameraMatrix = mainCam.worldToCameraMatrix * R`：世界點 $X$ 在鏡射攝影機裡的位置，等於主攝影機看 $RX$。`Camera.worldToCameraMatrix` 可寫，6000.3 仍在。舊範例 Boat Attack 的 `PlanarReflections.cs` (`CalculateReflectionMatrix`、`UpdateReflectionCamera`) 就是這樣寫，只當歷史參考。

**oblique near plane**：`public Matrix4x4 CalculateObliqueMatrix(Vector4 clipPlane)`，「Given a clip plane vector, this function returns camera's projection matrix which has this clip plane set as its near plane.」clipPlane 要是**相機空間**的平面 (用鏡射攝影機的 `worldToCameraMatrix` 轉水面的點與 normal)，再往水面上推一點 (例如 0.05) 避免接縫。來源：`DOC/script-reference/unityengine/camera/calculateobliquematrix`；`CSR/Runtime/Export/Camera/Camera.bindings.cs` 的 `CalculateObliqueMatrix`。

```csharp
Vector4 CameraSpacePlane(Camera c, Vector3 p, Vector3 n, float offset)
{
    var m = c.worldToCameraMatrix;
    var cp = m.MultiplyPoint(p + n * offset);
    var cn = m.MultiplyVector(n).normalized;
    return new Vector4(cn.x, cn.y, cn.z, -Vector3.Dot(cp, cn));
}
// reflCam.projectionMatrix = mainCam.projectionMatrix;  (先複製)
// reflCam.projectionMatrix = reflCam.CalculateObliqueMatrix(CameraSpacePlane(reflCam, waterPos, Vector3.up, 0.05f));
```

oblique 投影會改變 near / far 的深度分佈，依深度的效果 (霧、SSAO、陰影 cascade) 在鏡射攝影機裡可能不準；第 7 題本來就建議關掉陰影與後處理。這點未核實。

**culling 反轉**：

- 鏡射讓三角形的繞向反過來，不處理就會畫出背面。
- URP 6000.3 原始碼裡完全沒有 `invertCulling` / `SetInvertCulling` (全 package 搜尋)：URP 不會自己反轉，也不會重設它。
- `GL.invertCulling` 的 6000.3 文件仍寫「Major use case: rendering reflections for mirrors, water etc.」，但範例用 Built-in 的 `OnPreRender`，沒提 SRP。它是立即生效的全域狀態；`SubmitRenderRequest` 是同步的，在呼叫前設 true、呼叫後設回 false，依推論會套用到鏡射攝影機的繪製。未核實。來源：`DOC/script-reference/unityengine/gl/invertculling`。
- `CommandBuffer.SetInvertCulling(bool)` 在 6000.3 仍在 (「Add a "set invert culling" command to the buffer.」)，但要插進鏡射攝影機的 Render Graph 需要一個 Renderer Feature，對教材太重。來源：`DOC/script-reference/unityengine/rendering/commandbuffer/setinvertculling`。
- 不靠 culling 狀態的做法：鏡射攝影機的投影矩陣第一列乘 −1 (畫面左右翻)，繞向再翻一次就回到正常；水面取樣時 u 改成 1 − u。未核實，但只用到矩陣，沒有 API 依賴。

### 3. 關掉 URP Lit 自己的 environment reflection

**keyword 被讀取**：

- `GFX/ShaderLibrary/GlobalIllumination.hlsl` 的 `GlossyEnvironmentReflection` (兩個多載) 以 `#if !defined(_ENVIRONMENTREFLECTIONS_OFF)` 包住取 probe 的程式；`GlobalIllumination(...)` 呼叫它。`GFX/ShaderLibrary/Clustering.hlsl` (Forward+) 也讀它。
- Shader Graph 的 URP Lit target 不宣告這個 keyword (`GFX/Editor/ShaderGraph/Targets/UniversalLitSubTarget.cs` 搜不到)；手寫的 `Lit.shader` 才有 `#pragma shader_feature_local_fragment _ENVIRONMENTREFLECTIONS_OFF`。
- blackboard 的 keyword 會輸出在 pass 的 `$splice(GraphKeywords)`，位置在所有 include 之前 (`SGP/Editor/Generation/Templates/PassMesh.template`)；keyword 是編譯變體的 define，打開時 `GlobalIllumination.hlsl` 看得到。所以 **Boolean Keyword，Reference 填 `_ENVIRONMENTREFLECTIONS_OFF`，Definition Shader Feature、Scope Local，在 Material 上打開，有效**。實際在 Unity 編出來的結果未核實 (列進「請回報」)。

**關掉後剩下的東西**：`#else` 分支是 `irradiance = _GlossyEnvironmentColor.rgb;`，不是 0。這個值由 URP 在每台攝影機開始畫時設定：

```csharp
Color linearGlossyEnvColor = new Color(ambientSH[0, 0], ambientSH[1, 0], ambientSH[2, 0]) * RenderSettings.reflectionIntensity;
cmd.SetGlobalVector(ShaderPropertyId.glossyEnvironmentColor, glossyEnvColor);
```

來源：`GFX/Runtime/UniversalRenderPipeline.cs` 的 `SetupPerCameraShaderConstants` (由 `RenderSingleCamera(ScriptableRenderContext, UniversalCameraData)` 呼叫)。也就是 ambient probe 的 L0 (平均色) × Lighting 視窗 Environment Reflections 的 Intensity Multiplier，再經 `EnvironmentBRDF` 乘 F_lit。它是一層不分方向的均勻色，低角度最明顯；實際亮度未核實。

**替代與副作用**：

| 做法 | 效果 | 副作用 |
| --- | --- | --- |
| Lighting 視窗 Environment Reflections 的 Intensity Multiplier = 0 | 天空盒反射與上面那層均勻色都變 0 | 全場景所有用天空盒反射的物體一起失去反射；Reflection Probe 有自己的 Intensity，不受影響 (`DOC/manual/lighting-overview/lighting-reference/lighting-window`) |
| graph 的 Ambient Occlusion block = 0 | `GlobalIllumination` 最後 `return color * occlusion`，反射全關 | 環境光的 diffuse 也關掉，深水色在背光處變暗；太陽的直射不受影響 |
| MeshRenderer 的 Probes > Reflection Probes = Off | 不用 probe，改用天空盒 | **關不掉**反射，只是換來源 |
| Smoothness 調低 | F_lit 變小 | 同時改了太陽 specular 的大小與倒影清晰度，不可行 |

### 4. 在 Shader Graph 取倒影

- Screen Position 的 **Default** 模式產生 `IN.NDCPosition.xy`。URP 在 `GFX/Editor/ShaderGraph/Templates/SharedCode.template.hlsl` 由 `PixelPosition` 算出它，已依 `_ProjectionParams.x` 處理上下翻轉，再 `NDCPosition.y = 1 - NDCPosition.y`，所以 (0, 0) 在左下，和 Scene Color 用的是同一組 UV。來源：`SGP/Editor/Data/Util/ScreenSpaceType.cs` 的 `ToValueAsVariable`。
- 鏡射攝影機用相同投影、只換 view 矩陣 (第 2 題)，同一個螢幕位置在兩台攝影機裡看到的正是「水面那一點的倒影」，所以**直接用 Default 的 xy 取 Render Texture，不必翻**。URP 畫進 Render Texture 時會依平台翻投影，讓 texture 的 UV 慣例和螢幕一致。舊範例 Boat Attack 也是直接用 `screenUV` (`WaterLighting.hlsl` 的 `SampleReflections`)。實際上下有沒有顛倒列進「請回報」。
- 例外：若用第 2 題「投影矩陣 x 乘 −1」取代 culling 反轉，u 要改成 1 − u。
- 偏移的常見寫法：$\mathbf{u}_r = \mathbf{u}_0 + R_r\,(n_{\text{ws},x},\ n_{\text{ws},z})$，Boat Attack 是 `screenUV + normalWS.zx * half2(0.02, 0.15)`。本教材照 Refraction 第六步再除以深度 $d_s$，遠處的偏移才不會比近處大。
- 取用方式：graph 加一個 Texture 2D Property，Reference `_PlanarReflectionTexture`、Show In Inspector 不勾 (讀腳本 `Shader.SetGlobalTexture` 設的全域值)；Sample Texture 2D 接 Sampler State (Filter Linear、Wrap Clamp)。Material 預覽用的 Preview 攝影機被略過，看到的是預設貼圖，正常。

### 5. 偏移讓 UV 超出 [0, 1] 時的邊緣

- Clamp：超出時重複最邊緣的一排像素，畫面邊緣出現拉長的條紋；比 Repeat 好，但沒有消除。
- 限制偏移量：偏移 × 邊緣遮罩 $m = \operatorname{saturate}\big(\min(u,\ 1-u,\ v,\ 1-v)\,/\,w\big)$，$w$ 約 0.05 到 0.1：越靠邊緣偏移越小，邊緣的倒影變平滑但不會拉長。最常見、最便宜。
- 視野加大：鏡射攝影機的投影矩陣 `m00`、`m11` 乘 $1/k$ ($k > 1$，例如 1.1)，再算 oblique；取樣時 $\mathbf{u}' = (\mathbf{u} - 0.5)/k + 0.5$。偏移不超過 $(k-1)/(2k)$ 就不會出界；代價是倒影解析度降成 $1/k$、多畫一圈。
- 以上三種都沒有官方文件；是一般作法的整理 (推論)。教材用「Clamp + 邊緣淡出」，視野加大放「變化與延伸」。

**樹頂問題**：鏡射攝影機的視錐是主攝影機視錐對水面的鏡像，倒影裡該出現的東西 (包括主畫面上方被切掉的樹頂) 都在這個視錐裡，會被重畫。只要水面上「倒影的位置」在畫面內，樹頂的倒影就完整。screen space reflection 才只能從已畫好的畫面找，樹頂不在畫面上就反射不出來。planar 剩下的切邊只有上面的 UV 出界，和鏡射攝影機 far clip 以外的東西。另外鏡射攝影機要關 occlusion culling (`useOcclusionCulling = false`)：烘焙的遮擋資料是從水面上的視點算的，不適用水面下。

### 6. 鏡射攝影機的 cameraType 與 Renderer Feature 如何略過

- `CameraType` 有 `Game`、`SceneView`、`Preview`、`VR`、`Reflection`；`Camera.cameraType` 可讀可寫 (`CSR/Runtime/Export/Camera/Camera.bindings.cs`)。用 `new GameObject(..., typeof(Camera))` 建的是 `Game`。
- 設成 `Reflection` 時 URP 的差別 (`GFX/Runtime/UniversalRenderPipeline.cs`、`GFX/Runtime/FrameData/UniversalCameraData.cs`)：
    - `IsGameCamera` 為 false，`cameraData.isGameCamera` 為 false。
    - `InitializeStackedCameraData`：`isScenePreviewOrReflectionCamera`，renderScale 固定 1 (不吃 Mobile_RPAsset 的 0.8，解析度完全由 Render Texture 決定)。
    - 不做 GPU occlusion culling、不做 APV 的 cell streaming、`EmitGeometryForCamera`。
    - `isRenderPassSupportedCamera` 仍為 true。
    - `SingleCameraRequest` 路徑不檢查 cameraType，Reflection 照樣能畫。
- 略過的寫法：URP 自己的 `FullScreenPassRendererFeature.AddRenderPasses` 就是 `if (cameraType == CameraType.Preview || cameraType == CameraType.Reflection) return;`。自訂 feature 照抄。URP 的 `ScreenSpaceAmbientOcclusion.AddRenderPasses` 只略過 offscreen depth，**不略過** Reflection；本專案 `PC_Renderer` 掛著 SSAO，所以第 7 題建議另指 Renderer。
- 腳本自己的 callback 用 `cam.cameraType == CameraType.Reflection` 或 `cam == reflCam` 略過，兩者都做較穩。

### 7. 效能旋鈕

- 解析度：Render Texture 自己配，畫面的 1/2 (或 1/3、1/4)；設成 Reflection 後不受 renderScale 影響。
- Culling Mask：`reflCam.cullingMask` 排除水面所在的 layer (水面不能畫進自己的倒影，也省一份)，也可排除小物件。
- 陰影：`UniversalAdditionalCameraData.renderShadows = false` → `maxShadowDistance = 0`。
- 後處理與額外貼圖：`renderPostProcessing = false`、`requiresColorOption = CameraOverrideOption.Off`、`requiresDepthOption = CameraOverrideOption.Off`。沒有 `UniversalAdditionalCameraData` 時 URP 預設後處理關，但 depth / opaque texture 跟著 RP Asset (本專案兩個 RP Asset 都開)。
- Renderer：`SetRenderer(index)` 指 RP Asset 的 Renderer List 裡的第 index 個。本專案 `PC_RPAsset`、`Mobile_RPAsset` 各只有一個 Renderer，要在兩個 asset 的同一個 index 加一個沒有 Renderer Feature 的 Renderer。Scene 視窗攝影機一律用預設 Renderer (`GetRenderer`)，鏡射攝影機不是 SceneView，不受影響。
- 其他：`useOcclusionCulling = false` (正確性，見第 5 題)；`QualitySettings.lodBias`、`maximumLODLevel` 暫時調低 (Boat Attack 的作法)；far clip 縮短；隔幀更新。
- 來源：`GFX/Runtime/UniversalAdditionalCameraData.cs` 的 `renderShadows`、`requiresDepthOption`、`requiresColorOption`、`SetRenderer`、`renderPostProcessing`；`GFX/Runtime/UniversalRenderPipeline.cs` 的 `InitializeAdditionalCameraData`、`GetRenderer`。

### 舊範例對照 (只當歷史參考)

Boat Attack `Packages/com.verasl.water-system/Scripts/Rendering/PlanarReflections.cs` (master)：

- 用 `RenderSingleCamera`：6000.3 是 obsolete 警告。
- 在 `beginCameraRendering` 裡畫、`GL.invertCulling`：6000.3 API 仍在。
- `CalculateObliqueMatrix`、`SetRenderer(1)`、`renderShadows`、`requiresColorOption` / `requiresDepthOption`：6000.3 都還在。
- 它的鏡射攝影機 cameraType 是 Game，略過 Reflection 的判斷其實沒擋到自己；因為 `RenderSingleCamera` 不觸發 callback 才沒出事。換成 `SubmitRenderRequest` 一定要略過自己 (第 1 題)。
