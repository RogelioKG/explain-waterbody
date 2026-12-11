using UnityEngine;

public class LightRotator : MonoBehaviour
{
    public float degreesPerSecond = 2f;

    public Vector3 axis = Vector3.forward;

    void Update()
    {
        transform.Rotate(axis, degreesPerSecond * Time.deltaTime, Space.World);
    }
}
