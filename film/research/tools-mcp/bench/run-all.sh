#!/usr/bin/env bash
# Runs the whole matrix sequentially (never in parallel: the rasterisers use every core).
cd "$(git rev-parse --show-toplevel)"
B=film/research/tools-mcp/bench/bench.mjs
SS="--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader"
EGL="--use-gl=angle --use-angle=gl-egl"
GLX="--use-gl=angle --use-angle=gl"
export LIBGL_ALWAYS_SOFTWARE=1
for view in diorama explore; do
  node $B --name=swiftshader   --view=$view --flags="$SS"
  node $B --name=llvmpipe-egl  --view=$view --flags="$EGL"
  node $B --name=llvmpipe-glx  --view=$view --flags="$GLX"
done
for view in diorama explore; do
  node $B --name=swiftshader   --view=$view --w=3840 --h=2160 --n=12 --warm=4 --flags="$SS"
  node $B --name=llvmpipe-egl  --view=$view --w=3840 --h=2160 --n=12 --warm=4 --flags="$EGL"
done
node $B --name=llvmpipe-egl-medium --tier=medium --flags="$EGL"
