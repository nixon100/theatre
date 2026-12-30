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
  const skipPost = useMemo(() => detectSoftwareGl() || detectLowPowerDevice(), []);

  const pipeline = useMemo(() => {
    if (skipPost) return null;
    const composer = new EffectComposer(gl);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, size.width), Math.max(1, size.height)),
      0.55,
      0.62,
      0.86
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    return { composer, bloomPass };
  }, [gl, scene, camera, skipPost]);

  // Keep composer resolution synced with viewport resize
  useEffect(() => {
    if (!pipeline) return;
    pipeline.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    pipeline.composer.setSize(size.width, size.height);
    pipeline.bloomPass.resolution.set(size.width, size.height);
  }, [pipeline, size.width, size.height]);

  // Calibrate bloom strength per cinema hall theme so LEDs & downlights have crisp photographic halation
  useEffect(() => {
    if (!pipeline) return;
    const isBright = houseLights === 'bright';
    if (hallTheme === 'imax') {
      pipeline.bloomPass.strength = isBright ? 0.42 : 0.72;
      pipeline.bloomPass.radius = 0.65;
      pipeline.bloomPass.threshold = 0.78;
    } else if (hallTheme === 'atmos') {
      pipeline.bloomPass.strength = isBright ? 0.36 : 0.56;
      pipeline.bloomPass.radius = 0.58;
      pipeline.bloomPass.threshold = 0.82;
    } else {
      pipeline.bloomPass.strength = isBright ? 0.38 : 0.62;
      pipeline.bloomPass.radius = 0.68;
      pipeline.bloomPass.threshold = 0.8;
    }
  }, [pipeline, hallTheme, houseLights]);

  useEffect(() => {
    return () => {
      pipeline?.composer.dispose();
    };
  }, [pipeline]);

  // Priority 1 replaces R3F default render pass with our Bloom EffectComposer on desktop GPU devices
  useFrame(() => {
    if (pipeline) {
      pipeline.composer.render();
    }
  }, skipPost ? 0 : 1);

  return null;
}
