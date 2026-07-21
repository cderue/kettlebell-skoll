import { MovementRuleSet } from 'movement-rules';

/**
 * Reference rule set for the kettlebell half-snatch.
 *
 * Facts expected each tick:
 *  - elbowAngle: number (degrees, 180 = fully extended)
 *  - wristAboveHead: boolean
 *  - phase: 'waiting' | 'drive' | 'overhead' | 'descent'
 *  - bodyVisible: boolean
 *  - timerRunning: boolean
 */
export const HALF_SNATCH_RULES: MovementRuleSet = {
  movement: 'half-snatch',
  version: 1,
  facts: ['elbowAngle', 'wristAboveHead', 'phase', 'bodyVisible', 'timerRunning'],
  rules: [
    {
      id: 'reached-overhead',
      description: 'Wrist crosses above head with the elbow nearly extended.',
      all: [
        { fact: 'wristAboveHead', op: '==', value: true },
        { fact: 'elbowAngle', op: '>=', value: 160 },
      ],
      emit: 'phase',
      payload: { to: 'overhead' },
    },
    {
      id: 'elbow-fixed',
      description: 'Elbow stays locked overhead long enough to be a valid rep.',
      all: [
        { fact: 'phase', op: '==', value: 'overhead' },
        { fact: 'elbowAngle', op: '>=', value: 165, holdMs: 250 },
        { fact: 'timerRunning', op: '==', value: true },
      ],
      emit: 'validRep',
      cooldownMs: 600,
    },
    {
      id: 'elbow-end-of-hold',
      description: 'End-of-hold cue once the elbow has been locked for the configured duration.',
      all: [
        { fact: 'phase', op: '==', value: 'overhead' },
        { fact: 'elbowAngle', op: '>=', value: 165, holdMs: 1500 },
      ],
      emit: 'cue',
      payload: { sound: 'elbowEnd' },
      cooldownMs: 1500,
    },
  ],
};
