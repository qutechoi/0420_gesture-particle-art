import { useEffect, useRef, useState } from 'react'
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import './App.css'

const PARTICLE_COUNT = 220
const SMOOTHING = 0.18

function App() {
  const videoRef = useRef(null)
  const overlayRef = useRef(null)
  const artRef = useRef(null)
  const animationRef = useRef(null)
  const handLandmarkerRef = useRef(null)
  const lastVideoTimeRef = useRef(-1)
  const pointerRef = useRef({ x: 0.5, y: 0.5 })
  const particlesRef = useRef(createParticles())
  const burstRef = useRef(0)

  const [status, setStatus] = useState('카메라 권한을 허용하면 손으로 파티클을 흔들 수 있어.')
  const [gesture, setGesture] = useState('No hand')
  const [energy, setEnergy] = useState('idle')
  const [pinchPower, setPinchPower] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let stream

    const setup = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm',
        )

        handLandmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
        })

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 960 },
            height: { ideal: 720 },
            facingMode: 'user',
          },
          audio: false,
        })

        const video = videoRef.current
        video.srcObject = stream
        await video.play()
        setStatus('손을 움직이면 오로라처럼 흐르고, pinch 하면 빛이 응축됐다가 번져나가.')
        animate()
      } catch (err) {
        setError(err.message || '카메라 또는 모델 초기화에 실패했어.')
        setStatus('초기화 실패')
      }
    }

    setup()

    return () => {
      cancelAnimationFrame(animationRef.current)
      stream?.getTracks().forEach((track) => track.stop())
      handLandmarkerRef.current?.close?.()
    }
  }, [])

  const animate = () => {
    const video = videoRef.current
    const overlay = overlayRef.current
    const art = artRef.current
    const overlayCtx = overlay?.getContext('2d')
    const artCtx = art?.getContext('2d')
    const handLandmarker = handLandmarkerRef.current

    if (!video || !overlay || !art || !overlayCtx || !artCtx || !handLandmarker) {
      animationRef.current = requestAnimationFrame(animate)
      return
    }

    const { videoWidth, videoHeight } = video
    if (!videoWidth || !videoHeight) {
      animationRef.current = requestAnimationFrame(animate)
      return
    }

    overlay.width = videoWidth
    overlay.height = videoHeight
    art.width = art.clientWidth * window.devicePixelRatio
    art.height = art.clientHeight * window.devicePixelRatio

    overlayCtx.clearRect(0, 0, overlay.width, overlay.height)
    overlayCtx.save()
    overlayCtx.scale(-1, 1)
    overlayCtx.drawImage(video, -overlay.width, 0, overlay.width, overlay.height)
    overlayCtx.restore()

    let results = null
    if (video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime
      results = handLandmarker.detectForVideo(video, performance.now())
    }

    if (results?.landmarks?.length) {
      const landmarks = results.landmarks[0]
      drawLandmarks(overlayCtx, landmarks, overlay.width, overlay.height)

      const target = { x: 1 - landmarks[8].x, y: landmarks[8].y }
      pointerRef.current = smoothPointer(pointerRef.current, target, SMOOTHING)

      const pinchDistance = distance(landmarks[4], landmarks[8])
      const power = Math.max(0, 1 - pinchDistance / 0.12)
      setPinchPower(power)
      const bursting = power > 0.68
      setGesture(bursting ? 'Pinch Burst' : 'Flow')
      setEnergy(bursting ? 'burst' : 'drift')

      if (bursting) {
        burstRef.current = Math.min(1, burstRef.current + 0.08)
      } else {
        burstRef.current *= 0.92
      }
    } else {
      setGesture('No hand')
      setEnergy('idle')
      setPinchPower(0)
      burstRef.current *= 0.9
    }

    drawParticleField(
      artCtx,
      art.width,
      art.height,
      pointerRef.current,
      pinchPower,
      particlesRef.current,
      burstRef.current,
    )
    animationRef.current = requestAnimationFrame(animate)
  }

  return (
    <main className="page-shell">
      <section className="hero-card">
        <div>
          <span className="eyebrow">0420 Gesture Particle Art</span>
          <h1>손으로 그리는 인터랙티브 파티클 아트</h1>
          <p>
            카메라에 손을 비추면 오로라처럼 빛의 결이 손끝을 따라 흐르고, pinch 하면 응축된 에너지가 파동처럼
            퍼져나가는 몰입형 아트 실험이야.
          </p>
        </div>

        <div className="status-card">
          <span>Gesture: {gesture}</span>
          <span>Energy: {energy}</span>
          <span>Pinch power: {(pinchPower * 100).toFixed(0)}%</span>
          <p>{status}</p>
          {error && <small>{error}</small>}
        </div>
      </section>

      <section className="stage-grid">
        <section className="panel art-panel">
          <div className="panel-head">
            <h2>Particle Stage</h2>
            <span>LIVE</span>
          </div>
          <div className="art-stage">
            <canvas ref={artRef} className="art-canvas" />
            <div className="art-copy">
              <strong>Move</strong>
              <span>손을 천천히 움직이면 빛의 결이 오로라처럼 밀려가</span>
              <strong>Pinch</strong>
              <span>엄지와 검지를 모으면 빛이 응축된 뒤 파동처럼 터져나가</span>
            </div>
          </div>
        </section>

        <section className="panel camera-panel">
          <div className="panel-head">
            <h2>Hand Tracking</h2>
            <span>MediaPipe</span>
          </div>
          <div className="camera-stage">
            <video ref={videoRef} className="camera-video" playsInline muted />
            <canvas ref={overlayRef} className="overlay-canvas" />
          </div>
        </section>
      </section>
    </main>
  )
}

function createParticles() {
  return Array.from({ length: PARTICLE_COUNT }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.0015,
    vy: (Math.random() - 0.5) * 0.0015,
    hue: 170 + Math.random() * 150,
    size: 0.8 + Math.random() * 3.4,
  }))
}

function drawParticleField(ctx, width, height, pointer, pinchPower, particles, burstPower) {
  ctx.save()
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio)
  const cssWidth = width / window.devicePixelRatio
  const cssHeight = height / window.devicePixelRatio

  const background = ctx.createLinearGradient(0, 0, cssWidth, cssHeight)
  background.addColorStop(0, 'rgba(2, 6, 23, 0.22)')
  background.addColorStop(0.5, 'rgba(15, 23, 42, 0.16)')
  background.addColorStop(1, 'rgba(17, 24, 39, 0.22)')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, cssWidth, cssHeight)

  const px = pointer.x * cssWidth
  const py = pointer.y * cssHeight
  const forceRadius = 220

  for (const particle of particles) {
    const particleX = particle.x * cssWidth
    const particleY = particle.y * cssHeight
    const dx = px - particleX
    const dy = py - particleY
    const dist = Math.hypot(dx, dy)
    const influence = Math.max(0, 1 - dist / forceRadius)
    const swirl = pinchPower > 0.38 ? -1 : 1

    particle.vx += (dx / cssWidth) * influence * 0.001
    particle.vy += (dy / cssHeight) * influence * 0.001
    particle.vx += (-dy / cssHeight) * influence * 0.0019 * swirl * pinchPower
    particle.vy += (dx / cssWidth) * influence * 0.0019 * swirl * pinchPower

    if (burstPower > 0.02) {
      const burstForce = burstPower * 0.0032
      particle.vx -= (dx / Math.max(dist, 12)) * burstForce
      particle.vy -= (dy / Math.max(dist, 12)) * burstForce
    }

    particle.vx *= 0.965
    particle.vy *= 0.965
    particle.x = wrap01(particle.x + particle.vx)
    particle.y = wrap01(particle.y + particle.vy)

    const brightness = 60 + influence * 28 + pinchPower * 8 + burstPower * 12
    ctx.fillStyle = `hsla(${particle.hue}, 96%, ${brightness}%, ${0.16 + influence * 0.72})`
    ctx.shadowBlur = 14 + influence * 18 + burstPower * 22
    ctx.shadowColor = `hsla(${particle.hue}, 96%, 70%, 0.45)`
    ctx.beginPath()
    ctx.arc(particle.x * cssWidth, particle.y * cssHeight, particle.size + influence * 2.8 + burstPower, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.shadowBlur = 0

  const radial = ctx.createRadialGradient(px, py, 0, px, py, 180 + pinchPower * 140 + burstPower * 90)
  radial.addColorStop(0, `rgba(255, 255, 255, ${0.08 + burstPower * 0.14})`)
  radial.addColorStop(0.15, `rgba(125, 211, 252, ${0.3 + pinchPower * 0.28})`)
  radial.addColorStop(0.55, `rgba(167, 139, 250, ${0.18 + burstPower * 0.24})`)
  radial.addColorStop(1, 'rgba(125, 211, 252, 0)')
  ctx.fillStyle = radial
  ctx.beginPath()
  ctx.arc(px, py, 180 + pinchPower * 120 + burstPower * 100, 0, Math.PI * 2)
  ctx.fill()

  if (burstPower > 0.04) {
    ctx.strokeStyle = `rgba(244, 114, 182, ${0.2 + burstPower * 0.4})`
    ctx.lineWidth = 2.4 + burstPower * 2.8
    ctx.beginPath()
    ctx.arc(px, py, 48 + burstPower * 140, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = `rgba(125, 211, 252, ${0.16 + burstPower * 0.32})`
    ctx.lineWidth = 1.4 + burstPower * 2.1
    ctx.beginPath()
    ctx.arc(px, py, 86 + burstPower * 200, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()
}

function drawLandmarks(ctx, landmarks, width, height) {
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.fillStyle = 'rgba(125, 211, 252, 0.95)'
  ctx.shadowBlur = 16
  ctx.shadowColor = 'rgba(125, 211, 252, 0.65)'

  for (const point of landmarks) {
    const x = (1 - point.x) * width
    const y = point.y * height
    ctx.beginPath()
    ctx.arc(x, y, 4.2, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

function smoothPointer(current, target, factor) {
  return {
    x: current.x + (target.x - current.x) * factor,
    y: current.y + (target.y - current.y) * factor,
  }
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function wrap01(value) {
  if (value < 0) return 1
  if (value > 1) return 0
  return value
}

export default App
