using System;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace ThuyCanh.UnityGame
{
    public static class AndroidGameBuild
    {
        private const string ScenePath = "Assets/ThuyCanh/Room.unity";

        public static void Export()
        {
            var pipeline = AssetDatabase.LoadAssetAtPath<RenderPipelineAsset>("Assets/Settings/Mobile_RPAsset.asset");
            if (!pipeline) throw new InvalidOperationException("Thiếu Unity URP Mobile Render Pipeline Asset.");
            GraphicsSettings.defaultRenderPipeline = pipeline;
            QualitySettings.renderPipeline = pipeline;
            var graphics = new SerializedObject(AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/GraphicsSettings.asset")[0]);
            // Scene meshes and their instanced materials are created after the WebView loads.
            graphics.FindProperty("m_InstancingStripping").intValue = 2; // Keep All
            graphics.ApplyModifiedPropertiesWithoutUndo();
            var settings = new SerializedObject(pipeline);
            settings.FindProperty("m_MSAA").intValue = 1;
            settings.FindProperty("m_RenderScale").floatValue = .85f;
            settings.ApplyModifiedPropertiesWithoutUndo();

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var camera = new GameObject("Phòng 3D", typeof(Camera), typeof(SceneRenderer));
            camera.tag = "MainCamera";
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };

            PlayerSettings.productName = "Thủy Cảnh";
            PlayerSettings.companyName = "Thủy Cảnh";
            PlayerSettings.bundleVersion = "4.0.1";
            PlayerSettings.colorSpace = ColorSpace.Linear;
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "vn.thuycanh.aquarium");
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, false);
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android, new[] { GraphicsDeviceType.OpenGLES3 });
            PlayerSettings.Android.bundleVersionCode = 28;
            PlayerSettings.Android.optimizedFramePacing = true;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel26;
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            EditorUserBuildSettings.buildAppBundle = false;
            EditorUserBuildSettings.exportAsGoogleAndroidProject = true;
            AssetDatabase.SaveAssets();

            string folder = Environment.GetEnvironmentVariable("THUYCANH_UNITY_EXPORT");
            if (string.IsNullOrWhiteSpace(folder)) throw new InvalidOperationException("Thiếu đường dẫn dự án Android.");
            var report = BuildPipeline.BuildPlayer(new[] { ScenePath }, folder, BuildTarget.Android, BuildOptions.None);
            if (report.summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException($"Unity Android: {report.summary.result} ({report.summary.totalErrors} lỗi).");
        }
    }
}
