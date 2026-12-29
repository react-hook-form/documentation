const COLORS = ["#ec5990", "#ff7aa8", "#b9a5ff", "#7f9cff", "#ffd479"]
const SPARKS = 44
const CONFETTI = 70
const BURST_SECONDS = 1.9
const CONFETTI_SECONDS = 6.5

const random = (min: number, max: number) => min + Math.random() * (max - min)
const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)]

const createBurst = (at: number, left: boolean) => {
  const color = pick()
  return {
    at,
    x: left ? random(0.06, 0.26) : random(0.74, 0.94),
    y: random(0.12, 0.45),
    scale: random(0.65, 1),
    sparks: Array.from({ length: SPARKS }, (_, i) => ({
      angle: (i / SPARKS) * Math.PI * 2,
      reach: i % 2 ? random(0.9, 1) : random(0.45, 0.6),
      color: i % 5 ? color : "#ffd479",
    })),
  }
}

const createConfetti = () =>
  Array.from({ length: CONFETTI }, () => ({
    at: random(0, 1.8),
    x: Math.random(),
    speed: random(150, 260),
    sway: random(10, 34),
    phase: random(0, Math.PI * 2),
    size: random(5, 9),
    color: pick(),
  }))

export default function celebrate(
  canvas: HTMLCanvasElement,
  withConfetti: boolean
) {
  const context = canvas.getContext("2d")
  if (!context) return () => {}

  let width = 0
  let height = 0
  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    width = canvas.clientWidth
    height = canvas.clientHeight
    canvas.width = width * ratio
    canvas.height = height * ratio
    context.scale(ratio, ratio)
  }
  resize()
  window.addEventListener("resize", resize)

  const confetti = withConfetti ? createConfetti() : []
  let bursts: ReturnType<typeof createBurst>[] = []
  let nextBurst = 0.1
  let left = true
  let time = 0
  let previous: number | undefined
  let frame = 0

  const draw = (now: number) => {
    time += Math.min((now - (previous ?? now)) / 1000, 0.05)
    previous = now

    if (time >= nextBurst) {
      bursts.push(createBurst(time, left))
      left = !left
      nextBurst = time + random(0.7, 1.5)
    }
    bursts = bursts.filter(({ at }) => time - at < BURST_SECONDS)

    context.clearRect(0, 0, width, height)

    for (const burst of bursts) {
      const age = (time - burst.at) / BURST_SECONDS
      const radius = Math.min(150, width * 0.22) * burst.scale
      for (const spark of burst.sparks) {
        context.fillStyle = spark.color
        for (let trail = 0; trail < 4; trail++) {
          const step = Math.max(0, age - trail * 0.035)
          const distance = radius * spark.reach * (1 - (1 - step) ** 3)
          context.globalAlpha = (1 - age) * (1 - trail * 0.22)
          context.beginPath()
          context.arc(
            burst.x * width + Math.cos(spark.angle) * distance,
            burst.y * height +
              Math.sin(spark.angle) * distance +
              step * step * 36,
            1.9 - trail * 0.3,
            0,
            Math.PI * 2
          )
          context.fill()
        }
      }
    }

    if (time < CONFETTI_SECONDS) {
      const fade = Math.min(1, (CONFETTI_SECONDS - time) / 1.2)
      for (const piece of confetti) {
        const age = time - piece.at
        if (age <= 0) continue
        context.save()
        context.globalAlpha = 0.75 * fade
        context.fillStyle = piece.color
        context.translate(
          piece.x * width + Math.sin(age * 2 + piece.phase) * piece.sway,
          age * piece.speed - 20
        )
        context.rotate(age * 2 + piece.phase)
        context.scale(1, Math.cos(age * 5 + piece.phase))
        context.fillRect(
          -piece.size / 2,
          -piece.size / 4,
          piece.size,
          piece.size / 2
        )
        context.restore()
      }
    }

    frame = requestAnimationFrame(draw)
  }

  frame = requestAnimationFrame(draw)

  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener("resize", resize)
    canvas.width = 0
    canvas.height = 0
  }
}
