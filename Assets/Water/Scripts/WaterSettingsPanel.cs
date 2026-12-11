using UnityEngine;
using UnityEngine.InputSystem;

namespace Water
{
    // 讓玩家在遊戲中調水面的面板 (IMGUI)。掛在場景任一物件上，指定要調的 WaterBody，按 toggleKey 開關。
    // 開始時複製一份設定資產給玩家改：調整不會寫回資產，Reset 回到資產上的值。
    // 只開放不會讓水面壞掉的參數；浪高的上限由波浪的陡度算出，讓陡度加總不超過 1 (超過時波峰會打結)。
    public class WaterSettingsPanel : MonoBehaviour
    {
        const int WindowId = 0x5741;
        const float ReferenceHeight = 1080f;   // 螢幕高於 1080 時等比例放大，避免高解析度下字太小
        const float WindowWidth = 360f;
        const float MaxWindowHeight = 600f;
        const float LabelWidth = 120f;
        const float ValueWidth = 40f;
        const float SwatchWidth = 48f;
        const float MaxHeightScaleCap = 3f;

        [SerializeField] WaterBody target;
        [SerializeField] bool visibleOnStart;
        [SerializeField] Key toggleKey = Key.F2;
        [SerializeField] Key lockViewKey = Key.Tab;
        [SerializeField] Behaviour[] viewControls;

        WaterSettings original;
        WaterSettings working;
        bool visible;
        bool viewLocked;
        Rect windowRect = new Rect(16f, 16f, WindowWidth, MaxWindowHeight);
        Vector2 scroll;
        float maxHeightScale;
        GUIStyle headerStyle;

        // 顏色用 HSV 調。HSV 自己存一份，不每格從 RGB 換算：飽和度或亮度調到 0 時色相會變成 0，滑桿會跳。
        Vector3 shallowHsv;
        Vector3 deepHsv;
        Vector3 foamHsv;

        void Start()
        {
            visible = visibleOnStart;
            if (target == null || target.Settings == null)
            {
                Debug.LogWarning($"{nameof(WaterSettingsPanel)}: Didn't specify a WaterBody or it doesn't have a settings asset.", this);
                enabled = false;
                return;
            }
            original = target.Settings;
            working = Instantiate(original);
            working.name = original.name + " (Runtime)";
            target.Settings = working;
            maxHeightScale = ComputeMaxHeightScale(original);
            ReadColors();
        }

        // 面板被關掉或移除時一定把視角解鎖，避免鏡頭永遠轉不動。
        void OnDisable()
        {
            SetViewLocked(false);
        }

        void OnDestroy()
        {
            if (working == null)
            {
                return;
            }
            if (target != null && target.Settings == working)
            {
                target.Settings = original;
            }
            Destroy(working);
        }

        void Update()
        {
            Keyboard keyboard = Keyboard.current;
            if (keyboard == null)
            {
                return;
            }
            if (toggleKey != Key.None && keyboard[toggleKey].wasPressedThisFrame)
            {
                visible = !visible;
            }
            if (lockViewKey != Key.None && keyboard[lockViewKey].wasPressedThisFrame)
            {
                SetViewLocked(!viewLocked);
            }
        }

        void SetViewLocked(bool locked)
        {
            viewLocked = locked;
            if (viewControls == null)
            {
                return;
            }
            foreach (Behaviour control in viewControls)
            {
                if (control != null)
                {
                    control.enabled = !locked;
                }
            }
        }

        void OnGUI()
        {
            if (!visible || working == null)
            {
                return;
            }
            headerStyle ??= new GUIStyle(GUI.skin.label) { fontStyle = FontStyle.Bold };

            float scale = Mathf.Max(1f, Screen.height / ReferenceHeight);
            GUI.matrix = Matrix4x4.Scale(new Vector3(scale, scale, 1f));
            windowRect.height = Mathf.Min(MaxWindowHeight, Screen.height / scale - 2f * windowRect.y);
            windowRect = GUILayout.Window(WindowId, windowRect, DrawWindow, "Water");
        }

        void DrawWindow(int id)
        {
            scroll = GUILayout.BeginScrollView(scroll);

            Header("Waves");
            Slider("Height Scale", ref working.heightScale, 0f, maxHeightScale);

            Header("Water");
            ColorSliders("Shallow Color", ref working.shallowColor, ref shallowHsv);
            ColorSliders("Deep Color", ref working.deepColor, ref deepHsv);
            Slider("Clarity", ref working.clarity, WaterSettings.MinClarity, 100f);

            Header("Foam");
            ColorSliders("Foam Color", ref working.foamColor, ref foamHsv);
            Slider("Foam Width", ref working.foamWidth, WaterSettings.MinFoamWidth, 2f);
            Slider("Foam Noise Scale", ref working.foamNoiseScale, 0.05f, 3f);

            Header("Surface");
            Slider("Ripple Strength", ref working.rippleStrength, 0f, 2f);
            Slider("Smoothness", ref working.smoothness, 0f, 1f);
            Slider("Refraction", ref working.refractionStrength, 0f, 1f);
            Slider("Fresnel Power", ref working.fresnelPower, WaterSettings.MinFresnelPower, 8f);

            Header("Planar Reflection");
            Toggle("Enabled", ref working.planarReflection);
            Slider("Resolution", ref working.planarResolution, WaterSettings.MinPlanarResolution, 1f);
            Slider("Distortion", ref working.planarDistortion, 0f, 0.5f);
            Slider("Edge Fade", ref working.planarEdgeFade, WaterSettings.MinPlanarEdgeFade, 0.3f);

            Header("Caustics");
            Slider("Caustic Strength", ref working.causticStrength, 0f, 15f);
            Slider("Caustic Power", ref working.causticPower, WaterSettings.MinCausticPower, 8f);

            Header("Impact Ripples");
            Slider("Ripple Slope", ref working.impactRippleSlope, 0f, 1f);
            Slider("Foam Ring Width", ref working.impactFoamWidth, 0f, 0.4f);

            GUILayout.EndScrollView();

            GUILayout.BeginHorizontal();
            if (GUILayout.Button("Reset"))
            {
                ResetToAsset();
            }
            if (GUILayout.Button("Close"))
            {
                visible = false;
            }
            GUILayout.EndHorizontal();
            if (toggleKey != Key.None)
            {
                GUILayout.Label($"Press {toggleKey} to show / hide");
            }
            if (lockViewKey != Key.None)
            {
                string state = viewLocked ? "locked" : "free";
                GUILayout.Label($"Press {lockViewKey} to lock / unlock view (now: {state})");
            }

            GUI.DragWindow(new Rect(0f, 0f, 10000f, 20f));   // 拖標題列移動視窗
        }

        void Header(string title)
        {
            GUILayout.Space(6f);
            GUILayout.Label(title, headerStyle);
        }

        // 只在玩家拖動時寫回：滑桿會把範圍外的值夾進範圍，光是顯示不該改到設定。
        static void Slider(string label, ref float value, float min, float max)
        {
            GUILayout.BeginHorizontal();
            GUILayout.Label(label, GUILayout.Width(LabelWidth));
            bool changedBefore = GUI.changed;
            GUI.changed = false;
            float next = GUILayout.HorizontalSlider(value, min, max);
            if (GUI.changed)
            {
                value = next;
            }
            GUI.changed |= changedBefore;
            GUILayout.Label(value.ToString("0.00"), GUILayout.Width(ValueWidth));
            GUILayout.EndHorizontal();
        }

        static void Toggle(string label, ref bool value)
        {
            GUILayout.BeginHorizontal();
            GUILayout.Label(label, GUILayout.Width(LabelWidth));
            value = GUILayout.Toggle(value, value ? "On" : "Off");
            GUILayout.EndHorizontal();
        }

        static void ColorSliders(string label, ref Color color, ref Vector3 hsv)
        {
            GUILayout.BeginHorizontal();
            GUILayout.Label(label);
            Rect swatch = GUILayoutUtility.GetRect(SwatchWidth, 16f, GUILayout.Width(SwatchWidth));
            Color previous = GUI.color;
            GUI.color = color;
            GUI.DrawTexture(swatch, Texture2D.whiteTexture);
            GUI.color = previous;
            GUILayout.EndHorizontal();

            Vector3 next = hsv;
            Slider("   Hue", ref next.x, 0f, 1f);
            Slider("   Saturation", ref next.y, 0f, 1f);
            Slider("   Brightness", ref next.z, 0f, 1f);
            if (next != hsv)
            {
                hsv = next;
                color = Color.HSVToRGB(hsv.x, hsv.y, hsv.z);
            }
        }

        void ResetToAsset()
        {
            JsonUtility.FromJsonOverwrite(JsonUtility.ToJson(original), working);
            ReadColors();
        }

        void ReadColors()
        {
            shallowHsv = ToHsv(working.shallowColor);
            deepHsv = ToHsv(working.deepColor);
            foamHsv = ToHsv(working.foamColor);
        }

        static Vector3 ToHsv(Color color)
        {
            Color.RGBToHSV(color, out float h, out float s, out float v);
            return new Vector3(h, s, v);
        }

        // 陡度加總 × 浪高 ≤ 1 時波峰不會打結，所以浪高最多到 1 ÷ 陡度加總。
        static float ComputeMaxHeightScale(WaterSettings settings)
        {
            float sum = 0f;
            for (int i = 0; i < WaterSettings.WaveCount; i++)
            {
                sum += settings.GetPackedWave(i).z;
            }
            return sum > 0f ? Mathf.Min(MaxHeightScaleCap, 1f / sum) : MaxHeightScaleCap;
        }
    }
}
