using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;

/// <summary>
/// Simple fish AI: wanders randomly inside a swim area, avoids terrain and obstacles,
/// dashes at random intervals, and exposes Struggle() for external callers.
/// Animations are played directly through Playables, so no Animator Controller is needed
/// (leave the Animator's Controller set to None).
/// </summary>
[RequireComponent(typeof(Animator))]
public class FishAI : MonoBehaviour
{
    public enum ForwardAxis { PositiveX, NegativeX, PositiveZ, NegativeZ }
    enum State { Wander, Dash, Struggle }

    [Header("Animation")]
    public AnimationClip swimClip;
    public AnimationClip dashClip;
    public AnimationClip struggleClip;
    [Tooltip("Cross-fade duration between animations, in seconds")]
    public float crossFadeTime = 0.25f;
    [Tooltip("Swim animation playback speed at zero speed and at cruise speed")]
    public Vector2 swimAnimSpeedRange = new Vector2(0.6f, 1.2f);

    [Header("Model")]
    [Tooltip("Local axis the fish's head points along. Flip it if the fish swims backwards")]
    public ForwardAxis modelForward = ForwardAxis.PositiveX;

    [Header("Swim Area")]
    [Tooltip("Use the position at game start as the center of the swim area")]
    public bool useStartPositionAsCenter = true;
    public Vector3 areaCenter;
    [Tooltip("Horizontal radius of the swim area")]
    public float areaRadius = 15f;
    [Tooltip("Water surface height; read automatically from an object named WaterSurface")]
    public float waterSurfaceY = 0f;
    public bool autoFindWaterSurface = true;
    [Tooltip("Minimum depth below the water surface")]
    public float minDepthBelowSurface = 0.8f;
    [Tooltip("Minimum height above the lake bottom")]
    public float minHeightAboveBottom = 0.6f;

    [Header("Wander")]
    public float cruiseSpeed = 1.2f;
    public float acceleration = 2f;
    [Tooltip("Maximum turn rate in degrees per second")]
    public float turnSpeed = 90f;
    public float maxPitch = 25f;
    public float maxBank = 20f;
    public float arriveDistance = 1f;
    [Tooltip("Pick a new target if the current one is not reached in this many seconds")]
    public float targetTimeout = 12f;

    [Header("Obstacle Avoidance")]
    public LayerMask obstacleMask = ~0;
    public float avoidDistance = 2.5f;
    public float probeRadius = 0.3f;

    [Header("Dash (random)")]
    [Tooltip("Random interval between dashes, in seconds")]
    public Vector2 dashInterval = new Vector2(8f, 20f);
    public float dashSpeed = 6f;
    public float dashAcceleration = 25f;
    public float dashTurnSpeed = 360f;

    State state = State.Wander;
    Animator animator;
    PlayableGraph graph;
    AnimationMixerPlayable mixer;
    readonly AnimationClipPlayable[] clipPlayables = new AnimationClipPlayable[3];
    readonly float[] weights = new float[3];
    int activeClip;

    Vector3 heading;
    Vector3 target;
    float speed;
    float bank;
    float targetPickedTime;
    float nextDashTime;
    float stateEndTime;
    Quaternion axisOffset;
    readonly RaycastHit[] hits = new RaycastHit[8];

    const int SwimIndex = 0, DashIndex = 1, StruggleIndex = 2;

    // ---------- Lifecycle ----------

    void Awake()
    {
        animator = GetComponent<Animator>();
        axisOffset = Quaternion.Inverse(Quaternion.LookRotation(LocalForwardVector()));
    }

    void Start()
    {
        if (useStartPositionAsCenter) areaCenter = transform.position;
        if (autoFindWaterSurface)
        {
            var water = GameObject.Find("WaterSurface");
            if (water) waterSurfaceY = water.transform.position.y;
        }

        heading = transform.rotation * LocalForwardVector();
        heading = FlattenPitch(heading);

        BuildGraph();
        EnterWander();
    }

    void OnDestroy()
    {
        if (graph.IsValid()) graph.Destroy();
    }

    void Update()
    {
        float dt = Time.deltaTime;
        if (dt <= 0f) return;

        switch (state)
        {
            case State.Wander: UpdateWander(dt); break;
            case State.Dash: UpdateDash(dt); break;
            case State.Struggle: UpdateStruggle(dt); break;
        }

        UpdateAnimationWeights(dt);
    }

    // ---------- States ----------

    void EnterWander()
    {
        state = State.Wander;
        PickTarget(heading);
        ScheduleNextDash();
        PlayClip(SwimIndex);
    }

    void ScheduleNextDash()
    {
        nextDashTime = Time.time + Random.Range(dashInterval.x, dashInterval.y);
    }

    void UpdateWander(float dt)
    {
        if (Time.time >= nextDashTime) { EnterDash(); return; }

        Vector3 toTarget = target - transform.position;
        if (toTarget.magnitude < arriveDistance || Time.time - targetPickedTime > targetTimeout)
        {
            PickTarget(heading);
            toTarget = target - transform.position;
        }

        float desiredSpeed = cruiseSpeed;
        // Slow down a little when approaching the target
        desiredSpeed *= Mathf.Clamp(toTarget.magnitude / (arriveDistance * 3f), 0.4f, 1f);
        speed = Mathf.MoveTowards(speed, desiredSpeed, acceleration * dt);

        Steer(toTarget.normalized, turnSpeed, dt);
        Move(dt);

        if (clipPlayables[SwimIndex].IsValid())
        {
            float t = cruiseSpeed > 0f ? speed / cruiseSpeed : 1f;
            clipPlayables[SwimIndex].SetSpeed(Mathf.Lerp(swimAnimSpeedRange.x, swimAnimSpeedRange.y, t));
        }
    }

    void EnterDash()
    {
        state = State.Dash;

        // Turn sharply 45-135 degrees to the left or right and burst away
        float angle = Random.Range(45f, 135f) * (Random.value < 0.5f ? -1f : 1f);
        Vector3 dir = Quaternion.AngleAxis(angle, Vector3.up) * FlattenPitch(heading);
        PickTarget(dir, minDistance: dashSpeed);

        float duration = dashClip ? dashClip.length : 0.8f;
        stateEndTime = Time.time + duration;
        PlayClip(DashIndex, restart: true);
    }

    void UpdateDash(float dt)
    {
        float remaining = stateEndTime - Time.time;
        if (remaining <= 0f) { EnterWander(); return; }

        // Ease off near the end of the dash to blend back into cruising
        float desiredSpeed = remaining < 0.3f ? cruiseSpeed : dashSpeed;
        speed = Mathf.MoveTowards(speed, desiredSpeed, dashAcceleration * dt);

        Steer((target - transform.position).normalized, dashTurnSpeed, dt);
        Move(dt);
    }

    void UpdateStruggle(float dt)
    {
        if (Time.time >= stateEndTime) { EnterWander(); return; }

        speed = Mathf.MoveTowards(speed, 0f, dashAcceleration * dt);
        bank = Mathf.MoveTowards(bank, 0f, 60f * dt);
        Move(dt);
    }

    // ---------- Public API ----------

    /// <summary>Start struggling in place (plays Anim_Struggle). duration &lt;= 0 means until StopStruggle() is called.</summary>
    public void Struggle(float duration = -1f)
    {
        state = State.Struggle;
        stateEndTime = duration > 0f ? Time.time + duration : float.PositiveInfinity;
        PlayClip(StruggleIndex);
    }

    public void StopStruggle()
    {
        if (state == State.Struggle) EnterWander();
    }

    public bool IsStruggling => state == State.Struggle;

    [ContextMenu("Test/Struggle 3s")]
    void TestStruggle() { if (Application.isPlaying) Struggle(3f); }

    [ContextMenu("Test/Dash Now")]
    void TestDash() { if (Application.isPlaying) EnterDash(); }

    // ---------- Movement ----------

    void Steer(Vector3 desired, float turnRateDeg, float dt)
    {
        Vector3 pos = transform.position;

        // 1. Obstacle avoidance: probe ahead; on a hit, slide along the surface and retarget
        float probe = Mathf.Max(avoidDistance, speed * 0.6f);
        if (CastSelfIgnoring(pos, heading, probe, out RaycastHit hit))
        {
            Vector3 away = Vector3.ProjectOnPlane(heading, hit.normal).normalized + hit.normal * 0.6f;
            desired = away.normalized;
            if (hit.distance < probe * 0.5f) PickTarget(desired);
        }

        // 2. Depth limits: steer down near the surface, up near the bottom
        if (GetDepthBand(pos, out float minY, out float maxY))
        {
            const float margin = 0.5f;
            if (pos.y > maxY - margin) desired.y = Mathf.Min(desired.y, -0.35f);
            else if (pos.y < minY + margin) desired.y = Mathf.Max(desired.y, 0.35f);
        }

        // 3. Head back toward the center when outside the swim area
        Vector3 fromCenter = pos - areaCenter; fromCenter.y = 0f;
        if (fromCenter.magnitude > areaRadius)
        {
            desired = Vector3.Lerp(desired, -fromCenter.normalized, 0.7f);
            if (state == State.Wander && Vector3.Dot(target - areaCenter, fromCenter) > 0f) PickTarget(-fromCenter);
        }

        if (desired.sqrMagnitude < 1e-4f) desired = heading;
        desired.Normalize();

        Vector3 oldFlat = FlattenPitch(heading);
        heading = Vector3.RotateTowards(heading, desired, turnRateDeg * Mathf.Deg2Rad * dt, 0f);
        heading = ClampPitch(heading, oldFlat);

        // Bank slightly into turns
        float yawRate = Vector3.SignedAngle(oldFlat, FlattenPitch(heading), Vector3.up) / dt;
        float targetBank = Mathf.Clamp(-yawRate * 0.25f, -maxBank, maxBank);
        bank = Mathf.Lerp(bank, targetBank, 1f - Mathf.Exp(-5f * dt));
    }

    void Move(float dt)
    {
        Vector3 pos = transform.position + heading * speed * dt;

        // Hard clamp between the water surface and the lake bottom
        if (GetDepthBand(pos, out float minY, out float maxY))
            pos.y = Mathf.Clamp(pos.y, minY, maxY);
        else
            pos.y = Mathf.Min(pos.y, waterSurfaceY - minDepthBelowSurface);

        transform.SetPositionAndRotation(pos,
            Quaternion.LookRotation(heading) * Quaternion.Euler(0f, 0f, bank) * axisOffset);
    }

    /// <summary>Pick a valid random point inside the swim area, favoring preferredDir when it is non-zero.</summary>
    void PickTarget(Vector3 preferredDir, float minDistance = 2f)
    {
        Vector3 pos = transform.position;
        Vector3 pref = FlattenPitch(preferredDir);

        for (int i = 0; i < 20; i++)
        {
            Vector2 r = Random.insideUnitCircle * areaRadius;
            Vector3 candidate = new Vector3(areaCenter.x + r.x, 0f, areaCenter.z + r.y);

            Vector3 flatOffset = candidate - new Vector3(pos.x, 0f, pos.z);
            if (flatOffset.magnitude < minDistance) continue;
            // For the first 12 tries, only accept points roughly in the preferred direction
            if (i < 12 && pref.sqrMagnitude > 0f && Vector3.Dot(flatOffset.normalized, pref) < 0.3f) continue;

            if (!GetDepthBand(candidate, out float minY, out float maxY)) continue;
            candidate.y = Random.Range(minY, maxY);

            target = candidate;
            targetPickedTime = Time.time;
            return;
        }

        // Fall back to the area center
        target = areaCenter;
        target.y = Mathf.Min(areaCenter.y, waterSurfaceY - minDepthBelowSurface);
        targetPickedTime = Time.time;
    }

    /// <summary>Swimmable height range at an XZ position; returns false where the water is too shallow (or a rock breaks the surface).</summary>
    bool GetDepthBand(Vector3 p, out float minY, out float maxY)
    {
        maxY = waterSurfaceY - minDepthBelowSurface;
        float bottom = float.NegativeInfinity;

        var terrain = Terrain.activeTerrain;
        if (terrain) bottom = terrain.SampleHeight(p) + terrain.transform.position.y;

        Vector3 origin = new Vector3(p.x, waterSurfaceY + 5f, p.z);
        if (CastSelfIgnoring(origin, Vector3.down, 200f, out RaycastHit hit, radius: 0f))
            bottom = Mathf.Max(bottom, hit.point.y);

        minY = bottom + minHeightAboveBottom;
        return maxY - minY >= 0.2f;
    }

    bool CastSelfIgnoring(Vector3 origin, Vector3 dir, float distance, out RaycastHit best, float radius = -1f)
    {
        if (radius < 0f) radius = probeRadius;
        int count = radius > 0f
            ? Physics.SphereCastNonAlloc(origin, radius, dir, hits, distance, obstacleMask, QueryTriggerInteraction.Ignore)
            : Physics.RaycastNonAlloc(origin, dir, hits, distance, obstacleMask, QueryTriggerInteraction.Ignore);

        best = default;
        float bestDist = float.PositiveInfinity;
        for (int i = 0; i < count; i++)
        {
            if (hits[i].transform.IsChildOf(transform)) continue;
            if (hits[i].distance <= 0f && hits[i].point == Vector3.zero) continue; // started inside a collider
            if (hits[i].distance < bestDist) { bestDist = hits[i].distance; best = hits[i]; }
        }
        return bestDist < float.PositiveInfinity;
    }

    // ---------- Animation (Playables) ----------

    void BuildGraph()
    {
        graph = PlayableGraph.Create(name + "_FishAI");
        graph.SetTimeUpdateMode(DirectorUpdateMode.GameTime);

        var output = AnimationPlayableOutput.Create(graph, "Animation", animator);
        mixer = AnimationMixerPlayable.Create(graph, 3);
        output.SetSourcePlayable(mixer);

        AnimationClip[] clips = { swimClip, dashClip, struggleClip };
        for (int i = 0; i < 3; i++)
        {
            if (!clips[i]) continue;
            clipPlayables[i] = AnimationClipPlayable.Create(graph, clips[i]);
            graph.Connect(clipPlayables[i], 0, mixer, i);
        }

        graph.Play();
    }

    void PlayClip(int index, bool restart = false)
    {
        activeClip = index;
        if (restart && clipPlayables[index].IsValid())
        {
            clipPlayables[index].SetTime(0);
            clipPlayables[index].SetTime(0); // set twice to clear the previous frame's delta and avoid a pop
        }
    }

    void UpdateAnimationWeights(float dt)
    {
        if (!mixer.IsValid()) return;
        float step = crossFadeTime > 0f ? dt / crossFadeTime : 1f;

        float total = 0f;
        for (int i = 0; i < 3; i++)
        {
            float goal = i == activeClip && clipPlayables[i].IsValid() ? 1f : 0f;
            weights[i] = Mathf.MoveTowards(weights[i], goal, step);
            total += weights[i];
        }
        for (int i = 0; i < 3; i++)
            mixer.SetInputWeight(i, total > 0f ? weights[i] / total : 0f);
    }

    // ---------- Helpers ----------

    Vector3 LocalForwardVector()
    {
        switch (modelForward)
        {
            case ForwardAxis.NegativeX: return Vector3.left;
            case ForwardAxis.PositiveZ: return Vector3.forward;
            case ForwardAxis.NegativeZ: return Vector3.back;
            default: return Vector3.right;
        }
    }

    static Vector3 FlattenPitch(Vector3 v)
    {
        v.y = 0f;
        return v.sqrMagnitude > 1e-6f ? v.normalized : Vector3.forward;
    }

    Vector3 ClampPitch(Vector3 dir, Vector3 fallbackFlat)
    {
        Vector3 flat = new Vector3(dir.x, 0f, dir.z);
        if (flat.sqrMagnitude < 1e-6f) flat = fallbackFlat;
        flat.Normalize();
        float pitch = Mathf.Atan2(dir.y, new Vector2(dir.x, dir.z).magnitude) * Mathf.Rad2Deg;
        pitch = Mathf.Clamp(pitch, -maxPitch, maxPitch) * Mathf.Deg2Rad;
        return (flat * Mathf.Cos(pitch) + Vector3.up * Mathf.Sin(pitch)).normalized;
    }

    // ---------- Editor ----------

#if UNITY_EDITOR
    void Reset() => AutoAssignClips();

    [ContextMenu("Auto Assign Clips")]
    void AutoAssignClips()
    {
        var anim = GetComponent<Animator>();
        string path = anim && anim.avatar ? UnityEditor.AssetDatabase.GetAssetPath(anim.avatar) : null;
        if (string.IsNullOrEmpty(path)) return;

        foreach (var obj in UnityEditor.AssetDatabase.LoadAllAssetsAtPath(path))
        {
            if (!(obj is AnimationClip clip) || clip.name.StartsWith("__preview__")) continue;
            if (clip.name.Contains("Swim")) swimClip = clip;
            else if (clip.name.Contains("Dash")) dashClip = clip;
            else if (clip.name.Contains("Strug")) struggleClip = clip;
        }
        UnityEditor.EditorUtility.SetDirty(this);
    }

    void OnDrawGizmosSelected()
    {
        Vector3 c = Application.isPlaying || !useStartPositionAsCenter ? areaCenter : transform.position;
        Gizmos.color = new Color(0.2f, 0.8f, 1f, 0.8f);
        const int seg = 48;
        for (int i = 0; i < seg; i++)
        {
            float a0 = i * Mathf.PI * 2f / seg, a1 = (i + 1) * Mathf.PI * 2f / seg;
            Gizmos.DrawLine(c + new Vector3(Mathf.Cos(a0), 0f, Mathf.Sin(a0)) * areaRadius,
                            c + new Vector3(Mathf.Cos(a1), 0f, Mathf.Sin(a1)) * areaRadius);
        }

        if (Application.isPlaying)
        {
            Gizmos.color = state == State.Dash ? Color.red : Color.yellow;
            Gizmos.DrawLine(transform.position, target);
            Gizmos.DrawWireSphere(target, 0.3f);
        }
    }
#endif
}
