using System;

namespace ThuyCanh.UnityGame
{
    [Serializable]
    internal sealed class ScenePacket
    {
        public string kind;
        public int epoch, id, colorSize, start, count;
        public string data, topology, position, normal, uv, colors, index;
        public bool repeat, linear;
        public MeshGroup[] groups;
        public DrawPacket[] changes;
        public int[] removed;
        public float[] camera, background, fog, sun, points;
        public float ambient;
        public double cameraTime;
    }

    [Serializable]
    internal sealed class MeshGroup
    {
        public int start, count, materialIndex;
    }

    [Serializable]
    internal sealed class DrawPacket
    {
        public int id, mesh, count, order;
        public SurfacePacket[] materials;
        public float[] matrix;
        public string instances, colors;
    }

    [Serializable]
    internal sealed class SurfacePacket
    {
        public int key, texture, normal, side;
        public bool transparent, depth, vertexColor, instanceColor;
        public float cutoff, smooth, metal;
        public float[] tiling, color, motion;
        public string mode;
    }

    [Serializable]
    internal sealed class ViewPacket
    {
        public int epoch;
        public float[] camera;
        public double cameraTime;
    }
}
