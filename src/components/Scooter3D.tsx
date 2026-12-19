import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface Scooter3DProps {
  lightsOn: boolean;
  frontMotorOn: boolean;
  locked: boolean;
  brake: boolean;
  speedKmh: number;
  mode: number | null;
}

/**
 * Escena WebGL del XT5: modelo 3D procedural con luz de estudio, reflejos,
 * haz de luz, aro de motor delantero, luz de freno, ruedas girando y parallax.
 */
export function Scooter3D(props: Scooter3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(props);
  stateRef.current = props;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFailed(true);
      return;
    }

    const lowPower =
      (navigator.hardwareConcurrency || 8) <= 4 ||
      ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 2;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !lowPower;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
    let camBaseX = 1.25;
    let camBaseY = 1.55;
    let camBaseZ = 5.25;
    camera.position.set(camBaseX, camBaseY, camBaseZ);
    camera.lookAt(0, 0.95, 0);

    scene.add(new THREE.HemisphereLight(0xffe2c8, 0x130b06, 1.15));
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.8);
    keyLight.position.set(4, 6, 6);
    keyLight.castShadow = !lowPower;
    if (keyLight.shadow) {
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
    }
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xff6a1a, 2.6);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xffd9ba, 0.75);
    fillLight.position.set(-3, 2, 5);
    scene.add(fillLight);

    const headSpot = new THREE.SpotLight(0xff9a55, 0, 10, Math.PI / 5, 0.7, 1.2);
    headSpot.position.set(1.15, 1.45, 0.05);
    headSpot.target.position.set(3.4, 0.35, 0.4);
    scene.add(headSpot, headSpot.target);
    const headGlow = new THREE.PointLight(0xff6a1a, 0, 3.2);
    headGlow.position.set(1.05, 1.4, 0.35);
    scene.add(headGlow);

    // Materiales con carácter: negro carrocería satinado, metal, goma y naranja de seguridad.
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x101218,
      metalness: 0.72,
      roughness: 0.25,
      clearcoat: 1,
      clearcoatRoughness: 0.16,
    });
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a2e36,
      metalness: 0.9,
      roughness: 0.32,
      clearcoat: 0.5,
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xb9b5ab, metalness: 1, roughness: 0.24 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0.05, roughness: 0.88 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.05, roughness: 0.8 });
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: 0xff5a0a,
      emissiveIntensity: 0.75,
      metalness: 0.45,
      roughness: 0.28,
    });
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x1c0e05,
      emissive: 0xff7a2f,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffc08a,
      emissive: 0xff7a2f,
      emissiveIntensity: 0.12,
      roughness: 0.2,
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x2a0b06,
      emissive: 0xff4a1a,
      emissiveIntensity: 0.3,
      roughness: 0.3,
    });
    const motorMat = new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: 0xff6a1a,
      emissiveIntensity: 0.2,
      transparent: true,
      opacity: 0.12,
      metalness: 0.4,
      roughness: 0.3,
    });
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: 0xff6a1a,
      emissiveIntensity: 0.35,
      metalness: 0.6,
      roughness: 0.3,
    });
    const frontHubMat = new THREE.MeshStandardMaterial({
      color: 0x2a2e36,
      emissive: 0xff6a1a,
      emissiveIntensity: 0.04,
      metalness: 0.8,
      roughness: 0.36,
    });
    const frontHubOff = new THREE.Color(0x2a2e36);
    const frontHubOn = new THREE.Color(0xff6a1a);

    const scooter = new THREE.Group();
    scooter.position.y = 0.06;
    scooter.rotation.y = 0.16;
    scene.add(scooter);

    const seg = lowPower ? 0.55 : 1;
    const spokeGeo = new THREE.BoxGeometry(0.5, 0.035, 0.16);
    function makeWheel(front: boolean): THREE.Group {
      const wheel = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.115, Math.max(8, Math.round(16 * seg)), Math.max(20, Math.round(48 * seg))), tireMat);
      tire.castShadow = !lowPower;
      wheel.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.15, Math.max(16, Math.round(32 * seg))), rimMat);
      rim.rotation.x = Math.PI / 2;
      wheel.add(rim);
      for (let i = 0; i < 5; i += 1) {
        const spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.rotation.z = (i / 5) * Math.PI;
        wheel.add(spoke);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.19, 20), front ? frontHubMat : hubMat);
      hub.rotation.x = Math.PI / 2;
      wheel.add(hub);
      if (front) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 10, 48), motorMat);
        wheel.add(ring);
      }
      return wheel;
    }

    const rearWheel = makeWheel(false);
    rearWheel.position.set(-1.28, 0.43, 0);
    scooter.add(rearWheel);
    const frontWheel = makeWheel(true);
    frontWheel.position.set(1.34, 0.43, 0);
    scooter.add(frontWheel);

    // Cubrebarro trasero + luz trasera
    const rearFender = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.055, 10, 36, Math.PI * 0.95), frameMat);
    rearFender.position.set(-1.28, 0.43, 0);
    rearFender.rotation.z = Math.PI * 0.03;
    scooter.add(rearFender);
    const tailLight = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.12, 0.2, 3, 0.03), tailMat);
    tailLight.position.set(-1.81, 0.7, 0);
    scooter.add(tailLight);

    // Cubrebarro delantero
    const frontFender = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.045, 8, 28, Math.PI * 0.62), frameMat);
    frontFender.position.set(1.34, 0.43, 0);
    frontFender.rotation.z = Math.PI * 0.18;
    scooter.add(frontFender);

    // Cubierta / deck
    const deck = new THREE.Mesh(new RoundedBoxGeometry(1.74, 0.17, 0.43, 4, 0.075), bodyMat);
    deck.position.set(-0.02, 0.87, 0);
    deck.castShadow = !lowPower;
    scooter.add(deck);
    const grip = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.024, 0.32, 2, 0.01), rubberMat);
    grip.position.set(-0.02, 0.965, 0);
    scooter.add(grip);
    const deckStripe = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.045, 0.445, 2, 0.015), orangeMat);
    deckStripe.position.set(-0.02, 0.81, 0);
    scooter.add(deckStripe);

    // Cuello + stem alto (palo del manubrio) con detalle naranja
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.78, 0.88, 0),
      new THREE.Vector3(0.98, 0.98, 0),
      new THREE.Vector3(1.12, 1.08, 0),
    ]);
    const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 16, 0.09, 12, false), frameMat);
    scooter.add(neck);
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.34, 0.44, 0),
      new THREE.Vector3(1.24, 0.86, 0),
      new THREE.Vector3(1.1, 1.36, 0),
      new THREE.Vector3(0.97, 1.9, 0),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 28, 0.068, 12, false), bodyMat);
    stem.castShadow = !lowPower;
    scooter.add(stem);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 28), orangeMat);
    collar.position.set(1.11, 1.34, 0);
    collar.rotation.x = Math.PI / 2;
    scooter.add(collar);
    const headBadge = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 10, 28), orangeMat);
    headBadge.position.set(1.01, 1.79, 0);
    headBadge.rotation.x = Math.PI / 2;
    scooter.add(headBadge);

    // Manubrio y puños
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.82, 20), frameMat);
    bar.position.set(0.97, 1.9, 0);
    bar.rotation.x = Math.PI / 2;
    scooter.add(bar);
    for (const z of [-0.33, 0.33]) {
      const gripEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 18), rubberMat);
      gripEnd.position.set(0.97, 1.9, z);
      gripEnd.rotation.x = Math.PI / 2;
      scooter.add(gripEnd);
    }

    // Pantalla del manubrio
    const displayBody = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.17, 0.07, 3, 0.035), bodyMat);
    displayBody.position.set(0.93, 2.01, -0.02);
    displayBody.rotation.x = -0.35;
    scooter.add(displayBody);
    const displayScreen = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.085, 0.02, 2, 0.01), screenMat);
    displayScreen.position.set(0.93, 2.018, 0.022);
    displayScreen.rotation.x = -0.35;
    scooter.add(displayScreen);

    // Faro delantero
    const headlight = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.16, 0.21, 3, 0.05), headlightMat);
    headlight.position.set(1.13, 1.45, 0.02);
    scooter.add(headlight);

    // Haz de luz volumétrico
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff8a3d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.2, 24, 1, true), beamMat);
    beam.rotation.z = Math.PI / 2 - 0.12;
    beam.position.set(1.13 + 1.58, 1.18, 0.1);
    beam.visible = false;
    scene.add(beam);

    // Plataforma / escenario
    const platformMat = new THREE.MeshPhysicalMaterial({
      color: 0x040507,
      metalness: 0.1,
      roughness: 0.8,
      clearcoat: 0,
      envMapIntensity: 0.06,
    });
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.86, 2.02, 0.1, 64), platformMat);
    platform.position.y = -0.06;
    platform.receiveShadow = !lowPower;
    scene.add(platform);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x2a1206,
      emissive: 0xff6a1a,
      emissiveIntensity: 1.2,
      metalness: 0.4,
      roughness: 0.3,
    });
    const platformRing = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.02, 10, 96), ringMat);
    platformRing.rotation.x = Math.PI / 2;
    platformRing.position.y = 0.01;
    scene.add(platformRing);
    const platformRing2Mat = new THREE.MeshStandardMaterial({
      color: 0x1d120c,
      emissive: 0xff8a3d,
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.3,
    });
    const platformRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.012, 8, 80), platformRing2Mat);
    platformRing2.rotation.x = Math.PI / 2;
    platformRing2.position.y = 0.008;
    scene.add(platformRing2);

    // Partículas ambientales cálidas
    const particleCount = lowPower ? 14 : 34;
    const positions = new Float32Array(particleCount * 3);
    const basePositions: Array<[number, number, number, number]> = [];
    for (let i = 0; i < particleCount; i += 1) {
      const px = (Math.random() - 0.5) * 7.5;
      const py = 0.35 + Math.random() * 2.6;
      const pz = -1.6 + Math.random() * 2.6;
      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = pz;
      basePositions.push([px, py, pz, 0.15 + Math.random() * 0.3]);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xff8a3d,
      size: 0.035,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let lightMix = 0;
    let motorMix = 0;
    let brakeMix = 0;
    let lockedMix = 0;
    const pointer = { x: 0, y: 0 };
    const onPointerMove = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const resize = () => {
      const width = container.clientWidth || 640;
      const height = container.clientHeight || 460;
      const ratio = width / height;
      renderer.setSize(width, height, false);
      camera.aspect = ratio;
      // En pantallas angostas alejamos la cámara para que entre todo el XT5.
      if (ratio < 0.95) {
        camBaseX = 0.45;
        camBaseY = 1.42;
        camBaseZ = 11.2;
        camera.fov = 32;
      } else if (ratio < 1.3) {
        camBaseX = 0.85;
        camBaseY = 1.5;
        camBaseZ = 7.4;
        camera.fov = 30;
      } else {
        camBaseX = 1.25;
        camBaseY = 1.55;
        camBaseZ = 5.25;
        camera.fov = 30;
      }
      camera.position.set(camBaseX, camBaseY, camBaseZ);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    let raf = 0;
    let lastTime = performance.now();
    const startTime = lastTime;
    const frame = () => {
      const nowMs = performance.now();
      const dt = Math.min(0.05, (nowMs - lastTime) / 1000);
      lastTime = nowMs;
      const t = (nowMs - startTime) / 1000;
      const s = stateRef.current;

      lightMix += ((s.lightsOn && !s.locked ? 1 : 0) - lightMix) * 0.1;
      motorMix += ((s.frontMotorOn ? 1 : 0) - motorMix) * 0.12;
      brakeMix += ((s.brake ? 1 : 0) - brakeMix) * 0.16;
      lockedMix += ((s.locked ? 1 : 0) - lockedMix) * 0.1;

      headlightMat.emissiveIntensity = 0.12 + lightMix * 3.4;
      headlightMat.color.setRGB(0.55 + lightMix * 0.45, 0.55 + lightMix * 0.3, 0.5 + lightMix * 0.05);
      tailMat.emissiveIntensity = 0.28 + lightMix * 1.2 + brakeMix * 3.2;
      tailMat.emissive.setRGB(1, 0.28 + brakeMix * 0.06, 0.1);
      motorMat.opacity = 0.12 + motorMix * 0.88;
      motorMat.emissiveIntensity = 0.2 + motorMix * 3;
      frontHubMat.color.copy(frontHubOff).lerp(frontHubOn, motorMix);
      frontHubMat.emissiveIntensity = 0.04 + motorMix * 2.2;
      screenMat.emissiveIntensity = 0.7 + (s.locked ? 0 : 0.8) + lightMix * 0.3;
      beamMat.opacity = lightMix * 0.17;
      beam.visible = lightMix > 0.02;
      headSpot.intensity = lightMix * 42;
      headSpot.visible = lightMix > 0.02;
      headGlow.intensity = lightMix * 4;
      ringMat.emissiveIntensity = 1.2 - lockedMix * 0.55 + Math.sin(t * 2.2) * 0.12;
      platformRing2Mat.emissiveIntensity = 0.35 + lightMix * 0.25;

      if (!reduceMotion) {
        const idleSway = Math.sin(t * 0.32) * 0.05;
        scooter.rotation.y = 0.16 + idleSway;
        scooter.position.y = 0.06 + Math.sin(t * 0.8) * 0.012;
        const px = new Float32Array(particleGeo.attributes.position.array as Float32Array);
        for (let i = 0; i < particleCount; i += 1) {
          const base = basePositions[i];
          px[i * 3] = base[0] + Math.sin(t * base[3] + i) * 0.18;
          px[i * 3 + 1] = base[1] + Math.sin(t * base[3] * 0.8 + i * 2.1) * 0.2;
        }
        particleGeo.attributes.position.needsUpdate = true;
        const targetX = camBaseX + pointer.x * 0.45;
        const targetY = camBaseY - pointer.y * 0.2;
        camera.position.x += (targetX - camera.position.x) * 0.04;
        camera.position.y += (targetY - camera.position.y) * 0.04;
        camera.position.z = camBaseZ + Math.sin(t * 0.18) * 0.12;
        camera.lookAt(0, 0.95, 0);
      }

      if (!reduceMotion && s.speedKmh > 0.1) {
        const omega = (s.speedKmh / 3.6 / 0.42) * dt;
        rearWheel.rotation.z -= omega;
        frontWheel.rotation.z -= omega;
      }

      renderer.render(scene, camera);
      raf = window.requestAnimationFrame(frame);
    };
    raf = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      observer.disconnect();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else if (material) material.dispose();
      });
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  const label = [
    props.lightsOn ? 'luces encendidas' : 'luces apagadas',
    props.frontMotorOn ? 'tracción dual con motor delantero encendido' : 'solo motor trasero',
    props.locked ? 'bloqueado' : 'desbloqueado',
  ].join(', ');

  return (
    <div className="sc3d" ref={containerRef}>
      {failed ? (
        <div className="sc3d__fallback">
          <span className="cc-kicker">Vista 3D no disponible</span>
          <strong>XT5 Dual Pro</strong>
          <p>Este dispositivo no pudo iniciar WebGL. El resto de la telemetría funciona normalmente.</p>
        </div>
      ) : (
        <canvas ref={canvasRef} className="sc3d__canvas" role="img" aria-label={`Vista 3D del XT5: ${label}.`} />
      )}
    </div>
  );
}
