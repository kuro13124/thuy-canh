Shader "ThuyCanh/SceneSurface"
{
    Properties
    {
        _MainTex ("Color Map", 2D) = "white" {}
        _NormalTex ("Normal Map", 2D) = "bump" {}
        _Tint ("Color", Color) = (1, 1, 1, 1)
        _Tiling ("Tiling and Offset", Vector) = (1, 1, 0, 0)
        _Mode ("Material Mode", Float) = 0
        _Metallic ("Metallic", Range(0, 1)) = 0
        _Smoothness ("Smoothness", Range(0, 1)) = 0.3
        _Cutoff ("Alpha Cutoff", Range(0, 1)) = 0
        _InstanceColor ("Uses Instance Color", Float) = 0
        _VertexColor ("Uses Vertex Color", Float) = 0
        _FishMotion ("Fish Swimming Profile", Vector) = (0, 0, 0, 0)
        [HideInInspector] _Cull ("Cull", Float) = 2
        [HideInInspector] _DepthWrite ("Depth Write", Float) = 1
        [HideInInspector] _SrcBlend ("Source Blend", Float) = 1
        [HideInInspector] _DstBlend ("Destination Blend", Float) = 0
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" }
        Pass
        {
            Tags { "LightMode"="UniversalForward" }
            Cull [_Cull]
            ZWrite [_DepthWrite]
            Blend [_SrcBlend] [_DstBlend]

            HLSLPROGRAM
            #pragma target 3.0
            #pragma vertex Vertex
            #pragma fragment Fragment
            #pragma multi_compile_instancing
            #pragma multi_compile_local_fragment _ _SCENE_NORMAL_MAP
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE2D(_MainTex);
            SAMPLER(sampler_MainTex);
            TEXTURE2D(_NormalTex);
            SAMPLER(sampler_NormalTex);
            CBUFFER_START(UnityPerMaterial)
                half4 _Tint;
                float4 _Tiling;
                float4 _FishMotion;
                float _Mode, _InstanceColor, _VertexColor;
                half _Smoothness, _Metallic, _Cutoff;
            CBUFFER_END

            half4 _SceneFog;
            float _SceneFogDensity;
            float _SceneAmbient;
            float3 _SceneSun;
            half4 _SceneSunColor;
            float4 _ScenePoint[4];
            half4 _ScenePointColor[4];

            UNITY_INSTANCING_BUFFER_START(Objects)
                UNITY_DEFINE_INSTANCED_PROP(half4, _InstanceTint)
            UNITY_INSTANCING_BUFFER_END(Objects)

            struct Attributes
            {
                float4 position : POSITION;
                float3 normal : NORMAL;
                float2 uv : TEXCOORD0;
                half4 color : COLOR;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };
            struct Varyings
            {
                float4 position : SV_POSITION;
                float3 world : TEXCOORD0;
                half3 normal : TEXCOORD1;
                float2 uv : TEXCOORD2;
                half3 color : TEXCOORD3;
                UNITY_VERTEX_OUTPUT_STEREO
            };

            Varyings Vertex(Attributes input)
            {
                Varyings output = (Varyings)0;
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_INITIALIZE_VERTEX_OUTPUT_STEREO(output);
                float3 local = input.position.xyz;
                float tail = saturate((_FishMotion.x - local.x) / (_FishMotion.x + .5));
                local.z -= _FishMotion.y * tail * tail * sin(_Time.y * _FishMotion.z + local.x * _FishMotion.w);
                output.world = TransformObjectToWorld(local);
                output.position = TransformWorldToHClip(output.world);
                output.normal = TransformObjectToWorldNormal(input.normal);
                output.uv = input.uv;
                output.color = lerp(half3(1, 1, 1), input.color.rgb, _VertexColor);
                output.color *= lerp(half3(1, 1, 1), UNITY_ACCESS_INSTANCED_PROP(Objects, _InstanceTint).rgb, _InstanceColor);
                return output;
            }

            half4 Fragment(Varyings input) : SV_Target
            {
                float3 eye = GetCameraPositionWS() - input.world;
                half3 view = normalize(eye);
                if (_Mode == 4)
                {
                    float3 ray = -view;
                    float2 skyUV = float2(atan2(-ray.z, ray.x) * .159155 + .68, asin(clamp(ray.y, -1, 1)) * .31831 + .5);
                    half3 sky = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, skyUV).rgb;
                    return half4(sky, 1);
                }

                half4 pixel = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, input.uv * _Tiling.xy + _Tiling.zw) * _Tint;
                pixel.rgb *= input.color;
                if (_Cutoff > 0) clip(pixel.a - _Cutoff);
                half3 normal = normalize(input.normal);
                #if defined(_SCENE_NORMAL_MAP)
                if (_Mode == 0)
                {
                    float2 uv = input.uv * _Tiling.xy + _Tiling.zw;
                    float3 p = ddx(input.world), q = ddy(input.world);
                    float2 u = ddx(uv), v = ddy(uv);
                    float3 tangent = p * v.y - q * u.y;
                    float3 bitangent = q * u.x - p * v.x;
                    float direction = u.x * v.y - u.y * v.x < 0 ? -1 : 1;
                    half3 sampled = SAMPLE_TEXTURE2D(_NormalTex, sampler_NormalTex, uv).xyz * 2 - 1;
                    if (dot(tangent, tangent) > 1e-12 && dot(bitangent, bitangent) > 1e-12)
                        normal = normalize(direction * (normalize(tangent) * sampled.x + normalize(bitangent) * sampled.y) + normal * sampled.z);
                }
                #endif
                if (_Mode == 2 || _Mode == 3)
                {
                    half fresnel = pow(1 - saturate(abs(dot(normal, view))), 3);
                    half wave = .5 + .5 * sin(input.world.x * 27 + input.world.z * 38 + _Time.y * 1.2);
                    pixel.rgb *= .83 + fresnel * .68 + (_Mode == 3 ? wave * .09 : 0);
                    pixel.a = saturate(pixel.a + fresnel * .20);
                }
                else if (_Mode == 0)
                {
                    half3 light = normalize(_SceneSun);
                    half3 diffuse = _SceneAmbient * (.73 + .28 * saturate(normal.y)) + .55 * saturate(dot(normal, light)) * _SceneSunColor.rgb;
                    for (int i = 0; i < 4; i++)
                    {
                        float3 toward = _ScenePoint[i].xyz - input.world;
                        float distance = length(toward);
                        float strength = saturate(1 - distance / max(_ScenePoint[i].w, .001));
                        diffuse += strength * strength * saturate(dot(normal, toward / max(distance, .001))) * _ScenePointColor[i].rgb;
                    }
                    half specular = pow(saturate(dot(normal, normalize(light + view))), lerp(5, 84, _Smoothness));
                    pixel.rgb = pixel.rgb * diffuse + specular * (.032 + _Metallic * .12) * _SceneSunColor.rgb;
                }
                else if (_Mode == 6)
                {
                    half extent = length(input.uv * 2 - 1);
                    pixel.a *= 1 - smoothstep(.23, .92, extent);
                }
                if (_SceneFogDensity > 0)
                {
                    half fog = 1 - exp(-pow(length(eye) * _SceneFogDensity, 2));
                    pixel.rgb = lerp(pixel.rgb, _SceneFog.rgb, fog);
                }
                return pixel;
            }
            ENDHLSL
        }
    }
}
