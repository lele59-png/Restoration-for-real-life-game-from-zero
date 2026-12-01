import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Flashlight,
  Info,
  RotateCcw,
  RotateCw,
  Search,
} from 'lucide-react';
import { getPhoneModelSpec, isSmartphoneDevice } from '../data/phoneModels';
import {
  getVisualInspectionPoints,
  getVisualInspectionUiText,
} from '../data/visualInspection';
import { getLocalizedDeviceCase } from '../i18n/deviceLocalization';
import { buildDeviceModel, BuiltDeviceAssembly } from '../engine/deviceModels';
import { repairAudio } from '../engine/audio';
import { getGpuProbeInfo } from '../engine/gpuProbe';
import {
  AppLanguage,
  DeviceId,
  PhoneFaultType,
  PhoneModelId,
  VisualCheckPoint,
} from '../types/repair';

interface VisualInspectionModalProps {
  open: boolean;
  deviceId: DeviceId;
  phoneModelId?: PhoneModelId;
  phoneFault?: PhoneFaultType;
  language: AppLanguage;
  customerName?: string;
  complaint?: string;
  onCompleteInspection: (summaryLines: string[], checkedZones: string[]) => void;
  onBack: () => void;
}

const _scratchProj = new THREE.Vector3();
const _scratchCamPos = new THREE.Vector3();
const _scratchGoalPos = new THREE.Vector3();
const _scratchGoalTarget = new THREE.Vector3();
const _scratchNdc = new THREE.Vector2();

export function VisualInspectionModal({
  open,
  deviceId,
  phoneModelId,
  phoneFault,
  language,
  customerName,
  complaint,
  onCompleteInspection,
  onBack,
}: VisualInspectionModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const markerDomRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const points = useMemo(
    () => getVisualInspectionPoints(deviceId, language, phoneFault, phoneModelId),
    [deviceId, language, phoneFault, phoneModelId],
  );
  const ui = useMemo(() => getVisualInspectionUiText(language), [language]);
  const localizedCase = useMemo(
    () => getLocalizedDeviceCase(deviceId, language, phoneFault, phoneModelId),
    [deviceId, language, phoneFault, phoneModelId],
  );
  const phoneSpec = useMemo(
    () => (isSmartphoneDevice(deviceId) ? getPhoneModelSpec(phoneModelId, deviceId) : null),
    [deviceId, phoneModelId],
  );

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [flipped, setFlipped] = useState(false);

  // Live refs read by Three.js animation loop without rebuilding the scene
  const selectedIdxRef = useRef(selectedIdx);
  const checkedIdsRef = useRef(checkedIds);
  const flashlightRef = useRef(flashlightOn);
  const flippedRef = useRef(flipped);
  const focusTriggerRef = useRef<VisualCheckPoint | null>(null);
  const resetViewTriggerRef = useRef(false);

  selectedIdxRef.current = selectedIdx;
  checkedIdsRef.current = checkedIds;
  flashlightRef.current = flashlightOn;
  flippedRef.current = flipped;

  // Reset inspection progress whenever modal opens on a target device
  useEffect(() => {
    if (!open) return;
    setSelectedIdx(0);
    setCheckedIds([]);
    setFlashlightOn(true);
    setFlipped(Boolean(points[0]?.flipDevice));
    focusTriggerRef.current = points[0] ?? null;
  }, [open, deviceId, phoneModelId, phoneFault, points]);

  useEffect(() => {
    if (!open || !mountRef.current) return;
    const container = mountRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;
    const gpuProbe = getGpuProbeInfo();

    const renderer = new THREE.WebGLRenderer({
      antialias: !gpuProbe.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(
      gpuProbe.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75),
    );
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080d16);
    scene.fog = new THREE.FogExp2(0x080d16, 0.045);

    const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 50);
    camera.position.set(0.3, 2.75, 3.15);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !gpuProbe.isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.65;
    controls.maxDistance = 7.4;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI * 0.92;
    controls.target.set(0, 0.16, 0);

    let camAutoTransition = false;
    controls.addEventListener('start', () => {
      camAutoTransition = false;
    });

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 1.1;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xc7dcff, 0x0f172a, 0.72);
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.45);
    keyLight.position.set(3.0, 5.5, 3.2);
    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.65);
    rimLight.position.set(-3.4, 2.5, -3.2);
    scene.add(hemi, keyLight, rimLight);

    // Inspection Flashlight SpotLight follows camera and illuminates surface defects clearly
    const flashlight = new THREE.SpotLight(0xfffbeb, 5.5, 16, Math.PI * 0.24, 0.45, 1.2);
    flashlight.position.copy(camera.position);
    scene.add(flashlight);
    scene.add(flashlight.target);

    // Subtle recessed inspection mat below flip clearance
    const trayGeo = new THREE.CylinderGeometry(2.65, 2.75, 0.06, 40);
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.78,
      metalness: 0.18,
    });
    const trayMesh = new THREE.Mesh(trayGeo, trayMat);
    trayMesh.position.y = -0.34;
    scene.add(trayMesh);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const assembly: BuiltDeviceAssembly = buildDeviceModel(
      deviceId,
      maxAniso,
      gpuProbe.isSoftwareGl,
      phoneModelId,
      phoneFault,
    );
    scene.add(assembly.root);

    // Create 3D inspection marker pins attached directly to assembly.root so they flip with the chassis
    const markerGeos: THREE.BufferGeometry[] = [];
    const markerMats: THREE.Material[] = [];
    const markerSpheres: THREE.Mesh[] = [];
    const markerRings: THREE.Mesh[] = [];
    const markerGroups: THREE.Group[] = [];

    const sphereGeo = new THREE.SphereGeometry(0.068, 16, 16);
    const ringGeo = new THREE.RingGeometry(0.095, 0.135, 24);
    markerGeos.push(sphereGeo, ringGeo);

    points.forEach((pt, idx) => {
      const grp = new THREE.Group();
      grp.position.set(pt.markerLocalPos[0], pt.markerLocalPos[1], pt.markerLocalPos[2]);
      const colHex =
        pt.severity === 'critical' ? 0xf87171 : pt.severity === 'warning' ? 0xfbbf24 : 0x38bdf8;
      const sMat = new THREE.MeshStandardMaterial({
        color: colHex,
        emissive: colHex,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      });
      const rMat = new THREE.MeshBasicMaterial({
        color: colHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      markerMats.push(sMat, rMat);

      const sphere = new THREE.Mesh(sphereGeo, sMat);
      sphere.userData.visualZoneIndex = idx;
      const ring = new THREE.Mesh(ringGeo, rMat);
      ring.rotation.x = pt.zone === 'ports_buttons' ? 0 : -Math.PI / 2;
      grp.add(sphere, ring);
      assembly.root.add(grp);
      markerGroups.push(grp);
      markerSpheres.push(sphere);
      markerRings.push(ring);
    });

    const raycaster = new THREE.Raycaster();
    let pointerDownX = 0;
    let pointerDownY = 0;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (dist > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _scratchNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      _scratchNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(_scratchNdc, camera);
      const hits = raycaster.intersectObjects(markerSpheres, false);
      if (hits[0]) {
        const idx = hits[0].object.userData.visualZoneIndex as number | undefined;
        if (typeof idx === 'number' && points[idx]) {
          repairAudio.unlock();
          repairAudio.playMultimeterDialClick();
          setSelectedIdx(idx);
          setFlipped(points[idx].flipDevice);
          focusTriggerRef.current = points[idx];
        }
      }
    };

    const onResize = () => {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
    resizeObs?.observe(container);
    window.addEventListener('resize', onResize);

    let flipCurrent = flippedRef.current ? 1 : 0;
    let lastTs = performance.now();
    let rafId = 0;
    let disposed = false;

    const animate = () => {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min(0.06, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const elapsed = now / 1000;

      // Smooth front/back flip rotation
      const targetFlip = flippedRef.current ? 1 : 0;
      flipCurrent = THREE.MathUtils.damp(flipCurrent, targetFlip, 6.2, delta);
      if (deviceId === 'monitor') {
        assembly.root.rotation.z = flipCurrent * Math.PI;
        assembly.root.position.y = flipCurrent * 0.42;
      } else {
        assembly.root.rotation.z = flipCurrent * Math.PI;
        assembly.root.position.y = flipCurrent * 0.26;
      }

      // Apply camera preset / focus transitions
      if (resetViewTriggerRef.current) {
        resetViewTriggerRef.current = false;
        _scratchGoalTarget.set(0, 0.16, 0);
        _scratchGoalPos.set(0.35, 2.75, 3.15);
        camAutoTransition = true;
      } else if (focusTriggerRef.current) {
        const pt = focusTriggerRef.current;
        focusTriggerRef.current = null;
        const r = pt.focusZoom;
        const pitch = pt.focusPitch;
        const yaw = pt.focusYaw;
        _scratchGoalPos.set(
          Math.sin(yaw) * Math.cos(pitch) * r,
          Math.sin(pitch) * r + 0.2,
          Math.cos(yaw) * Math.cos(pitch) * r,
        );
        _scratchGoalTarget.set(
          pt.flipDevice ? -pt.markerLocalPos[0] * 0.45 : pt.markerLocalPos[0] * 0.45,
          0.16,
          pt.markerLocalPos[2] * 0.45,
        );
        camAutoTransition = true;
      }

      if (camAutoTransition) {
        const alpha = 1 - Math.exp(-6.8 * delta);
        camera.position.lerp(_scratchGoalPos, alpha);
        controls.target.lerp(_scratchGoalTarget, alpha);
        if (
          camera.position.distanceTo(_scratchGoalPos) < 0.02 &&
          controls.target.distanceTo(_scratchGoalTarget) < 0.02
        ) {
          camAutoTransition = false;
        }
      }

      controls.update();

      // Update inspection flashlight beam
      flashlight.intensity = flashlightRef.current ? 6.2 : 0;
      _scratchCamPos.copy(camera.position);
      flashlight.position.copy(_scratchCamPos);
      flashlight.target.position.copy(controls.target);
      flashlight.target.updateMatrixWorld();

      // Pulse marker visuals & project crisp HTML indicator pins
      const activeIdx = selectedIdxRef.current;
      const checked = checkedIdsRef.current;
      const cw = container.clientWidth || 640;
      const ch = container.clientHeight || 420;

      for (let i = 0; i < markerGroups.length; i++) {
        const pt = points[i];
        const isChecked = checked.includes(pt.id);
        const isSelected = i === activeIdx;
        const ring = markerRings[i];
        const sphere = markerSpheres[i];
        const sMat = sphere.material as THREE.MeshStandardMaterial;
        const rMat = ring.material as THREE.MeshBasicMaterial;

        const baseHex = isChecked
          ? 0x10b981
          : pt.severity === 'critical'
            ? 0xef4444
            : pt.severity === 'warning'
              ? 0xf59e0b
              : 0x38bdf8;
        sMat.color.setHex(baseHex);
        sMat.emissive.setHex(baseHex);
        sMat.emissiveIntensity = isSelected ? 1.45 : isChecked ? 0.55 : 0.85;
        rMat.color.setHex(baseHex);

        const pulse = isSelected ? 1.2 + Math.sin(elapsed * 6.5) * 0.18 : 0.92;
        ring.scale.set(pulse, pulse, 1);

        const domBtn = markerDomRefs.current[i];
        if (domBtn) {
          markerGroups[i].getWorldPosition(_scratchProj);
          _scratchProj.project(camera);
          const visible = _scratchProj.z < 1 && _scratchProj.z > -1;
          if (visible) {
            const px = (_scratchProj.x * 0.5 + 0.5) * cw;
            const py = (-_scratchProj.y * 0.5 + 0.5) * ch;
            domBtn.style.opacity = '1';
            domBtn.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -135%)`;
          } else {
            domBtn.style.opacity = '0';
          }
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      resizeObs?.disconnect();
      controls.dispose();
      assembly.dispose();
      trayGeo.dispose();
      trayMat.dispose();
      markerGeos.forEach((g) => g.dispose());
      markerMats.forEach((m) => m.dispose());
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [open, deviceId, phoneModelId, phoneFault, points]);

  if (!open) return null;

  const activePoint = points[selectedIdx] ?? points[0];
  const allChecked = points.every((pt) => checkedIds.includes(pt.id));
  const isActiveChecked = activePoint ? checkedIds.includes(activePoint.id) : false;

  const handleSelectZone = (idx: number) => {
    const pt = points[idx];
    if (!pt) return;
    repairAudio.unlock();
    repairAudio.playMultimeterDialClick();
    setSelectedIdx(idx);
    setFlipped(pt.flipDevice);
    focusTriggerRef.current = pt;
  };

  const handleConfirmZone = () => {
    if (!activePoint) return;
    repairAudio.unlock();
    repairAudio.playHintChime();
    const nextChecked = checkedIds.includes(activePoint.id)
      ? checkedIds
      : [...checkedIds, activePoint.id];
    setCheckedIds(nextChecked);

    // Automatically focus next unchecked zone for fluid workflow
    const nextUncheckedIdx = points.findIndex((p) => !nextChecked.includes(p.id));
    if (nextUncheckedIdx !== -1) {
      const nextPt = points[nextUncheckedIdx];
      setSelectedIdx(nextUncheckedIdx);
      setFlipped(nextPt.flipDevice);
      focusTriggerRef.current = nextPt;
    }
  };

  const handleEnterWorkbench = () => {
    repairAudio.unlock();
    repairAudio.playEsdSnap();
    const summaryLines = points.map((pt) => `${pt.title}: ${pt.visualFinding}`);
    onCompleteInspection(summaryLines, checkedIds);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#070b12] text-slate-100"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 border-b border-slate-800 bg-[#0c1320] px-3 py-2 @[640px]:px-5 @[640px]:py-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden @[520px]:inline">{ui.backBtn}</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-400">
              <span>{ui.badge}</span>
              {customerName && (
                <span className="truncate text-sky-300 font-semibold normal-case tracking-normal">
                  · {customerName}
                </span>
              )}
            </div>
            <h1 className="font-display text-sm @[640px]:text-base font-bold text-white truncate">
              {phoneSpec ? `${phoneSpec.name} — ${ui.title}` : `${localizedCase.name} — ${ui.title}`}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`rounded-lg border px-2.5 py-1 font-mono-tabular text-[11px] font-bold ${
              allChecked
                ? 'border-emerald-500/55 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/45 bg-amber-500/15 text-amber-200'
            }`}
          >
            {ui.progressLabel(checkedIds.length, points.length)}
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col @[760px]:flex-row">
        {/* Left: 3D Exterior Inspection Stage */}
        <div className="relative flex-1 min-h-[220px] bg-[#080d16] overflow-hidden">
          <div ref={mountRef} className="absolute inset-0" />

          {/* Floating Numbered 3D Pin Callouts */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {points.map((pt, idx) => {
              const isChecked = checkedIds.includes(pt.id);
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={pt.id}
                  ref={(el) => {
                    markerDomRefs.current[idx] = el;
                  }}
                  onClick={() => handleSelectZone(idx)}
                  className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold shadow-lg transition-colors ${
                    isChecked
                      ? 'border-emerald-400 bg-emerald-950/90 text-emerald-200'
                      : isSelected
                        ? 'border-amber-400 bg-amber-950/95 text-amber-200'
                        : pt.severity === 'critical'
                          ? 'border-red-400/80 bg-[#2a1015]/95 text-red-100'
                          : 'border-sky-400/80 bg-[#0d192a]/95 text-sky-100'
                  }`}
                >
                  {isChecked ? (
                    <Check className="h-3 w-3 text-emerald-300" />
                  ) : (
                    <Search className="h-2.5 w-2.5" />
                  )}
                  <span>#{idx + 1}</span>
                </button>
              );
            })}
          </div>

          {/* Top-Left Customer Complaint Context */}
          {complaint && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 max-w-sm rounded-lg border border-slate-700/80 bg-[#0d1421]/92 px-3 py-1.5 text-[11px] text-slate-200 shadow-lg">
              <span className="font-bold text-amber-300">{localizedCase.subtitle}: </span>
              <span>{complaint}</span>
            </div>
          )}

          {/* Bottom-Left 3D Inspection Controls */}
          <div className="absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setFlipped((f) => !f)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold shadow-lg transition-colors ${
                  flipped
                    ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                    : 'border-slate-700 bg-[#0f1726]/95 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>{flipped ? ui.flipBackBtn : ui.flipFrontBtn}</span>
              </button>

              <button
                onClick={() => setFlashlightOn((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold shadow-lg transition-colors ${
                  flashlightOn
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-[#0f1726]/95 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Flashlight className="h-3.5 w-3.5" />
                <span>{ui.flashlightBtn}</span>
              </button>

              <button
                onClick={() => {
                  resetViewTriggerRef.current = true;
                }}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1726]/95 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 shadow-lg transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{ui.resetViewBtn}</span>
              </button>
            </div>

            <div className="hidden @[960px]:block rounded-lg border border-slate-800 bg-[#0c1320]/90 px-2.5 py-1 text-[10px] text-slate-400">
              {ui.dragHint}
            </div>
          </div>
        </div>

        {/* Right: Findings Checklist & Proceed to Workbench */}
        <aside className="w-full @[760px]:w-[360px] @[1080px]:w-[420px] border-t @[760px]:border-t-0 @[760px]:border-l border-slate-800 bg-[#0d1420] flex flex-col min-h-0 max-h-[48vh] @[760px]:max-h-none">
          <div className="flex-1 overflow-y-auto modal-scroll p-3 @[640px]:p-4 space-y-3">
            <div>
              <p className="text-xs text-slate-300 leading-relaxed">{ui.subtitle}</p>
            </div>

            {/* Zone Buttons */}
            <div className="grid grid-cols-1 gap-1.5">
              {points.map((pt, idx) => {
                const isChecked = checkedIds.includes(pt.id);
                const isSelected = idx === selectedIdx;
                return (
                  <button
                    key={pt.id}
                    onClick={() => handleSelectZone(idx)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? 'border-amber-400/75 bg-amber-500/12 text-white'
                        : isChecked
                          ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-100 hover:bg-emerald-950/35'
                          : 'border-slate-800 bg-[#121b2b] text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isChecked ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : pt.severity === 'critical' ? (
                        <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
                      ) : (
                        <Eye className="h-4 w-4 text-sky-400 shrink-0" />
                      )}
                      <span className="text-xs font-semibold truncate">{pt.title}</span>
                    </div>
                    {isChecked && (
                      <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 shrink-0">
                        {ui.checkedBtn}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Zone Detail Card */}
            {activePoint && (
              <div className="rounded-xl border border-slate-700/80 bg-[#0a101a] p-3 space-y-2.5">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                    {ui.howToTitle}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{activePoint.howToCheck}</p>
                </div>

                <div
                  className={`rounded-lg border p-2.5 space-y-1 ${
                    activePoint.severity === 'critical'
                      ? 'border-red-500/45 bg-red-950/30'
                      : activePoint.severity === 'warning'
                        ? 'border-amber-500/45 bg-amber-950/25'
                        : 'border-sky-500/35 bg-sky-950/25'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-200">
                    {activePoint.severity === 'critical' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                    ) : (
                      <Info className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    )}
                    <span>{ui.findingTitle}</span>
                  </div>
                  <p className="text-xs font-medium text-white leading-relaxed">
                    {activePoint.visualFinding}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#101827] px-2.5 py-1.5 text-[11px]">
                  <span className="text-slate-400">{ui.suspectLabel}:</span>
                  <span className="font-semibold text-amber-300 text-right">
                    {activePoint.suspectedPart}
                  </span>
                </div>

                <button
                  onClick={handleConfirmZone}
                  className={`w-full flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                    isActiveChecked
                      ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isActiveChecked ? ui.checkedBtn : ui.checkBtn}</span>
                </button>
              </div>
            )}
          </div>

          {/* Sticky Bottom CTA */}
          <div className="border-t border-slate-800 bg-[#0b111c] p-3 space-y-2 shrink-0">
            <p className="text-[11px] text-slate-300 leading-snug">
              {allChecked ? ui.enterBenchReadyHint : ui.enterBenchNeedCheckHint}
            </p>
            <button
              onClick={handleEnterWorkbench}
              disabled={!allChecked}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs @[640px]:text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
            >
              <span>{ui.enterBenchBtn}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
