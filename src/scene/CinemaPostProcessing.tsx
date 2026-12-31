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

    const composer = new EffectComposer(gl);
    const renderPass = new RenderPass(scene, camera);

    // Half-resolution bloom target delivers lush photographic halation at 4x less GPU cost
    const bloomW = Math.max(1, Math.floor(size.width / 2));
    const bloomH = Math.max(1, Math.floor(size.height / 2));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(bloomW, bloomH),
      0.6,
      0.62,
      0.8
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    return { composer, bloomPass };
  }, [gl, scene, camera, isSoftwareGl]);

  // Keep composer resolution synced smoothly with viewport resize
  useEffect(() => {
    if (!pipeline) return;
    const maxDpr = isLowPower ? 1.15 : 1.5;
    pipeline.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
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
      pipeline.bloomPass.strength = isBright ? 0.36 : 0.68;
      pipeline.bloomPass.radius = 0.64;
      pipeline.bloomPass.threshold = 0.78;
    } else if (hallTheme === 'atmos') {
      pipeline.bloomPass.strength = isBright ? 0.32 : 0.54;
      pipeline.bloomPass.radius = 0.58;
      pipeline.bloomPass.threshold = 0.82;
    } else {
      pipeline.bloomPass.strength = isBright ? 0.34 : 0.62;
      pipeline.bloomPass.radius = 0.68;
      pipeline.bloomPass.threshold = 0.79;
    }
  }, [pipeline, hallTheme, houseLights]);

  useEffect(() => {
    return () => {
      pipeline?.composer.dispose();
    };
  }, [pipeline]);

  // Priority 1 replaces default R3F pass with our ACES + Bloom EffectComposer on GPU devices
  useFrame(() => {
    if (pipeline) {
      pipeline.composer.render();
    }
  }, isSoftwareGl ? 0 : 1);

  return null;
}
