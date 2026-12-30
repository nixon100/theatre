import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  HALL_CONFIG,
  SCREEN_CONFIG,
  SECTION_CAMERA_PRESETS,
  type SeatDefinition,
} from '../shared/theatreConfig';
import { detectSoftwareGl } from './proceduralTextures';

export type CameraMode = 'orbit' | 'top' | 'pov';
export type SectionFocus = keyof typeof SECTION_CAMERA_PRESETS;

interface CameraRigProps {
  mode: CameraMode;
  sectionFocus: SectionFocus;
  transitionNonce: number;
  povSeat: SeatDefinition | null;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

export function CameraRig({
  mode,
  sectionFocus,
  transitionNonce,
  povSeat,
}: CameraRigProps) {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const isTransitioningRef = useRef(true);
  const transitionElapsedRef = useRef(0);
  const desiredPosRef = useRef(new THREE.Vector3(...SECTION_CAMERA_PRESETS.overview.position));
  const desiredLookRef = useRef(new THREE.Vector3(...SECTION_CAMERA_PRESETS.overview.target));
  const desiredFovRef = useRef<number>(SECTION_CAMERA_PRESETS.overview.fov);
  const isSoftwareGl = detectSoftwareGl();

  // Head-look offset in POV mode (allows gentle natural looking around from seat)
  const povYawOffsetRef = useRef(0);
  const povPitchOffsetRef = useRef(0);
  const povDraggingRef = useRef(false);
  const lastDragRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Recalculate camera goal whenever mode, sectionFocus, povSeat, or reset nonce changes
  useEffect(() => {
    povYawOffsetRef.current = 0;
    povPitchOffsetRef.current = 0;

    if (mode === 'pov' && povSeat) {
      desiredPosRef.current.set(...povSeat.eyePosition);
      desiredLookRef.current.set(0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z);
      desiredFovRef.current = 54;
    } else if (mode === 'top') {
      const preset = SECTION_CAMERA_PRESETS.top;
      desiredPosRef.current.set(...preset.position);
      desiredLookRef.current.set(...preset.target);
      desiredFovRef.current = preset.fov;
    } else {
      const preset = SECTION_CAMERA_PRESETS[sectionFocus] ?? SECTION_CAMERA_PRESETS.overview;
      desiredPosRef.current.set(...preset.position);
      desiredLookRef.current.set(...preset.target);
      desiredFovRef.current = preset.fov;
    }

    transitionElapsedRef.current = 0;
    isTransitioningRef.current = true;
  }, [mode, sectionFocus, povSeat, transitionNonce]);

  // Subtle head-turn mouse drag when seated in POV mode
  useEffect(() => {
    if (mode !== 'pov') return;
    const dom = gl.domElement;

    const onDown = (e: PointerEvent) => {
      povDraggingRef.current = true;
      lastDragRef.current = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!povDraggingRef.current) return;
      const dx = e.clientX - lastDragRef.current.x;
      const dy = e.clientY - lastDragRef.current.y;
      lastDragRef.current = { x: e.clientX, y: e.clientY };
      povYawOffsetRef.current = THREE.MathUtils.clamp(
        povYawOffsetRef.current - dx * 0.0028,
        -0.55,
        0.55
      );
      povPitchOffsetRef.current = THREE.MathUtils.clamp(
        povPitchOffsetRef.current - dy * 0.0022,
        -0.28,
        0.3
      );
    };
    const onUp = () => {
      povDraggingRef.current = false;
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [mode, gl]);

  // Stop fighting user if they start orbiting manually
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const handleStart = () => {
      isTransitioningRef.current = false;
    };
    controls.addEventListener('start', handleStart);
    return () => {
      controls.removeEventListener('start', handleStart);
    };
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.08);
    const controls = controlsRef.current;
    const persp = camera as THREE.PerspectiveCamera;

    // Smoothly damp FOV
    if (Math.abs(persp.fov - desiredFovRef.current) > 0.05) {
      persp.fov = THREE.MathUtils.damp(persp.fov, desiredFovRef.current, 6, dt);
      persp.updateProjectionMatrix();
    }

    if (mode === 'pov' && povSeat) {
      // Smoothly seat camera at exact eye level
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPosRef.current.x, 7.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPosRef.current.y, 7.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPosRef.current.z, 7.5, dt);

      // Compute screen look target + subtle natural head-turn offset
      _targetLook.copy(desiredLookRef.current);
      const dist = Math.max(6, camera.position.distanceTo(_targetLook));
      _targetLook.x += Math.sin(povYawOffsetRef.current) * dist * 0.72;
      _targetLook.y += Math.sin(povPitchOffsetRef.current) * dist * 0.52;

      if (controls) {
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 9, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 9, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 9, dt);
        camera.lookAt(controls.target);
      } else {
        camera.lookAt(_targetLook);
      }
      return;
    }

    if (isTransitioningRef.current && controls) {
      transitionElapsedRef.current += dt;
      const speed = 6.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPosRef.current.x, speed, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPosRef.current.y, speed, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPosRef.current.z, speed, dt);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredLookRef.current.x, speed, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredLookRef.current.y, speed, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredLookRef.current.z, speed, dt);

      const arrived =
        camera.position.distanceTo(desiredPosRef.current) < 0.06 &&
        controls.target.distanceTo(desiredLookRef.current) < 0.06;

      if (arrived || transitionElapsedRef.current >= 0.95) {
        camera.position.copy(desiredPosRef.current);
        controls.target.copy(desiredLookRef.current);
        controls.update();
        isTransitioningRef.current = false;
      }
    }

    // Clamp OrbitControls & camera position strictly inside the auditorium bounds
    if (controls && mode === 'orbit') {
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -8.8, 8.8);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.8, 6.2);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -10.5, 11.8);

      _targetPos.copy(camera.position);
      _targetPos.x = THREE.MathUtils.clamp(_targetPos.x, -HALL_CONFIG.halfWidth + 0.75, HALL_CONFIG.halfWidth - 0.75);
      _targetPos.y = THREE.MathUtils.clamp(_targetPos.y, 1.15, HALL_CONFIG.ceilingY - 0.7);
      _targetPos.z = THREE.MathUtils.clamp(_targetPos.z, -11.4, HALL_CONFIG.backZ - 0.75);
      camera.position.copy(_targetPos);
    } else if (controls && mode === 'top') {
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -6.5, 6.5);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.5, 3.5);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -6.5, 8.5);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={mode !== 'pov'}
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      enableRotate={mode === 'orbit'}
      enablePan
      enableZoom
      minDistance={mode === 'top' ? 11 : 3.2}
      maxDistance={mode === 'top' ? 28 : 22}
      minPolarAngle={mode === 'top' ? 0.04 : 0.18}
      maxPolarAngle={mode === 'top' ? 0.35 : Math.PI * 0.62}
      rotateSpeed={0.65}
      zoomSpeed={0.85}
      panSpeed={0.75}
    />
  );
}
