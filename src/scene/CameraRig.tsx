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
  povYawDeg: number;
  onPovYawChange: (deg: number) => void;
}

const _targetPos = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export function CameraRig({
  mode,
  sectionFocus,
  transitionNonce,
  povSeat,
  povYawDeg,
  onPovYawChange,
}: CameraRigProps) {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const isTransitioningRef = useRef(true);
  const desiredPosRef = useRef(new THREE.Vector3(...SECTION_CAMERA_PRESETS.overview.position));
  const desiredLookRef = useRef(new THREE.Vector3(...SECTION_CAMERA_PRESETS.overview.target));
  const desiredFovRef = useRef<number>(SECTION_CAMERA_PRESETS.overview.fov);
  const isSoftwareGl = detectSoftwareGl();

  // Full 180-degree horizontal look-around (-90° to +90°) + vertical pitch in Seat POV
  const baseYawRef = useRef(0);
  const basePitchRef = useRef(0);
  const targetYawOffsetRef = useRef(0);
  const currentYawOffsetRef = useRef(0);
  const targetPitchOffsetRef = useRef(0);
  const currentPitchOffsetRef = useRef(0);

  const povDraggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastDragRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const onPovYawChangeRef = useRef(onPovYawChange);
  onPovYawChangeRef.current = onPovYawChange;

  // Sync external 180° slider changes into camera target yaw
  useEffect(() => {
    if (mode !== 'pov') return;
    const rad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(povYawDeg, -90, 90));
    if (Math.abs(targetYawOffsetRef.current - rad) > 0.012) {
      targetYawOffsetRef.current = rad;
    }
  }, [povYawDeg, mode]);

  // Recalculate camera goal whenever mode, sectionFocus, povSeat, or reset nonce changes
  useEffect(() => {
    if (mode === 'pov' && povSeat) {
      desiredPosRef.current.set(...povSeat.eyePosition);
      desiredLookRef.current.set(0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z);
      desiredFovRef.current = 58;

      // Compute natural baseline yaw/pitch looking straight from this seat to screen center
      const dx = 0 - povSeat.eyePosition[0];
      const dy = SCREEN_CONFIG.centerY - povSeat.eyePosition[1];
      const dz = SCREEN_CONFIG.z - povSeat.eyePosition[2];
      const horizDist = Math.hypot(dx, dz);
      baseYawRef.current = Math.atan2(-dx, -dz);
      basePitchRef.current = Math.atan2(dy, horizDist);

      targetYawOffsetRef.current = 0;
      targetPitchOffsetRef.current = 0;
      onPovYawChangeRef.current(0);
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

    isTransitioningRef.current = true;
  }, [mode, sectionFocus, povSeat, transitionNonce]);

  // Full 180° mouse + touch drag look-around when seated in Seat POV mode
  useEffect(() => {
    if (mode !== 'pov') return;
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (activePointerIdRef.current !== null) return;
      activePointerIdRef.current = e.pointerId;
      povDraggingRef.current = true;
      lastDragRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!povDraggingRef.current || e.pointerId !== activePointerIdRef.current) return;
      const dx = e.clientX - lastDragRef.current.x;
      const dy = e.clientY - lastDragRef.current.y;
      lastDragRef.current = { x: e.clientX, y: e.clientY };

      // Full 180° sweep: -90° (-PI/2) to +90° (+PI/2)
      targetYawOffsetRef.current = THREE.MathUtils.clamp(
        targetYawOffsetRef.current + dx * 0.0052,
        -Math.PI / 2,
        Math.PI / 2
      );
      targetPitchOffsetRef.current = THREE.MathUtils.clamp(
        targetPitchOffsetRef.current + dy * 0.0038,
        -0.55,
        0.58
      );

      const deg = Math.round(THREE.MathUtils.radToDeg(targetYawOffsetRef.current));
      onPovYawChangeRef.current(deg);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== activePointerIdRef.current) return;
      povDraggingRef.current = false;
      activePointerIdRef.current = null;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [mode, gl]);

  // Cancel scripted fly-to as soon as user starts dragging/panning manually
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

  // Configure OrbitControls mouse/touch mappings cleanly per mode:
  // - Orbit mode: drag rotates, two-finger/right-drag pans smoothly across EVERY row A–L
  // - Top View mode: single-finger / left-drag directly PANS smoothly across rows A–L like a map!
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (mode === 'top') {
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
      controls.touches = {
        ONE: THREE.TOUCH.PAN,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };
    } else {
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      };
      controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };
    }
  }, [mode]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.08);
    const controls = controlsRef.current;
    const persp = camera as THREE.PerspectiveCamera;

    if (Math.abs(persp.fov - desiredFovRef.current) > 0.05) {
      persp.fov = THREE.MathUtils.damp(persp.fov, desiredFovRef.current, 7, dt);
      persp.updateProjectionMatrix();
    }

    if (mode === 'pov' && povSeat) {
      // Smoothly glide camera directly into the selected seat's eye level
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPosRef.current.x, 7.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPosRef.current.y, 7.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPosRef.current.z, 7.5, dt);

      // Smoothly damp 180° yaw & vertical pitch rotation
      currentYawOffsetRef.current = THREE.MathUtils.damp(
        currentYawOffsetRef.current,
        targetYawOffsetRef.current,
        10,
        dt
      );
      currentPitchOffsetRef.current = THREE.MathUtils.damp(
        currentPitchOffsetRef.current,
        targetPitchOffsetRef.current,
        10,
        dt
      );

      // Apply clean spherical yaw/pitch look vector (works across full 180° without gimbal warp!)
      const finalYaw = baseYawRef.current - currentYawOffsetRef.current;
      const finalPitch = THREE.MathUtils.clamp(
        basePitchRef.current + currentPitchOffsetRef.current,
        -0.75,
        0.85
      );
      _euler.set(finalPitch, finalYaw, 0, 'YXZ');
      _lookDir.set(0, 0, -1).applyEuler(_euler);

      const lookX = camera.position.x + _lookDir.x * 12;
      const lookY = camera.position.y + _lookDir.y * 12;
      const lookZ = camera.position.z + _lookDir.z * 12;

      if (controls) {
        controls.target.set(lookX, lookY, lookZ);
      }
      camera.lookAt(lookX, lookY, lookZ);
      return;
    }

    if (isTransitioningRef.current && controls) {
      const speed = 7.0;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPosRef.current.x, speed, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPosRef.current.y, speed, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPosRef.current.z, speed, dt);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredLookRef.current.x, speed, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredLookRef.current.y, speed, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredLookRef.current.z, speed, dt);

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.05 &&
        controls.target.distanceTo(desiredLookRef.current) < 0.05
      ) {
        isTransitioningRef.current = false;
      }
    }

    // Generous, wall-safe clamping so users can drag & zoom freely to Row A (front) AND Row L (last balcony row)!
    if (controls && mode === 'orbit') {
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -10.4, 10.4);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.15, 6.4);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -8.5, 13.4);

      _targetPos.copy(camera.position);
      _targetPos.x = THREE.MathUtils.clamp(_targetPos.x, -HALL_CONFIG.halfWidth + 0.45, HALL_CONFIG.halfWidth - 0.45);
      _targetPos.y = THREE.MathUtils.clamp(_targetPos.y, 0.85, HALL_CONFIG.ceilingY - 0.45);
      _targetPos.z = THREE.MathUtils.clamp(_targetPos.z, -11.8, HALL_CONFIG.backZ - 0.35);
      camera.position.copy(_targetPos);
    } else if (controls && mode === 'top') {
      // Allow dragging cleanly over every row from screen edge (-11) to rear VIP balcony (+14)
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -9.8, 9.8);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.0, 5.2);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -10.5, 13.6);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={mode !== 'pov'}
      enableDamping={!isSoftwareGl}
      dampingFactor={0.075}
      enableRotate={mode === 'orbit'}
      enablePan
      screenSpacePanning={mode === 'orbit'}
      enableZoom
      minDistance={mode === 'top' ? 6.5 : 1.65}
      maxDistance={mode === 'top' ? 30 : 25}
      minPolarAngle={mode === 'top' ? 0.02 : 0.14}
      maxPolarAngle={mode === 'top' ? 0.35 : Math.PI / 2 - 0.03}
      rotateSpeed={0.72}
      zoomSpeed={0.95}
      panSpeed={1.15}
    />
  );
}
