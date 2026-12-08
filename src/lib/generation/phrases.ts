/**
 * Phrase bank for generated guidance. A session is assembled from these lines
 * by phase and mood. Keep lines short, calm, second person, present tense,
 * and free of medical claims.
 */

export type Phase = 'arrival' | 'breath' | 'core' | 'return' | 'close'

export type MoodId =
  | 'mood-calm'
  | 'mood-anxious'
  | 'mood-tired'
  | 'mood-energized'
  | 'mood-focused'
  | 'mood-restless'

type ByMood = Record<MoodId, string[]>

export const arrival: string[] = [
  'Welcome. Find a comfortable position, and let your body be supported.',
  'There is nothing you need to do right now. This time is just for you.',
  'Let your shoulders drop a little, and let your hands rest.',
  'Let your eyes close, or rest your gaze softly in front of you.',
]

export const arrivalByMood: ByMood = {
  'mood-calm': ['Notice the ease that is already here.'],
  'mood-anxious': ['If your mind feels busy, that is okay. We will slow things down together.'],
  'mood-tired': ['Let yourself be tired. There is no need to push through anything right now.'],
  'mood-energized': ['Notice the energy in your body. We will let it settle into steadiness.'],
  'mood-focused': ['For the next few minutes, we will rest attention on one simple thing.'],
  'mood-restless': ['If the body wants to move, that is okay. We will give that restlessness somewhere to go.'],
}

export const breath: string[] = [
  'Take a slow breath in through the nose.',
  'And let it go, slowly, through the mouth.',
  'Once more, breathe in deeply, filling the chest and the belly.',
  'And a long, unhurried breath out.',
  'Now let the breath return to its own natural rhythm.',
  'There is no need to control it. Just notice it.',
  'Feel the air, cool as it comes in, and a little warmer as it leaves.',
  'Notice where you feel the breath most clearly. The nose, the chest, or the belly.',
]

export const core: ByMood = {
  'mood-calm': [
    'Let your forehead soften. Let the space between your eyebrows relax.',
    'Let your jaw loosen, and your tongue rest gently in your mouth.',
    'Notice the calm that is already here, and let it deepen.',
    'Imagine a slow, gentle wave of warmth moving down through your body.',
    'Let this ease spread through the chest, the arms, and the hands.',
    'If thoughts appear, let them drift past like clouds.',
    'With each breath out, let go a little more.',
    'Let the sounds around you fade into the background.',
    'There is nowhere to be, and nothing to do, but rest here.',
    'Notice how the body feels when nothing is asked of it.',
    'Rest in this stillness, breath by breath.',
    'Let yourself simply be.',
  ],
  'mood-anxious': [
    'Let each out breath be a little longer than the in breath.',
    'Breathe in for a count of four. And out for a count of six.',
    'Feel the solid ground beneath you. You are here, and you are safe in this moment.',
    'Notice the places where your body is touching the chair, the floor, or the bed.',
    'Name five things you can hear, quietly, one at a time.',
    'If your heart is beating fast, simply notice it. It will slow in its own time.',
    'Anxious thoughts are only thoughts. You do not have to follow them.',
    'Place a hand on your chest or your belly, and feel it rise and fall.',
    'Breathing in, I am here. Breathing out, I am okay.',
    'Let the shoulders soften away from the ears.',
    'If a worry pulls you away, notice it kindly, and come back to the long breath out.',
    'Nothing needs to be solved right now.',
    'Feel the steadiness of the ground, holding you without any effort from you.',
    'With each slow breath out, the body learns that it can rest.',
  ],
  'mood-tired': [
    'Let your body grow heavy, as if it were sinking gently into the surface beneath you.',
    'Let your forehead soften, and your eyes rest.',
    'Feel the weight of your head being fully supported.',
    'Let your arms grow heavy and warm.',
    'Let your legs become heavy, all the way down to your feet.',
    'You do not need to be alert or productive right now.',
    'With each breath, you sink a little deeper into rest.',
    'Let rest be enough, just as you are.',
    'If thoughts appear, let them drift away without effort.',
    'Imagine the body slowly refilling, like a well after rain.',
    'There is nowhere to be, and nothing to do, but rest.',
    'Rest here, heavy and calm.',
  ],
  'mood-energized': [
    'Feel the energy in your body. Notice where it lives. The chest, the hands, the legs.',
    'Breathing in, notice that energy. Breathing out, let it settle a little lower.',
    'Let your breath slow down, without forcing it.',
    'Imagine that energy becoming calm and clear, like still water with depth.',
    'Feel your feet on the ground, steady and connected.',
    'Let your posture be upright, alert, and relaxed at the same time.',
    'Bring to mind one thing you want to give your energy to today.',
    'Picture yourself doing it with steadiness and care.',
    'Feel the strength in the body, calm and ready.',
    'Notice the small pause between breathing in and breathing out.',
    'Let the mind become as steady as the breath.',
    'Rest in this clear, steady energy.',
  ],
  'mood-focused': [
    'Rest your attention on the sensation of breathing at the nostrils.',
    'Silently count each breath out. One. Two. Up to ten, then start again.',
    'When the mind wanders, and it will, simply notice where it went.',
    'Then gently bring your attention back. That return is the practice.',
    'Each time you come back, you are strengthening your focus.',
    'Notice the very beginning of the in breath, and the very end of the out breath.',
    'If you lose count, there is no problem. Simply begin again at one.',
    'Let sounds come and go, without following them.',
    'Keep your attention light, but steady.',
    'If a thought feels urgent, note it with a single word, like planning, and return.',
    'Stay with this breath. Just this one.',
    'Let your focus be relaxed rather than tight.',
    'Rest in this steady attention.',
  ],
  'mood-restless': [
    'Bring your attention to the top of your head. Notice any sensation there.',
    'Move your attention to your face. Let the eyes, the cheeks, and the jaw soften.',
    'Bring your attention to your shoulders. Notice any tension, and breathe into it.',
    'Feel your arms, all the way down to your hands and fingers.',
    'If the hands want to move, let them be still for one breath, and notice what happens.',
    'Bring your attention to your chest, rising and falling with the breath.',
    'Notice your belly, softening with each breath out.',
    'Move your attention to your back, and the places where you are supported.',
    'Feel your hips, and the weight of your body settling down.',
    'Bring your attention to your legs, heavy and relaxed.',
    'Notice your feet. The heels, the soles, and the toes.',
    'Now sense the whole body at once, breathing as one.',
    'Let the restlessness be here, like weather passing through.',
    'Feel the weight of your body, settling toward the ground.',
  ],
}

/** Short cues for light guidance: one line every few minutes. */
export const lightCues: ByMood = {
  'mood-calm': ['Let go a little more.', 'Soften the face and the shoulders.', 'Rest in this stillness.', 'If the mind has wandered, come back to the breath.'],
  'mood-anxious': ['Let the breath out be slow and long.', 'Feel the ground beneath you.', 'You are here. You are okay.', 'If a worry pulls you away, gently come back.'],
  'mood-tired': ['Let the body grow heavier.', 'Nothing to do. Just rest.', 'Let go a little more.', 'If the mind has wandered, gently return to the breath.'],
  'mood-energized': ['Let the breath slow down.', 'Steady and clear.', 'Feel your feet on the ground.', 'Come back to the breath.'],
  'mood-focused': ['If the mind has wandered, come back to the breath.', 'Begin your count again at one.', 'Notice, and return.', 'Light, steady attention.'],
  'mood-restless': ['Notice any part of the body holding tension, and let it soften.', 'Feel the weight of the body.', 'Let the restlessness pass through.', 'Come back to the body.'],
}

export const returnLines: string[] = [
  'Begin to let the breath deepen.',
  'Gently move your fingers and toes.',
  'Notice the room around you, the sounds, and the air on your skin.',
]

export const closeByMood: ByMood = {
  'mood-calm': ['When you are ready, open your eyes, and carry this calm with you.'],
  'mood-anxious': ['When you are ready, open your eyes. You can return to this breath whenever you need it.'],
  'mood-tired': ['Rest for as long as you need. When you are ready, open your eyes.'],
  'mood-energized': ['When you are ready, open your eyes, and bring this steady energy into your day.'],
  'mood-focused': ['When you are ready, open your eyes, and bring this focus with you.'],
  'mood-restless': ['When you are ready, open your eyes, and notice how the body feels now.'],
}
