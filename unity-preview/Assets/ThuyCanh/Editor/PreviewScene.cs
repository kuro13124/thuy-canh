using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace ThuyCanh.Preview
{
    public static class PreviewScene
    {
        private const string Root = "Assets/ThuyCanh";
        private const string ScenePath = Root + "/TiemCa.unity";
        private const string Materials = Root + "/Materials";

        private static readonly string[] Species =
        {
            "nachat_oranda", "nachat_neon", "nachat_miyuki", "nachat_guppy", "nachat_ryukin", "nachat_platy"
        };

        private static readonly string[] FishNames =
        {
            "Cá vàng Oranda", "Cá neon", "Medaka Miyuki", "Cá bảy màu", "Cá vàng Ryukin", "Cá mún"
        };

        [MenuItem("Thủy Cảnh/Dựng cảnh tiệm cá")]
        public static void Generate()
        {
            var pipeline = AssetDatabase.LoadAssetAtPath<RenderPipelineAsset>("Assets/Settings/Mobile_RPAsset.asset");
            if (!pipeline) throw new InvalidOperationException("Thiếu URP Mobile Render Pipeline Asset.");
            GraphicsSettings.defaultRenderPipeline = pipeline;
            QualitySettings.renderPipeline = pipeline;
            var rendering = new SerializedObject(pipeline);
            rendering.FindProperty("m_MSAA").intValue = 2;
            rendering.FindProperty("m_ShadowDistance").floatValue = 25f;
            rendering.ApplyModifiedPropertiesWithoutUndo();
            QualitySettings.vSyncCount = 0;
            Directory.CreateDirectory(Materials);
            AssetDatabase.Refresh();
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var asphalt = Material("Nhựa đường", 0x77746d, .19f, "asphalt", true, 4f);
            var pavers = Material("Vỉa hè", 0xb7aba0, .16f, "pavers", true, 2f);
            var stucco = Material("Tường vữa", 0xd7cdc1, .19f, "stucco", true, 3f);
            var floor = Material("Nền terrazzo", 0xb7aa97, .34f, "terrazzo", true, 3f);
            var metal = Material("Thép sơn", 0x33484a, .39f, "metal", true, 1f, .24f);
            var pale = Material("Mái hiên sáng", 0xe6ddc7, .24f);
            var green = Material("Mái hiên xanh", 0x467363, .27f);
            var white = Material("Vạch đường", 0xe1d6bf, .17f);
            var sand = Material("Cát hồ", 0xa8967d, .14f, "soil", true);
            var wood = Material("Gỗ quầy", 0x795d48, .26f, "wood");
            var aquariumGlass = Material("Kính hồ", 0xb0d9cf, .84f, alpha: .12f);
            var windows = Material("Kính mặt tiền", 0xc1dbd6, .90f, alpha: .16f);
            var water = Material("Mặt nước", 0x79b6ba, .88f, alpha: .24f);
            var seam = Material("Mép kính", 0x86a99e, .52f);
            var backdrop = Material("Nền thủy sinh", 0xbbcbd0, .22f, "aquarium");
            var tube = Material("Ống sủi", 0x627a76, .27f);
            var shelfLamp = Material("Vạch đèn hồ", 0xe6fff2, .2f, emissive: true);

            var street = new GameObject("Đường và mặt tiền").transform;
            Box(street, "Lòng đường", new Vector3(0, -.14f, -5.3f), new Vector3(32, .22f, 7.8f), asphalt, true);
            Box(street, "Vỉa hè", new Vector3(0, -.09f, -.76f), new Vector3(32, .18f, 2.0f), pavers, true);
            Box(street, "Vỉa hè đối diện", new Vector3(0, -.09f, -10.1f), new Vector3(32, .18f, 2.1f), pavers, true);
            for (int n = 0; n < 9; n++)
                Box(street, "Vạch sang đường", new Vector3(0, -.023f, -1.98f - n * .79f), new Vector3(2.05f, .012f, .39f), white);
            Box(street, "Nền tiệm", new Vector3(0, -.065f, 5.60f), new Vector3(9.6f, .13f, 11.2f), floor, true);

            var shop = new GameObject("Tiệm cá Thủy Cảnh").transform;
            foreach (float x in new[] {-4.72f, 4.72f})
                Box(shop, "Tường bên", new Vector3(x, 1.57f, 5.58f), new Vector3(.18f, 3.15f, 11.18f), stucco, true);
            Box(shop, "Tường cuối", new Vector3(0, 1.57f, 11.19f), new Vector3(9.65f, 3.15f, .15f), stucco, true);
            Box(shop, "Trần", new Vector3(0, 3.22f, 5.57f), new Vector3(9.64f, .17f, 11.27f), pale);
            Box(shop, "Đà mặt tiền", new Vector3(0, 2.98f, 0), new Vector3(9.6f, .44f, .24f), green);
            var signboard = Box(shop, "Bảng hiệu sơn", new Vector3(0, 3.53f, -.16f), new Vector3(6.8f, 1.35f, .14f),
                Material("Bảng hiệu", 0xffffff, .48f, "fascia"));
            signboard.transform.localRotation = Quaternion.Euler(0, 0, 180);
            for (int i = 0; i < 24; i++)
            {
                var awning = Box(shop, "Tấm mái hiên", new Vector3((i - 11.5f) * .29f, 2.65f, -.66f),
                    new Vector3(.292f, .052f, 1.30f), i % 2 == 0 ? green : pale);
                awning.transform.localRotation = Quaternion.Euler(-8, 0, 0);
            }

            foreach (int side in new[] {-1, 1})
            {
                float sign = side;
                Box(shop, "Chân cửa sổ", new Vector3(sign * 2.65f, .39f, 0), new Vector3(2.84f, .78f, .18f), green, true);
                Box(shop, "Kính mặt tiền", new Vector3(sign * 2.65f, 1.77f, 0), new Vector3(2.78f, 1.98f, .018f), windows, true);
                foreach (float x in new[] {1.23f, 2.66f, 4.08f})
                    Box(shop, "Khung cửa sổ", new Vector3(sign * x, 1.68f, -.02f), new Vector3(.057f, 2.18f, .065f), metal);
                Box(shop, "Tường ngoài", new Vector3(sign * 4.40f, 1.49f, 0), new Vector3(.69f, 3.02f, .22f), stucco, true);
                Box(street, "Nhà liền kề", new Vector3(sign * 8.12f, 1.88f, 1.33f), new Vector3(6.9f, 3.75f, 2.62f), stucco, true);
                Box(street, "Mảng mặt tiền", new Vector3(sign * 7.9f, 1.63f, -.012f), new Vector3(5.3f, 2.98f, .024f),
                    Material("Mặt tiền nhà", 0xd1c7b7, .5f, "neighbor"));
            }

            // Separate front-facing tanks are assembled on either side of a full-width aisle.
            for (int side = -1; side <= 1; side += 2)
            {
                var rack = new GameObject(side < 0 ? "Kệ bên trái" : "Kệ bên phải").transform;
                rack.SetParent(shop, false);
                rack.localPosition = new Vector3(side * 3.34f, 0, 4.53f);
                rack.localRotation = Quaternion.Euler(0, -side * 90, 0);
                Box(rack, "Tủ dưới", new Vector3(0, .31f, 0), new Vector3(3.48f, .62f, .77f), metal, true);
                Box(rack, "Vách lưng kệ", new Vector3(0, 1.16f, -.35f), new Vector3(3.48f, 1.17f, .05f), metal);
                for (int row = 0; row < 2; row++)
                {
                    float deck = .62f + row * .69f;
                    Box(rack, "Đợt kệ", new Vector3(0, deck - .026f, 0), new Vector3(3.48f, .051f, .78f), metal);
                    for (int col = 0; col < 3; col++)
                    {
                        int index = (row * 3 + col + (side > 0 ? 3 : 0)) % Species.Length;
                        var tank = new GameObject(FishNames[index]).transform;
                        tank.SetParent(rack, false);
                        tank.localPosition = new Vector3((col - 1) * 1.12f, deck, .03f);
                        Box(tank, "Đế hồ", new Vector3(0, .028f, 0), new Vector3(.96f, .055f, .61f), metal);
                        Box(tank, "Nền cát", new Vector3(0, .071f, 0), new Vector3(.918f, .043f, .572f), sand);
                        Box(tank, "Kính trước", new Vector3(0, .289f, .3f), new Vector3(.95f, .469f, .007f), aquariumGlass);
                        Box(tank, "Vách nền", new Vector3(0, .277f, -.296f), new Vector3(.95f, .448f, .011f), backdrop);
                        for (int end = -1; end <= 1; end += 2)
                        {
                            Box(tank, "Kính bên", new Vector3(end * .475f, .289f, 0), new Vector3(.007f, .469f, .599f), aquariumGlass);
                            Box(tank, "Góc kính", new Vector3(end * .474f, .287f, .3f), new Vector3(.012f, .476f, .011f), seam);
                            Box(tank, "Mép trên bên", new Vector3(end * .475f, .524f, 0), new Vector3(.012f, .011f, .61f), seam);
                        }
                        Box(tank, "Mép trên trước", new Vector3(0, .524f, .3f), new Vector3(.953f, .012f, .012f), seam);
                        Box(tank, "Mực nước", new Vector3(0, .47f, 0), new Vector3(.941f, .006f, .588f), water);
                        Box(tank, "Ống sủi", new Vector3(-.34f, .273f, -.24f), new Vector3(.019f, .395f, .022f), tube);
                        Box(tank, "Đèn hồ", new Vector3(0, .59f, 0), new Vector3(.72f, .026f, .11f), metal);
                        Box(tank, "Máng sáng", new Vector3(0, .574f, 0), new Vector3(.67f, .007f, .081f), shelfLamp);
                        Box(tank, "Bảng tên", new Vector3(0, -.017f, .383f), new Vector3(.74f, .062f, .012f),
                            Material("Nhãn " + Species[index], 0xffffff, .39f, "label" + index));
                        AddFish(tank, index, row * 4 + col + side * 1.26f);
                    }
                }
            }

            Box(shop, "Quầy tính tiền", new Vector3(-2.58f, .5f, 9.58f), new Vector3(2.52f, 1f, .71f), wood, true);
            Box(shop, "Mặt quầy", new Vector3(-2.58f, 1.02f, 9.58f), new Vector3(2.62f, .061f, .78f), pale);
            Box(shop, "Khu đóng gói", new Vector3(-2.58f, 1.47f, 11.08f), new Vector3(3.37f, 2.53f, .018f),
                Material("Tường đóng gói", 0xe5decb, .5f, "packing"));
            for (int i = 0; i < 5; i++)
                Box(shop, "Máng sáng trần", new Vector3(0, 3.115f, 1.2f + i * 2), new Vector3(.83f, .024f, .18f), shelfLamp);

            Lighting();
            Player();
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            ConfigurePlayer();
            AssetDatabase.SaveAssets();
        }

        private static void AddFish(Transform tank, int index, float phase)
        {
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>($"{Root}/Models/{Species[index]}.glb");
            if (!prefab) throw new InvalidDataException($"glTFast chưa nhập được mẫu {Species[index]}.");
            var skin = AssetDatabase.LoadAssetAtPath<Texture2D>($"{Root}/Textures/{Species[index]}.png");
            if (!skin) throw new InvalidDataException($"Thiếu ảnh màu của {Species[index]}.");
            var finish = AssetMaterial("Da " + Species[index], "Universal Render Pipeline/Lit");
            finish.SetTexture("_BaseMap", skin);
            finish.SetFloat("_Metallic", .04f);
            finish.SetFloat("_Smoothness", .48f);
            finish.SetFloat("_Cull", (float)CullMode.Off);
            finish.SetFloat("_AlphaClip", 1f);
            finish.SetFloat("_Cutoff", .32f);
            finish.SetOverrideTag("RenderType", "TransparentCutout");
            finish.renderQueue = (int)RenderQueue.AlphaTest;
            finish.EnableKeyword("_ALPHATEST_ON");
            EditorUtility.SetDirty(finish);
            var water = new GameObject("Vùng bơi").transform;
            water.SetParent(tank, false);
            water.localPosition = new Vector3(0, .256f, 0);
            int count = index is 0 or 4 ? 1 : 4;
            var fish = new Transform[count];
            for (int i = 0; i < count; i++)
            {
                var model = UnityEngine.Object.Instantiate(prefab, water);
                var holder = new GameObject(FishNames[index]).transform;
                holder.SetParent(water, false);
                var renderers = model.GetComponentsInChildren<Renderer>();
                if (renderers.Length == 0) throw new InvalidDataException($"Mẫu {Species[index]} không có lưới.");
                var bounds = renderers[0].bounds;
                foreach (var renderer in renderers)
                {
                    bounds.Encapsulate(renderer.bounds);
                    renderer.sharedMaterial = finish;
                    renderer.shadowCastingMode = ShadowCastingMode.Off;
                    renderer.receiveShadows = false;
                }

                float length = count == 1 ? .264f : .133f;
                float factor = length / Mathf.Max(.001f, Mathf.Max(bounds.size.x, bounds.size.z));
                Vector3 center = water.InverseTransformPoint(bounds.center);
                model.transform.SetParent(holder, false);
                model.transform.localScale *= factor;
                model.transform.localPosition -= center * factor;
                fish[i] = holder;
            }
            water.gameObject.AddComponent<PreviewSwimmers>().Arrange(fish, phase);
        }

        private static void Player()
        {
            var player = new GameObject("Người chơi");
            player.transform.position = new Vector3(0, 0, -6.5f);
            var capsule = player.AddComponent<CharacterController>();
            capsule.height = 1.68f;
            capsule.radius = .25f;
            capsule.center = Vector3.up * .84f;
            capsule.stepOffset = .25f;
            var head = new GameObject("Mắt người chơi");
            head.tag = "MainCamera";
            head.transform.SetParent(player.transform, false);
            head.transform.localPosition = Vector3.up * 1.61f;
            var camera = head.AddComponent<Camera>();
            camera.nearClipPlane = .055f;
            camera.farClipPlane = 60f;
            camera.fieldOfView = 59f;
            head.AddComponent<AudioListener>();
            var controller = new SerializedObject(player.AddComponent<PreviewWalk>());
            controller.FindProperty("eyes").objectReferenceValue = head.transform;
            controller.ApplyModifiedPropertiesWithoutUndo();
        }

        private static void Lighting()
        {
            var sky = AssetMaterial("Trời khu phố", "Skybox/Panoramic");
            sky.SetTexture("_MainTex", Texture("sky"));
            sky.SetFloat("_Exposure", .91f);
            RenderSettings.skybox = sky;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(.46f, .52f, .60f);
            RenderSettings.ambientEquatorColor = new Color(.38f, .37f, .34f);
            RenderSettings.ambientGroundColor = new Color(.24f, .21f, .18f);

            var sun = new GameObject("Nắng cuối chiều").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.transform.rotation = Quaternion.Euler(49f, -31f, 0f);
            sun.color = new Color(1f, .90f, .76f);
            sun.intensity = 1.28f;
            sun.shadows = LightShadows.Soft;
            foreach (float z in new[] {2.1f, 5.65f, 8.85f})
            {
                var lamp = new GameObject("Đèn trần").AddComponent<Light>();
                lamp.type = LightType.Point;
                lamp.transform.position = new Vector3(0, 2.77f, z);
                lamp.color = new Color(.91f, .96f, 1f);
                lamp.range = 5.37f;
                lamp.intensity = 2.2f;
            }
            foreach (int side in new[] {-1, 1})
            {
                var lamp = new GameObject("Ánh sáng kệ cá").AddComponent<Light>();
                lamp.type = LightType.Spot;
                lamp.transform.position = new Vector3(side * 1.75f, 2.62f, 4.43f);
                lamp.transform.LookAt(new Vector3(side * 3.27f, 1.34f, 4.53f));
                lamp.color = new Color(.90f, .97f, 1f);
                lamp.spotAngle = 109f;
                lamp.range = 5f;
                lamp.intensity = 4.6f;
            }
        }

        private static GameObject Box(Transform parent, string name, Vector3 position, Vector3 scale, Material material, bool collision = false)
        {
            GameObject box = GameObject.CreatePrimitive(PrimitiveType.Cube);
            box.name = name;
            box.transform.SetParent(parent, false);
            box.transform.localPosition = position;
            box.transform.localScale = scale;
            var renderer = box.GetComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            if (!collision) UnityEngine.Object.DestroyImmediate(box.GetComponent<BoxCollider>());
            if (material.renderQueue >= (int)RenderQueue.Transparent)
                renderer.shadowCastingMode = ShadowCastingMode.Off;
            else GameObjectUtility.SetStaticEditorFlags(box, StaticEditorFlags.BatchingStatic | StaticEditorFlags.ContributeGI);
            return box;
        }

        private static Color ColorOf(int color) => new Color32((byte)(color >> 16), (byte)(color >> 8), (byte)color, 255);

        private static Texture2D Texture(string name)
        {
            var texture = AssetDatabase.LoadAssetAtPath<Texture2D>($"{Root}/Textures/{name}.jpg");
            if (!texture) throw new InvalidDataException($"Thiếu texture {name}.");
            return texture;
        }

        private static Material AssetMaterial(string name, string shaderName)
        {
            string path = $"{Materials}/{name}.mat";
            var result = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (result) return result;
            var shader = Shader.Find(shaderName);
            if (!shader) throw new InvalidOperationException($"Thiếu shader {shaderName}.");
            result = new Material(shader);
            AssetDatabase.CreateAsset(result, path);
            return result;
        }

        private static Material Material(string name, int color, float smoothness, string source = null,
            bool normal = false, float repeat = 1f, float metal = 0f, float alpha = 1f, bool emissive = false)
        {
            var material = AssetMaterial(name, "Universal Render Pipeline/Lit");
            Color tint = ColorOf(color);
            tint.a = alpha;
            material.SetColor("_BaseColor", tint);
            material.SetFloat("_Smoothness", smoothness);
            material.SetFloat("_Metallic", metal);
            if (source != null)
            {
                material.SetTexture("_BaseMap", Texture(source));
                material.SetTextureScale("_BaseMap", Vector2.one * repeat);
                if (normal)
                {
                    string path = $"{Root}/Textures/{source}-normal.jpg";
                    var importer = AssetImporter.GetAtPath(path) as TextureImporter;
                    if (importer && importer.textureType != TextureImporterType.NormalMap)
                    {
                        importer.textureType = TextureImporterType.NormalMap;
                        importer.SaveAndReimport();
                    }
                    material.SetTexture("_BumpMap", Texture(source + "-normal"));
                    material.EnableKeyword("_NORMALMAP");
                }
            }
            if (alpha < 1f)
            {
                material.SetFloat("_Surface", 1f);
                material.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
                material.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
                material.SetFloat("_ZWrite", 0f);
                material.SetOverrideTag("RenderType", "Transparent");
                material.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                material.renderQueue = (int)RenderQueue.Transparent;
                material.SetShaderPassEnabled("ShadowCaster", false);
            }
            if (emissive)
            {
                material.EnableKeyword("_EMISSION");
                material.SetColor("_EmissionColor", tint * .65f);
            }
            EditorUtility.SetDirty(material);
            return material;
        }

        private static void ConfigurePlayer()
        {
            PlayerSettings.productName = "Thủy Cảnh · Cảnh thử Unity";
            PlayerSettings.companyName = "Thủy Cảnh";
            PlayerSettings.bundleVersion = "0.1.0";
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
            PlayerSettings.colorSpace = ColorSpace.Linear;
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "vn.thuycanh.preview");
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, false);
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android, new[] { GraphicsDeviceType.OpenGLES3 });
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel26;
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
        }

        public static void BuildAndroid()
        {
            Generate();
            string location = Environment.GetEnvironmentVariable("THUYCANH_PREVIEW_APK");
            if (string.IsNullOrWhiteSpace(location))
                location = Path.GetFullPath("Build/ThuyCanh-Unity-Preview.apk");
            Directory.CreateDirectory(Path.GetDirectoryName(location));
            EditorUserBuildSettings.buildAppBundle = false;
            BuildReport build = BuildPipeline.BuildPlayer(new[] { ScenePath }, location, BuildTarget.Android, BuildOptions.Development);
            if (build.summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException($"Android build: {build.summary.result} ({build.summary.totalErrors} lỗi)." );
            Debug.Log($"Bản thử Android: {location} ({build.summary.totalSize} bytes)");
        }
    }
}
