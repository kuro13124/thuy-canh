using UnityEngine;

namespace ThuyCanh.Preview
{
    [RequireComponent(typeof(CharacterController))]
    public sealed class PreviewWalk : MonoBehaviour
    {
        [SerializeField] private Transform eyes;

        private CharacterController controller;
        private int moveFinger = -1;
        private int lookFinger = -1;
        private Vector2 moveOrigin;
        private Vector2 stick;
        private float yaw;
        private float pitch = 2f;
        private float sampleTime;
        private int sampleFrames;
        private int fps;
        private int frameLimit = 30;
        private GUIStyle readout;

        private void Awake()
        {
            controller = GetComponent<CharacterController>();
            yaw = transform.eulerAngles.y;
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = frameLimit;
        }

        private void Update()
        {
            ReadTouch();
            Vector2 move = stick;
            if (!Application.isMobilePlatform)
            {
                move = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
                if (Input.GetMouseButton(1))
                {
                    yaw += Input.GetAxis("Mouse X") * 3f;
                    pitch -= Input.GetAxis("Mouse Y") * 3f;
                }
            }

            transform.rotation = Quaternion.Euler(0f, yaw, 0f);
            pitch = Mathf.Clamp(pitch, -68f, 69f);
            eyes.localRotation = Quaternion.Euler(pitch, 0f, 0f);
            move = Vector2.ClampMagnitude(move, 1f);
            controller.SimpleMove((transform.right * move.x + transform.forward * move.y) * 2.55f);

            sampleTime += Time.unscaledDeltaTime;
            sampleFrames++;
            if (sampleTime >= 1f)
            {
                fps = Mathf.RoundToInt(sampleFrames / sampleTime);
                sampleTime = 0f;
                sampleFrames = 0;
            }
        }

        private void ReadTouch()
        {
            float reach = Screen.height * .14f;
            float scale = 75f / Screen.height;
            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch touch = Input.GetTouch(i);
                if (touch.phase == TouchPhase.Began)
                {
                    if (touch.position.x < Screen.width * .42f && touch.position.y < Screen.height * .59f && moveFinger < 0)
                    {
                        moveFinger = touch.fingerId;
                        moveOrigin = touch.position;
                    }
                    else if (lookFinger < 0 && touch.position.y < Screen.height * .89f)
                    {
                        lookFinger = touch.fingerId;
                    }
                }

                bool released = touch.phase is TouchPhase.Ended or TouchPhase.Canceled;
                if (touch.fingerId == moveFinger)
                {
                    stick = released ? Vector2.zero : Vector2.ClampMagnitude((touch.position - moveOrigin) / reach, 1f);
                    if (released) moveFinger = -1;
                }
                else if (touch.fingerId == lookFinger)
                {
                    if (released) lookFinger = -1;
                    else if (touch.phase == TouchPhase.Moved)
                    {
                        yaw += touch.deltaPosition.x * scale;
                        pitch -= touch.deltaPosition.y * scale;
                    }
                }
            }
        }

        private void OnApplicationFocus(bool focused)
        {
            if (focused) return;
            moveFinger = lookFinger = -1;
            stick = Vector2.zero;
        }

        private void OnGUI()
        {
            float scale = Mathf.Max(.6f, Screen.height / 540f);
            Matrix4x4 original = GUI.matrix;
            GUI.matrix = Matrix4x4.Scale(new Vector3(scale, scale, 1f));
            float width = Screen.width / scale;
            float height = Screen.height / scale;
            readout ??= new GUIStyle(GUI.skin.label) { fontSize = 18, alignment = TextAnchor.MiddleLeft };
            GUI.Label(new Rect(22, 13, 280, 32), $"Thủy Cảnh   ·   {fps} FPS", readout);
            if (GUI.Button(new Rect(width - 126, 16, 105, 33), $"Giới hạn {frameLimit}"))
            {
                frameLimit = frameLimit == 30 ? 60 : 30;
                Application.targetFrameRate = frameLimit;
            }

            if (Application.isMobilePlatform)
            {
                Vector2 center = moveFinger < 0
                    ? new Vector2(87f, height - 89f)
                    : new Vector2(moveOrigin.x / scale, height - moveOrigin.y / scale);
                GUI.Box(new Rect(center.x - 53, center.y - 53, 106, 106), GUIContent.none);
                Vector2 knob = center + new Vector2(stick.x, -stick.y) * 33f;
                GUI.Box(new Rect(knob.x - 20, knob.y - 20, 40, 40), GUIContent.none);
                GUI.Label(new Rect(width - 160, height - 49, 150, 26), "Vuốt để nhìn", readout);
            }
            else
            {
                GUI.Label(new Rect(22, height - 49, 370, 26), "WASD để đi · Giữ chuột phải để nhìn", readout);
            }
            GUI.matrix = original;
        }
    }
}
