using UnityEngine;

namespace ThuyCanh.Preview
{
    public sealed class PreviewSwimmers : MonoBehaviour
    {
        [SerializeField] private Transform[] fish;
        [SerializeField] private float seed;

        public void Arrange(Transform[] models, float phase)
        {
            fish = models;
            seed = phase;
        }

        private void LateUpdate()
        {
            float time = Time.time * .75f + seed;
            for (int i = 0; i < fish.Length; i++)
            {
                float phase = time + i * .65f;
                float x = Mathf.Sin(phase) * .185f;
                float z = Mathf.Cos(phase) * .089f;
                float y = Mathf.Sin(phase * 1.7f + i) * .043f + (i % 2) * .052f;
                Transform model = fish[i];
                model.localPosition = new Vector3(x, y, z);
                float yaw = Mathf.Atan2(-Mathf.Sin(phase) * .089f, -Mathf.Cos(phase) * .185f) * Mathf.Rad2Deg;
                model.localRotation = Quaternion.Euler(0f, yaw, Mathf.Sin(phase * 1.5f) * 3f);
            }
        }
    }
}
