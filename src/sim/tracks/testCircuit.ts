import { buildTrack } from '../track'

/** A made-up clockwise layout. The start line is on the bottom straight. */
export const testCircuit = buildTrack({
  name: 'Madera Strip',
  length: 5200,
  controlPoints: [
    { x: 620, y: 520 },
    { x: 460, y: 520 },
    { x: 300, y: 520 },
    { x: 165, y: 510 },
    { x: 115, y: 455 },
    { x: 150, y: 395 },
    { x: 225, y: 350 },
    { x: 235, y: 280 },
    { x: 190, y: 205 },
    { x: 205, y: 115 },
    { x: 290, y: 70 },
    { x: 430, y: 60 },
    { x: 580, y: 75 },
    { x: 670, y: 110 },
    { x: 680, y: 170 },
    { x: 620, y: 205 },
    { x: 530, y: 225 },
    { x: 500, y: 280 },
    { x: 545, y: 330 },
    { x: 650, y: 325 },
    { x: 770, y: 295 },
    { x: 870, y: 320 },
    { x: 910, y: 400 },
    { x: 880, y: 485 },
    { x: 780, y: 520 },
  ],
})
