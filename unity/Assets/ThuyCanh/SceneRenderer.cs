using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace ThuyCanh.UnityGame
{
    [RequireComponent(typeof(Camera))]
    public sealed class SceneRenderer : MonoBehaviour
    {
        private const string JavaHost = "vn.aquasave.game.UnityGameActivity";
        private sealed class Geometry
        {
            public readonly Mesh Mesh = new Mesh { indexFormat = IndexFormat.UInt32 };
            public int[] Slots;
            public int Version;
        }
        private sealed class RenderItem
        {
            public int Geometry;
            public Material[] Materials;
            public Matrix4x4 Matrix;
            public Bounds WorldBounds;
            public int BoundsVersion;
            public Matrix4x4[][] Instances;
            public MaterialPropertyBlock[] InstanceColors;
        }

        private Camera view;
        private Shader shader;
        private int epoch;
        private int reported;
        private bool frame;
        private AndroidJavaClass link;
        private UniversalRenderPipelineAsset pipeline;
        private static readonly float[] RenderScales = { .64f, .74f, .85f, 1f };
        private int quality = 2;
        private int sampledFrames, delayedFrames;
        private float sampleTime;
        private double cameraTime;
        private readonly Dictionary<int, Geometry> meshes = new Dictionary<int, Geometry>();
        private readonly Dictionary<int, Texture2D> textures = new Dictionary<int, Texture2D>();
        private readonly Dictionary<(int, int), Material> materials = new Dictionary<(int, int), Material>();
        private readonly Dictionary<int, RenderItem> objects = new Dictionary<int, RenderItem>();
        private readonly Vector4[] lightPositions = new Vector4[4], lightColors = new Vector4[4];
        private readonly Plane[] frustum = new Plane[6];

        private void Awake()
        {
            view = GetComponent<Camera>();
            view.enabled = false;
            shader = Resources.Load<Shader>("ThuyCanhSurface");
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = 60;
            pipeline = GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset;
            if (pipeline) pipeline.renderScale = RenderScales[quality];
            if (Application.platform == RuntimePlatform.Android) link = new AndroidJavaClass(JavaHost);
            RenderPipelineManager.endCameraRendering += FrameRendered;
        }

        private void Update()
        {
            if (link != null)
            {
                float deadline = Time.realtimeSinceStartup + (frame ? .003f : .008f);
                for (int n = 0; n < 36; n++)
                {
                    string message = link.CallStatic<string>("nextPacket");
                    if (string.IsNullOrEmpty(message)) break;
                    try { Receive(JsonUtility.FromJson<ScenePacket>(message)); }
                    catch (Exception error) { Debug.LogWarning("Thủy Cảnh 3D: " + error.Message); }
                    if (Time.realtimeSinceStartup >= deadline) break;
                }
                string latestView = link.CallStatic<string>("nextView");
                if (!string.IsNullOrEmpty(latestView))
                {
                    var camera = JsonUtility.FromJson<ViewPacket>(latestView);
                    if (camera.epoch == epoch && frame) ApplyCamera(camera.camera, camera.cameraTime);
                }
            }
            if (!frame) return;
            TrackRenderingSpeed();
            GeometryUtility.CalculateFrustumPlanes(view, frustum);
            foreach (var item in objects.Values)
            {
                if (!meshes.TryGetValue(item.Geometry, out var geometry)) continue;
                if (item.Instances == null)
                {
                    if (item.BoundsVersion != geometry.Version)
                    {
                        item.WorldBounds = TransformBounds(geometry.Mesh.bounds, item.Matrix);
                        item.BoundsVersion = geometry.Version;
                    }
                    if (!GeometryUtility.TestPlanesAABB(frustum, item.WorldBounds)) continue;
                }
                for (int i = 0; i < geometry.Slots.Length; i++)
                {
                    Material material = item.Materials[Mathf.Min(geometry.Slots[i], item.Materials.Length - 1)];
                    if (item.Instances != null)
                    {
                        for (int batch = 0; batch < item.Instances.Length; batch++)
                        {
                            var matrices = item.Instances[batch];
                            Graphics.DrawMeshInstanced(geometry.Mesh, i, material, matrices, matrices.Length,
                                item.InstanceColors?[batch], ShadowCastingMode.Off, false, 0, view, LightProbeUsage.Off);
                        }
                    }
                    else
                    {
                        var settings = new RenderParams(material) { camera = view, shadowCastingMode = ShadowCastingMode.Off, receiveShadows = false };
                        Graphics.RenderMesh(settings, geometry.Mesh, i, item.Matrix);
                    }
                }
            }
        }

        private void TrackRenderingSpeed()
        {
            if (!pipeline) return;
            float duration = Mathf.Min(Time.unscaledDeltaTime, .1f);
            sampleTime += duration;
            sampledFrames++;
            if (duration > .024f) delayedFrames++;
            if (sampleTime < 2.5f) return;
            int next = quality;
            if (delayedFrames * 3 > sampledFrames) next = Mathf.Max(0, quality - 1);
            else if (delayedFrames * 15 < sampledFrames) next = Mathf.Min(RenderScales.Length - 1, quality + 1);
            if (next != quality)
            {
                quality = next;
                pipeline.renderScale = RenderScales[quality];
            }
            sampleTime = 0;
            sampledFrames = delayedFrames = 0;
        }

        private void Receive(ScenePacket packet)
        {
            if (packet.kind == "open")
            {
                Clear();
                epoch = packet.epoch;
                return;
            }
            if (packet.epoch != epoch) return;
            switch (packet.kind)
            {
                case "close": Clear(); break;
                case "texture": LoadTexture(packet); break;
                case "mesh": LoadMesh(packet); break;
                case "frame": ApplyFrame(packet); break;
            }
        }

        private void ApplyFrame(ScenePacket packet)
        {
            foreach (int key in packet.removed) objects.Remove(key);
            foreach (DrawPacket change in packet.changes) objects[change.id] = BuildItem(change);
            ApplyCamera(packet.camera, packet.cameraTime);
            view.clearFlags = CameraClearFlags.Color;
            view.backgroundColor = ReadColor(packet.background);
            Shader.SetGlobalColor("_SceneFog", packet.fog.Length == 4 ? ReadColor(packet.fog) : view.backgroundColor);
            Shader.SetGlobalFloat("_SceneFogDensity", packet.fog.Length == 4 ? packet.fog[3] : 0);
            Shader.SetGlobalFloat("_SceneAmbient", packet.ambient);
            if (packet.sun?.Length == 6)
            {
                Shader.SetGlobalVector("_SceneSun", ReadVector(packet.sun, 0));
                Shader.SetGlobalColor("_SceneSunColor", ReadColor(packet.sun, 3));
            }
            Array.Clear(lightPositions, 0, lightPositions.Length);
            Array.Clear(lightColors, 0, lightColors.Length);
            for (int i = 0; i < Math.Min(4, (packet.points?.Length ?? 0) / 7); i++)
            {
                int j = i * 7;
                lightPositions[i] = new Vector4(packet.points[j], packet.points[j + 1], packet.points[j + 2], packet.points[j + 3]);
                lightColors[i] = ReadColor(packet.points, j + 4, false);
            }
            Shader.SetGlobalVectorArray("_ScenePoint", lightPositions);
            Shader.SetGlobalVectorArray("_ScenePointColor", lightColors);
            frame = objects.Count > 0;
            view.enabled = frame;
        }

        private void ApplyCamera(float[] lens, double time)
        {
            if (time < cameraTime || lens == null || lens.Length < 16) return;
            cameraTime = time;
            view.transform.SetPositionAndRotation(ReadVector(lens, 0), Quaternion.LookRotation(ReadVector(lens, 3), ReadVector(lens, 6)));
            view.fieldOfView = Mathf.Clamp(lens[9], 1, 160);
            view.nearClipPlane = Mathf.Max(.0001f, lens[10]);
            view.farClipPlane = Mathf.Max(1, lens[11]);
            view.rect = new Rect(lens[12], lens[13], lens[14], lens[15]);
        }

        private void FrameRendered(ScriptableRenderContext _, Camera camera)
        {
            if (camera != view || !frame || reported == epoch) return;
            link?.CallStatic("rendered", epoch);
            reported = epoch;
        }

        private void LoadTexture(ScenePacket packet)
        {
            if (!textures.TryGetValue(packet.id, out var texture))
            {
                texture = new Texture2D(2, 2, TextureFormat.RGBA32, true, packet.linear);
                texture.wrapMode = packet.repeat ? TextureWrapMode.Repeat : TextureWrapMode.Clamp;
                textures.Add(packet.id, texture);
            }
            ImageConversion.LoadImage(texture, Convert.FromBase64String(packet.data), true);
        }

        private void LoadMesh(ScenePacket packet)
        {
            if (!meshes.TryGetValue(packet.id, out var asset))
            {
                asset = new Geometry();
                meshes.Add(packet.id, asset);
            }
            var mesh = asset.Mesh;
            mesh.Clear();
            var coordinates = ReadFloats(packet.position);
            var vertices = new Vector3[coordinates.Length / 3];
            for (int i = 0; i < vertices.Length; i++) vertices[i] = Mirror(ReadVector(coordinates, i * 3));
            mesh.vertices = vertices;
            var rawNormals = ReadFloats(packet.normal);
            if (rawNormals.Length == coordinates.Length)
            {
                var normals = new Vector3[vertices.Length];
                for (int i = 0; i < normals.Length; i++) normals[i] = Mirror(ReadVector(rawNormals, i * 3));
                mesh.normals = normals;
            }
            var rawUv = ReadFloats(packet.uv);
            if (rawUv.Length == vertices.Length * 2)
            {
                var uv = new Vector2[vertices.Length];
                for (int i = 0; i < uv.Length; i++) uv[i] = new Vector2(rawUv[i * 2], rawUv[i * 2 + 1]);
                mesh.uv = uv;
            }
            var rawColors = ReadFloats(packet.colors);
            if (packet.colorSize >= 3 && rawColors.Length == vertices.Length * packet.colorSize)
            {
                var colors = new Color[vertices.Length];
                for (int i = 0; i < colors.Length; i++)
                {
                    int offset = i * packet.colorSize;
                    colors[i] = new Color(rawColors[offset], rawColors[offset + 1], rawColors[offset + 2], 1);
                }
                mesh.colors = colors;
            }

            byte[] indexBytes = string.IsNullOrEmpty(packet.index) ? Array.Empty<byte>() : Convert.FromBase64String(packet.index);
            int[] indices;
            if (indexBytes.Length == 0)
            {
                indices = new int[vertices.Length];
                for (int i = 0; i < indices.Length; i++) indices[i] = i;
            }
            else
            {
                indices = new int[indexBytes.Length / sizeof(int)];
                Buffer.BlockCopy(indexBytes, 0, indices, 0, indexBytes.Length);
            }
            bool triangles = packet.topology == "triangles";
            MeshTopology topology = triangles ? MeshTopology.Triangles : packet.topology == "points" ? MeshTopology.Points :
                packet.topology == "lines" ? MeshTopology.Lines : MeshTopology.LineStrip;
            MeshGroup[] groups = packet.groups.Length == 0
                ? new[] { new MeshGroup { start = 0, count = indices.Length, materialIndex = 0 } } : packet.groups;
            asset.Slots = new int[groups.Length];
            mesh.subMeshCount = groups.Length;
            int end = packet.count < 0 ? indices.Length : Mathf.Min(indices.Length, packet.start + packet.count);
            for (int i = 0; i < groups.Length; i++)
            {
                var group = groups[i];
                int start = Mathf.Clamp(Mathf.Max(group.start, packet.start), 0, indices.Length);
                int count = Mathf.Max(0, Mathf.Min(end, group.start + group.count) - start);
                if (triangles) count -= count % 3;
                if (topology == MeshTopology.Lines) count -= count % 2;
                var values = new int[count + (packet.topology == "loop" && count > 1 ? 1 : 0)];
                Array.Copy(indices, start, values, 0, count);
                if (triangles)
                    for (int j = 0; j < count; j += 3) (values[j + 1], values[j + 2]) = (values[j + 2], values[j + 1]);
                if (values.Length > count) values[count] = values[0];
                mesh.SetIndices(values, topology, i, false);
                asset.Slots[i] = group.materialIndex;
            }
            if (triangles && rawNormals.Length != coordinates.Length) mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            asset.Version++;
        }

        private static Bounds TransformBounds(Bounds local, Matrix4x4 matrix)
        {
            var extents = local.extents;
            var size = new Vector3(
                Mathf.Abs(matrix.m00) * extents.x + Mathf.Abs(matrix.m01) * extents.y + Mathf.Abs(matrix.m02) * extents.z,
                Mathf.Abs(matrix.m10) * extents.x + Mathf.Abs(matrix.m11) * extents.y + Mathf.Abs(matrix.m12) * extents.z,
                Mathf.Abs(matrix.m20) * extents.x + Mathf.Abs(matrix.m21) * extents.y + Mathf.Abs(matrix.m22) * extents.z);
            return new Bounds(matrix.MultiplyPoint3x4(local.center), size * 2);
        }

        private RenderItem BuildItem(DrawPacket packet)
        {
            var item = new RenderItem { Geometry = packet.mesh, Matrix = Matrix(packet.matrix, 0) };
            item.Materials = Array.ConvertAll(packet.materials, style => Surface(style, packet.order));
            if (packet.count <= 0 || string.IsNullOrEmpty(packet.instances)) return item;
            var data = ReadFloats(packet.instances);
            var colors = ReadFloats(packet.colors);
            int size = Mathf.Min(packet.count, data.Length / 16);
            const int maxBatch = 511;
            int batches = (size + maxBatch - 1) / maxBatch;
            item.Instances = new Matrix4x4[batches][];
            if (colors.Length >= size * 3) item.InstanceColors = new MaterialPropertyBlock[batches];
            for (int part = 0; part < batches; part++)
            {
                int start = part * maxBatch;
                int count = Mathf.Min(maxBatch, size - start);
                var matrices = item.Instances[part] = new Matrix4x4[count];
                for (int i = 0; i < count; i++) matrices[i] = item.Matrix * Matrix(data, (start + i) * 16);
                if (item.InstanceColors == null) continue;
                var values = new Vector4[count];
                for (int i = 0; i < count; i++) values[i] = ReadColor(colors, (start + i) * 3, false);
                var properties = item.InstanceColors[part] = new MaterialPropertyBlock();
                properties.SetVectorArray("_InstanceTint", values);
            }
            return item;
        }

        private Material Surface(SurfacePacket surface, int order)
        {
            var key = (surface.key, order);
            if (materials.TryGetValue(key, out var material)) return material;
            material = new Material(shader) { enableInstancing = true };
            int mode = surface.mode switch { "unlit" => 1, "glass" => 2, "water" => 3, "sky" => 4, "effect" => 5, "shadow" => 6, _ => 0 };
            material.SetColor("_Tint", ReadColor(surface.color));
            material.SetFloat("_Mode", mode);
            material.SetFloat("_Smoothness", Mathf.Clamp01(surface.smooth));
            material.SetFloat("_Metallic", surface.metal);
            material.SetFloat("_Cutoff", surface.cutoff);
            material.SetFloat("_VertexColor", surface.vertexColor ? 1 : 0);
            material.SetFloat("_InstanceColor", surface.instanceColor ? 1 : 0);
            material.SetFloat("_DepthWrite", surface.depth ? 1 : 0);
            material.SetFloat("_Cull", surface.side == 2 || mode == 4 ? 0 : surface.side == 1 ? 1 : 2);
            if (surface.tiling.Length == 4) material.SetVector("_Tiling", new Vector4(surface.tiling[0], surface.tiling[1], surface.tiling[2], surface.tiling[3]));
            if (surface.motion?.Length == 4) material.SetVector("_FishMotion", new Vector4(surface.motion[0], surface.motion[1], surface.motion[2], surface.motion[3]));
            if (textures.TryGetValue(surface.texture, out var texture)) material.SetTexture("_MainTex", texture);
            if (textures.TryGetValue(surface.normal, out var normal))
            {
                material.SetTexture("_NormalTex", normal);
                material.EnableKeyword("_SCENE_NORMAL_MAP");
            }
            material.SetFloat("_SrcBlend", (float)(surface.transparent ? BlendMode.SrcAlpha : BlendMode.One));
            material.SetFloat("_DstBlend", (float)(surface.transparent ? BlendMode.OneMinusSrcAlpha : BlendMode.Zero));
            material.renderQueue = (mode == 4 ? 1000 : surface.transparent ? 3000 : surface.cutoff > 0 ? 2450 : 2000) + Mathf.Clamp(order, -10, 10);
            materials.Add(key, material);
            return material;
        }

        private static Vector3 Mirror(Vector3 v) => new Vector3(v.x, v.y, -v.z);
        private static Vector3 ReadVector(float[] vector, int offset) => new Vector3(vector[offset], vector[offset + 1], vector[offset + 2]);
        private static Color ReadColor(float[] vector, int offset = 0, bool alpha = true) =>
            new Color(vector[offset], vector[offset + 1], vector[offset + 2], alpha && vector.Length > offset + 3 ? vector[offset + 3] : 1);

        private static float[] ReadFloats(string raw)
        {
            if (string.IsNullOrEmpty(raw)) return Array.Empty<float>();
            byte[] bytes = Convert.FromBase64String(raw);
            var floats = new float[bytes.Length / sizeof(float)];
            Buffer.BlockCopy(bytes, 0, floats, 0, bytes.Length);
            return floats;
        }

        private static Matrix4x4 Matrix(float[] values, int offset)
        {
            var matrix = new Matrix4x4();
            for (int column = 0; column < 4; column++)
                for (int row = 0; row < 4; row++)
                    matrix[row, column] = ((row == 2) != (column == 2) ? -1 : 1) * values[offset + column * 4 + row];
            return matrix;
        }

        private void Clear()
        {
            frame = false;
            view.enabled = false;
            reported = 0;
            cameraTime = 0;
            sampleTime = 0;
            sampledFrames = delayedFrames = 0;
            link?.CallStatic("rendered", 0);
            foreach (var mesh in meshes.Values) Destroy(mesh.Mesh);
            foreach (var texture in textures.Values) Destroy(texture);
            foreach (var material in materials.Values) Destroy(material);
            meshes.Clear();textures.Clear();materials.Clear();objects.Clear();
        }

        private void OnDestroy()
        {
            RenderPipelineManager.endCameraRendering -= FrameRendered;
            Clear();
            link?.Dispose();
        }
    }
}
