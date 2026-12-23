/** A band this thin still shows where a stage with no value is. */
const LEAST = 2
const GAP = 3

/**
 * The funnel as one narrowing band: one outline per stage, each starting at the height for its
 * own value and easing to the next stage's. The last stays level.
 */
export function funnelPaths(values: number[], width: number, height: number): string[] {
  const step = width / values.length
  const middle = height / 2
  const largest = Math.max(1, ...values)
  const halves = values.map((value) => Math.max((value / largest) * height, LEAST) / 2)
  const round = (number: number) => Math.round(number * 100) / 100

  return halves.map((from, index) => {
    const to = halves[index + 1] ?? from
    const start = round(index * step)
    const end = round((index + 1) * step - (index < values.length - 1 ? GAP : 0))
    const first = round(index * step + step * 0.55)
    const second = round(index * step + step * 0.5)
    const [a, b, c, d] = [middle - from, middle - to, middle + to, middle + from].map(round)
    return `M${start} ${a}C${first} ${a} ${second} ${b} ${end} ${b}V${c}C${second} ${c} ${first} ${d} ${start} ${d}Z`
  })
}
