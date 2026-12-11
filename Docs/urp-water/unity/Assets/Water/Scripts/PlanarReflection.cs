using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace Water
{
    // 一片水一個，掛在水面物件上 (和 WaterBody 同一個物件)。
    // 每台攝影機畫之前，先用一台鏡射到水面下的攝影機把場景畫進 Render Texture，
    // 設成全域貼圖 _PlanarReflectionTexture，水面的 shader 在同一個螢幕位置取它當倒影。
    // 水面高度取物件的 Y (靜止時的水面)；開關與解析度來自 WaterBody 的設定資產。
    // 假設：水面是水平的 (物件只繞 Y 軸旋轉)。
    [ExecuteAlways]
    [RequireComponent(typeof(WaterBody))]
    public class PlanarReflection : MonoBehaviour
    {
        static readonly int ReflectionTextureId = Shader.PropertyToID("_PlanarReflectionTexture");

        const float ClipPlaneOffset = 0.05f;   // 切面比水面高 5 公分，水面附近不會露出水面下的東西

        [SerializeField] LayerMask reflectionLayers = ~(1 << 4);   // 倒影裡畫哪些 layer；預設不畫 Water (第 4 層)
        [SerializeField] int rendererIndex = -1;                   // 鏡射攝影機用 RP Asset 的 Renderer List 第幾個；-1 是預設的那個
        [SerializeField] bool showPreview;                         // Play 時在 Game 視窗左上角顯示 Game 攝影機的倒影

        WaterBody body;
        Camera mirrorCamera;
        RenderTexture preview;
        readonly Dictionary<Camera, RenderTexture> textures = new Dictionary<Camera, RenderTexture>();

        void OnEnable()
        {
            body = GetComponent<WaterBody>();
            RenderPipelineManager.beginCameraRendering += OnBeginCamera;
        }

        void OnDisable()
        {
            RenderPipelineManager.beginCameraRendering -= OnBeginCamera;
            foreach (RenderTexture rt in textures.Values)
            {
                if (rt != null)
                {
                    rt.Release();
                    DestroyImmediate(rt);
                }
            }
            textures.Clear();
            preview = null;
            if (mirrorCamera != null)
            {
                DestroyImmediate(mirrorCamera.gameObject);
                mirrorCamera = null;
            }
        }

        // URP 每畫一台攝影機之前呼叫一次 (Game、Scene 視窗、Material 預覽……)。
        void OnBeginCamera(ScriptableRenderContext context, Camera cam)
        {
            // 鏡射攝影機自己一定要略過：送出的請求會為它再觸發一次這個 callback，不略過就無限遞迴。
            // Reflection Probe 烘焙用的攝影機也是 Reflection；Material 預覽不需要倒影。
            if (cam.cameraType == CameraType.Reflection || cam.cameraType == CameraType.Preview)
            {
                return;
            }
            WaterSettings settings = body.Settings;
            if (settings == null || !settings.planarReflection)
            {
                return;
            }

            float height = transform.position.y;
            if (cam.transform.position.y <= height)
            {
                // 攝影機在水面下：鏡射攝影機會在水面上，畫出來的不是倒影。這一格不加倒影。
                Shader.SetGlobalTexture(ReflectionTextureId, Texture2D.blackTexture);
                return;
            }

            if (mirrorCamera == null)
            {
                mirrorCamera = CreateMirrorCamera();
            }
            RenderTexture rt = GetTexture(cam, settings.PlanarResolution);
            UpdateMirrorCamera(cam, height);

            var request = new UniversalRenderPipeline.SingleCameraRequest { destination = rt };
            if (!RenderPipeline.SupportsRenderRequest(mirrorCamera, request))
            {
                return;
            }
            GL.invertCulling = true;    // 鏡射讓三角形的繞向反過來，正面會被當成背面剔除
            RenderPipeline.SubmitRenderRequest(mirrorCamera, request);   // 同步：回來時已經畫好
            GL.invertCulling = false;

            Shader.SetGlobalTexture(ReflectionTextureId, rt);
            if (cam.cameraType == CameraType.Game)
            {
                preview = rt;
            }
        }

        Camera CreateMirrorCamera()
        {
            var go = new GameObject("PlanarReflectionCamera", typeof(Camera), typeof(UniversalAdditionalCameraData));
            go.hideFlags = HideFlags.HideAndDontSave;   // 不出現在 Hierarchy、不存進 Scene
            Camera c = go.GetComponent<Camera>();
            c.enabled = false;                          // 不自己每格畫，只在送出請求時畫
            c.cameraType = CameraType.Reflection;       // URP 當成倒影用的攝影機：renderScale 固定 1、Renderer Feature 可以據此略過
            c.useOcclusionCulling = false;              // 烘焙的遮擋資料是從水面上的視點算的，不適用水面下

            // 倒影不需要的東西都關掉 (第八步)。
            var data = go.GetComponent<UniversalAdditionalCameraData>();
            data.renderShadows = false;
            data.renderPostProcessing = false;          // 後處理留給主攝影機做一次，倒影不能先被 tone mapping 一次
            data.requiresColorOption = CameraOverrideOption.Off;
            data.requiresDepthOption = CameraOverrideOption.Off;
            if (rendererIndex >= 0)
            {
                data.SetRenderer(rendererIndex);
            }
            return c;
        }

        // 每台攝影機各一張：Scene 視窗和 Game 視窗大小不同，共用一張會每格重配。
        RenderTexture GetTexture(Camera cam, float scale)
        {
            int width = Mathf.Max(1, Mathf.RoundToInt(cam.pixelWidth * scale));
            int height = Mathf.Max(1, Mathf.RoundToInt(cam.pixelHeight * scale));
            textures.TryGetValue(cam, out RenderTexture rt);
            if (rt != null && rt.width == width && rt.height == height)
            {
                return rt;
            }
            if (rt != null)
            {
                rt.Release();
                DestroyImmediate(rt);
            }
            RenderTextureFormat format = SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.DefaultHDR)
                ? RenderTextureFormat.DefaultHDR
                : RenderTextureFormat.Default;
            rt = new RenderTexture(width, height, 24, format)
            {
                name = "PlanarReflection " + cam.name,
                hideFlags = HideFlags.HideAndDontSave,
                wrapMode = TextureWrapMode.Clamp,   // UV 超出 0 到 1 時取最邊緣的像素，不繞到另一邊
            };
            textures[cam] = rt;
            return rt;
        }

        void UpdateMirrorCamera(Camera cam, float height)
        {
            Camera c = mirrorCamera;
            c.clearFlags = cam.clearFlags;
            c.backgroundColor = cam.backgroundColor;
            c.cullingMask = cam.cullingMask & reflectionLayers;
            c.nearClipPlane = cam.nearClipPlane;
            c.farClipPlane = cam.farClipPlane;
            c.fieldOfView = cam.fieldOfView;
            c.allowHDR = cam.allowHDR;

            // 鏡射：(x, y, z) → (x, 2h − y, z)。
            Matrix4x4 mirror = Matrix4x4.identity;
            mirror.m11 = -1f;
            mirror.m13 = 2f * height;

            // 位置給 shader 算視線用；實際怎麼看由 worldToCameraMatrix 決定 (設了之後不再跟著 Transform)。
            Vector3 forward = cam.transform.forward;
            c.transform.SetPositionAndRotation(
                mirror.MultiplyPoint(cam.transform.position),
                Quaternion.LookRotation(new Vector3(forward.x, -forward.y, forward.z)));
            c.worldToCameraMatrix = cam.worldToCameraMatrix * mirror;

            // near plane 換成水面：水面以下的東西不畫。
            c.projectionMatrix = cam.projectionMatrix;
            c.projectionMatrix = c.CalculateObliqueMatrix(CameraSpacePlane(c, height + ClipPlaneOffset));
        }

        // 高度 y 的水平面換到 c 的 camera space，排成 (法線, 距離)：CalculateObliqueMatrix 要的格式。
        static Vector4 CameraSpacePlane(Camera c, float y)
        {
            Matrix4x4 view = c.worldToCameraMatrix;
            Vector3 point = view.MultiplyPoint(new Vector3(0f, y, 0f));
            Vector3 normal = view.MultiplyVector(Vector3.up).normalized;
            return new Vector4(normal.x, normal.y, normal.z, -Vector3.Dot(point, normal));
        }

        void OnGUI()
        {
            if (showPreview && preview != null)
            {
                GUI.DrawTexture(new Rect(10, 10, 320, 180), preview, ScaleMode.ScaleToFit, false);
            }
        }
    }
}
