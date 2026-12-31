import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { HallThemeId } from '../shared/theatreConfig';
import { detectLowPowerDevice, detectSoftwareGl } from './proceduralTextures';

interface CinemaPostProcessingProps {
  hallTheme: HallThemeId;
  houseLights: 'dim' | 'bright';
}

export function CinemaPostProcessing({
  hallTheme,
  houseLights,
}: CinemaPostProcessingProps) {
  const { gl, scene, camera, size } = useThree();
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const isLowPower = useMemo(() => detectLowPowerDevice(), []);

  const pipeline = useMemo(() => {
    if (isSoftwareGl) return null;

    // Hardware WebGL2 MSAA inside EffectComposer eliminates jagged edges & pixel breakup on every device
    const maxSamples = gl.capabilities.isWebGL2 ? gl.capabilities.maxSamples || 4 : 0;
    const msaaSamples = gl.capabilities.isWebGL2
      ? Math.min(isLowPower ? 2 : 4, maxSamples)
      : 0;

    const maxDpr = isLowPower ? 1.5 : 2;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
    const rtWidth = Math.max(1, Math.floor(size.width * pixelRatio));
    const rtHeight = Math.max(1, Math.floor(size.height * pixelRatio));

    const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
      type: THREE.HalfFloatType,
      samples: msaaSamples,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });

    const composer = new EffectComposer(gl, renderTarget);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(size.width, size.height);

    const renderPass = new RenderPass(scene, camera);

    // Half-resolution bloom target delivers lush photographic halation at 4x less fragment cost
    const bloomW = Math.max(1, Math.floor(size.width / 2));
    const bloomH = Math.max(1, Math.floor(size.height / 2));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(bloomW, bloomH),
      0.56,
      0.62,
      0.82
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    return { composer, bloomPass, renderTarget };
  }, [gl, scene, camera, isSoftwareGl, isLowPower]);

  // Keep MSAA composer & bloom resolution synced crisply across resizes and orientation changes
  useEffect(() => {
    if (!pipeline) return;
    const maxDpr = isLowPower ? 1.5 : 2;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
    pipeline.composer.setPixelRatio(pixelRatio);
    pipeline.composer.setSize(size.width, size.height);
    pipeline.bloomPass.resolution.set(
      Math.max(1, Math.floor(size.width / 2)),
      Math.max(1, Math.floor(size.height / 2))
    );
  }, [pipeline, size.width, size.height, isLowPower]);

  // Calibrate photographic bloom halation per auditorium theme & lighting mode
  useEffect(() => {
    if (!pipeline) return;
    const isBright = houseLights === 'bright';
    if (hallTheme === 'imax') {
      pipeline.bloomPass.strength = isBright ? 0.32 : 0.62;
      pipeline.bloomPass.radius = 0.64;
      pipeline.bloomPass.threshold = 0.8;
    } else if (hallTheme === 'atmos') {
      pipeline.bloomPass.strength = isBright ? 0.3 : 0.64;
      pipeline.bloomPass.radius = 0.62;
      pipeline.bloomPass.threshold = 0.78;
    } else {
      pipeline.bloomPass.strength = isBright ? 0.3 : 0.56;
      pipeline.bloomPass.radius = 0.66;
      pipeline.bloomPass.threshold = 0.8;
    }
  }, [pipeline, hallTheme, houseLights]);

  useEffect(() => {
    return () => {
      pipeline?.composer.dispose();
      pipeline?.renderTarget.dispose();
    };
  }, [pipeline]);

  // Priority 1 replaces default R3F pass with our 4x MSAA + ACES + Bloom EffectComposer
  useFrame(() => {
    if (pipeline) {
      pipeline.composer.render();
    }
  }, isSoftwareGl ? 0 : 1);

  return null;
}
